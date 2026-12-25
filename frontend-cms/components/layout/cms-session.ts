
import { useSyncExternalStore } from "react";
import {
  CmsApiError,
  getCmsAccount,
  loginCms,
  logoutCms,
  type CmsAccount,
} from "@/lib/cms-api";

export type CmsSessionSnapshot = {
  status: "unknown" | "checking" | "authenticated" | "unauthenticated" | "error";
  account: CmsAccount | null;
  error: string | null;
};

const initialSnapshot: CmsSessionSnapshot = {
  status: "unknown",
  account: null,
  error: null,
};

let snapshot = initialSnapshot;
let probe: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(nextSnapshot: CmsSessionSnapshot) {
  snapshot = nextSnapshot;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCmsSession() {
  return useSyncExternalStore(subscribe, () => snapshot, () => initialSnapshot);
}

export function isAbsoluteOwnerAccount(account: CmsAccount | null): boolean {
  return Boolean(account && account.role === "OWNER" && account.isAbsoluteOwner === true);
}

export function hasCmsPermission(account: CmsAccount | null, permission: string): boolean {
  if (!account) return false;
  if (isAbsoluteOwnerAccount(account)) return true;
  const perms = account.permissions ?? [];
  if (perms.includes("*")) return true;
  return perms.includes(permission);
}

export function refreshCmsSession() {
  if (probe) return probe;

  publish({ status: "checking", account: null, error: null });
  probe = getCmsAccount()
    .then((account) => {
      publish(
        account
          ? { status: "authenticated", account, error: null }
          : { status: "unauthenticated", account: null, error: null },
      );
    })
    .catch((error: unknown) => {
      if (
        error instanceof CmsApiError &&
        (error.status === 401 || error.status === 403)
      ) {
        publish({ status: "unauthenticated", account: null, error: null });
      } else {
        publish({
          status: "error",
          account: null,
          error:
            error instanceof Error
              ? error.message
              : "Sesi CMS tidak dapat diperiksa.",
        });
      }
    })
    .finally(() => {
      probe = null;
    });

  return probe;
}

export async function signInCms(email: string, password: string) {
  publish({ status: "checking", account: null, error: null });
  try {
    await loginCms(email, password);
    const account = await getCmsAccount();
    if (!account) {
      throw new CmsApiError("Login berhasil, tetapi sesi akun tidak ditemukan.");
    }
    publish({ status: "authenticated", account, error: null });
    return account;
  } catch (error) {
    publish({ status: "unauthenticated", account: null, error: null });
    throw error;
  }
}

export async function signOutCms() {
  if (snapshot.status !== "authenticated") return;
  await logoutCms();
  publish({ status: "unauthenticated", account: null, error: null });
}
