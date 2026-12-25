import { useEffect } from "react";
import { ErrorBoundary } from "@/components/layout/error-boundary";
import { ProfileStateProvider } from "@/components/layout/profile-state";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DashboardHome } from "@/components/cms/dashboard-home";
import { LoginPage } from "@/components/cms/login-page";
import { CmsSection } from "@/components/cms/section-page";
import { Link, usePathname, useRouter } from "@/lib/router";

const VALID_SECTIONS = new Set([
  "mailbox",
  "admins",
  "customers",
  "categories",
  "sliders",
  "integrations",
  "seo",
  "products",
  "orders",
  "promotions",
  "notifications",
  "chats",
  "accounts",
]);

function CmsRouter() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname === "/reports") {
      router.replace("/orders");
    }
  }, [pathname, router]);

  if (pathname === "/login") {
    return <LoginPage />;
  }

  if (pathname === "/") {
    return <DashboardHome />;
  }

  if (pathname === "/reports") {
    return null;
  }

  const section = pathname.startsWith("/") ? pathname.slice(1) : pathname;
  if (VALID_SECTIONS.has(section)) {
    return (
      <DashboardShell>
        <CmsSection section={section} />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      <section className="mx-auto grid max-w-md justify-items-center gap-4 py-16 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          Halaman tidak ditemukan
        </h1>
        <p className="text-sm text-slate-500">
          Alamat yang Anda buka tidak tersedia di CMS Diginala.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-9 items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
        >
          Kembali ke Dasbor
        </Link>
      </section>
    </DashboardShell>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ProfileStateProvider>
        <CmsRouter />
      </ProfileStateProvider>
    </ErrorBoundary>
  );
}
