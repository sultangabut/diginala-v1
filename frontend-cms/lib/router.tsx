import {
  useCallback,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from "react";

const listeners = new Set<() => void>();
let bound = false;

function ensurePopListener() {
  if (bound || typeof window === "undefined") return;
  bound = true;
  window.addEventListener("popstate", () => {
    listeners.forEach((listener) => listener());
  });
}

function subscribe(listener: () => void) {
  ensurePopListener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): string {
  if (typeof window === "undefined") return "/";
  const normalized = window.location.pathname.replace(/\/+$/, "");
  return normalized || "/";
}

function isSafeInternalPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
}

function navigateTo(to: string, replace = false) {
  if (typeof window === "undefined") return;
  const safeTo = isSafeInternalPath(to) ? to : "/";
  const url = new URL(safeTo, window.location.origin);
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    if (replace) {
      window.history.replaceState(window.history.state, "", next);
    } else {
      window.history.pushState(window.history.state, "", next);
    }
    listeners.forEach((listener) => listener());
  }
  window.scrollTo({ top: 0, behavior: "auto" });
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, getSnapshot, () => "/");
}

export function useRouter() {
  const push = useCallback((to: string) => navigateTo(to, false), []);
  const replace = useCallback((to: string) => navigateTo(to, true), []);
  const back = useCallback(() => {
    if (typeof window !== "undefined") window.history.back();
  }, []);
  return { push, replace, back };
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
};

export function Link({ href, onClick, target, ...props }: LinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      target === "_blank" ||
      !isSafeInternalPath(href)
    ) {
      return;
    }
    event.preventDefault();
    navigateTo(href, false);
  }

  return <a href={href} target={target} onClick={handleClick} {...props} />;
}
