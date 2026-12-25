import type { ReactNode } from "react";
import { Alert } from "@/components/ui";
import { Link } from "@/lib/router";
import {
  hasCmsPermission,
  isAbsoluteOwnerAccount,
  useCmsSession,
} from "./cms-session";

export function OwnerGuard({
  children,
  absoluteOwnerOnly = false,
  requiredPermission,
}: {
  children: ReactNode;
  absoluteOwnerOnly?: boolean;
  requiredPermission?: string;
}) {
  const session = useCmsSession();
  const account = session.account;
  const isOwner = isAbsoluteOwnerAccount(account);

  const allowed = isOwner
    ? true
    : absoluteOwnerOnly
      ? false
      : requiredPermission
        ? hasCmsPermission(account, requiredPermission)
        : false;

  if (!allowed) {
    return (
      <section className="mx-auto grid max-w-lg gap-4 py-12">
        <Alert variant="danger" role="alert">
          {absoluteOwnerOnly
            ? "Akses absolut ini hanya untuk Owner utama yang dikonfigurasi di .env."
            : "Anda tidak memiliki izin untuk membuka halaman ini."}
        </Alert>
        <div>
          <Link
            href="/"
            className="inline-flex min-h-9 items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
          >
            Kembali ke Dasbor
          </Link>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
