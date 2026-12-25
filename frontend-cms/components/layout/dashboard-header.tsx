import { Link, usePathname, useRouter } from "@/lib/router";
import { ChevronDown, LogOut, Menu, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, Avatar, Button } from "@/components/ui";
import { getProfileInitials, useProfileState } from "./profile-state";
import { signOutCms } from "./cms-session";

const pageTitles: Record<string, string> = {
  "/": "Dasbor",
  "/mailbox": "Email",
  "/admins": "Admin",
  "/customers": "Pelanggan",
  "/categories": "Kategori",
  "/sliders": "Slider",
  "/integrations": "Integrasi",
  "/products": "Produk",
  "/orders": "Pesanan",
  "/promotions": "Promosi",
  "/notifications": "Notifikasi",
  "/chats": "Obrolan",
  "/accounts": "Akun",
};

type DashboardHeaderProps = {
  onMenuClick: () => void;
  sidebarOpen: boolean;
};

export function DashboardHeader({
  onMenuClick,
  sidebarOpen,
}: DashboardHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const { profile, resetProfile } = useProfileState();
  const pageTitle = pageTitles[pathname] ?? "Dasbor";

  async function logout() {
    setLogoutError("");
    try {
      await signOutCms();
      resetProfile();
      setProfileOpen(false);
      router.replace("/login");
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Logout tidak berhasil.",
      );
    }
  }

  useEffect(() => {
    if (!profileOpen) return;

    function closeFromOutside(event: Event) {
      if (
        event.target instanceof Node &&
        !profileMenuRef.current?.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setProfileOpen(false);
      document.getElementById("profile-toggle")?.focus();
    }

    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("focusin", closeFromOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("focusin", closeFromOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileOpen]);

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          id="menu-toggle"
          variant="ghost"
          size="icon"
          aria-label="Buka navigasi"
          aria-controls="primary-sidebar"
          aria-expanded={sidebarOpen}
          onClick={onMenuClick}
          className="size-[34px] lg:hidden"
        >
          <Menu size={18} aria-hidden="true" />
        </Button>
        <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">
          {pageTitle}
        </h1>
      </div>

      <div ref={profileMenuRef} className="relative">
        <button
          id="profile-toggle"
          type="button"
          className="flex h-[34px] items-center gap-2 rounded-lg p-0 text-left transition hover:bg-slate-50"
          aria-label={`Menu profil ${profile.name}`}
          aria-controls="profile-menu"
          aria-expanded={profileOpen}
          onClick={() => setProfileOpen((open) => !open)}
        >
          {profile.avatarUrl ? (
            <span className="size-8 shrink-0 overflow-hidden rounded-full ring-2 ring-white">
              {/* The avatar URL is generated from a local file selected by the user. */}
              <img
                src={profile.avatarUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </span>
          ) : (
            <Avatar initials={getProfileInitials(profile.name)} size="sm" />
          )}
          <span className="hidden text-left sm:block">
            <span className="block text-xs font-semibold text-slate-800">
              {profile.name}
            </span>
            <span className="block text-[11px] text-slate-500">
              {profile.email}
            </span>
          </span>
          <ChevronDown
            size={14}
            className="hidden text-slate-400 sm:block"
            aria-hidden="true"
          />
        </button>
        {profileOpen && (
          <div
            id="profile-menu"
            role="group"
            aria-label="Menu profil"
            className="absolute right-0 top-full z-40 mt-2 w-52 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-950/10"
          >
            {logoutError && (
              <Alert variant="danger" role="alert" className="mb-1 text-xs">
                {logoutError}
              </Alert>
            )}
            <Link
              href="/accounts"
              onClick={() => setProfileOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              <UserRound size={16} aria-hidden="true" />
              Akun
            </Link>
            <Link
              href="/login"
              onClick={(event) => {
                event.preventDefault();
                void logout();
              }}
              className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-rose-600 hover:bg-rose-50"
            >
              <LogOut size={16} aria-hidden="true" />
              Keluar
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
