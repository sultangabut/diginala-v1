import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "@/lib/router";
import { DashboardHeader } from "./dashboard-header";
import { Sidebar } from "./sidebar";
import { refreshCmsSession, useCmsSession } from "./cms-session";
import { useProfileState } from "./profile-state";
import { Alert, Button } from "@/components/ui";

export function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const session = useCmsSession();
  const { setAccountProfile } = useProfileState();

  useEffect(() => {
    if (session.status === "unknown") void refreshCmsSession();
    if (session.status === "unauthenticated") router.replace("/login");
  }, [router, session.status]);

  useEffect(() => {
    if (session.account) setAccountProfile(session.account);
  }, [session.account, setAccountProfile]);

  useEffect(() => {
    if (!sidebarOpen) return;

    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const sidebar = document.getElementById("primary-sidebar");
    const focusableElements = () =>
      Array.from(
        sidebar?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0);

    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => {
      focusableElements()[0]?.focus();
    });

    function manageSidebarFocus(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setSidebarOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const elements = focusableElements();
      if (elements.length === 0) {
        event.preventDefault();
        return;
      }
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", manageSidebarFocus);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", manageSidebarFocus);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [sidebarOpen]);

  if (session.status !== "authenticated") {
    return (
      <main
        role="status"
        aria-live="polite"
        className="grid min-h-screen place-items-center bg-slate-50 px-4 text-sm text-slate-500"
      >
        {session.status === "error" ? (
          <div className="grid w-full max-w-md gap-3">
            <Alert variant="danger" role="alert">
              {session.error ?? "Sesi CMS tidak dapat diperiksa."}
            </Alert>
            <Button onClick={() => void refreshCmsSession()}>
              Coba lagi
            </Button>
          </div>
        ) : (
          "Memeriksa sesi CMS…"
        )}
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="min-h-screen lg:pl-52">
        <DashboardHeader
          onMenuClick={() => setSidebarOpen(true)}
          sidebarOpen={sidebarOpen}
        />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-4 sm:px-7 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
