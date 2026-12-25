import { Link, usePathname } from "@/lib/router";
import {
  Bell,
  Globe,
  Images,
  LayoutDashboard,
  Mail,
  MessageSquareMore,
  Package,
  PlugZap,
  ShoppingCart,
  Tags,
  TicketPercent,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui";
import {
  hasCmsPermission,
  isAbsoluteOwnerAccount,
  useCmsSession,
} from "./cms-session";

type SidebarProps = {
  open: boolean;
  onClose: () => void;
};

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
  absoluteOwnerOnly?: boolean;
};

const navigationGroups: Array<{
  label: string;
  items: NavItem[];
}> = [
  {
    label: "Utama",
    items: [
      {
        label: "Dasbor",
        href: "/",
        icon: LayoutDashboard,
        permission: "dashboard:read:all",
      },
    ],
  },
  {
    label: "Operasional",
    items: [
      { label: "Email", href: "/mailbox", icon: Mail, permission: "mailbox:read:all" },
      { label: "Produk", href: "/products", icon: Package, permission: "products:read:all" },
      { label: "Pesanan", href: "/orders", icon: ShoppingCart, permission: "orders:read:all" },
      { label: "Notifikasi", href: "/notifications", icon: Bell, permission: "notifications:read:all" },
      { label: "Obrolan", href: "/chats", icon: MessageSquareMore, permission: "chats:read:all" },
    ],
  },
  {
    label: "Owner",
    items: [
      { label: "Integrasi", href: "/integrations", icon: PlugZap, absoluteOwnerOnly: true },
      { label: "SEO & OG", href: "/seo", icon: Globe, absoluteOwnerOnly: true },
      { label: "Slider", href: "/sliders", icon: Images, permission: "sliders:read:all" },
      { label: "Kategori", href: "/categories", icon: Tags, permission: "categories:create:all" },
      { label: "Promosi", href: "/promotions", icon: TicketPercent, permission: "promotions:read:all" },
      { label: "Pelanggan", href: "/customers", icon: UserRound, permission: "customers:read:all" },
      { label: "Admin", href: "/admins", icon: UsersRound, absoluteOwnerOnly: true },
    ],
  },
];

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const session = useCmsSession();
  const account = session.account;
  const isOwner = isAbsoluteOwnerAccount(account);

  const visibleGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (isOwner) return true;
        if (item.absoluteOwnerOnly) return false;
        if (!item.permission) return true;
        return hasCmsPermission(account, item.permission);
      }),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Tutup menu"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/35 lg:hidden"
        />
      )}
      <aside
        id="primary-sidebar"
        aria-label="Navigasi utama"
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-52 flex-col border-r border-slate-200 bg-white transition-[transform,visibility] duration-200 lg:visible lg:translate-x-0",
          open ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-slate-100 px-4">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-2.5"
            aria-label="Diginala, Dasbor"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-white">
              <Package size={17} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-950">
              Diginala
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Tutup navigasi"
            onClick={onClose}
            className="size-8 lg:hidden"
          >
            <X size={17} aria-hidden="true" />
          </Button>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3"
        >
          {visibleGroups.map((group) => (
            <div key={group.label}>
              {group.label !== "Utama" && (
                <h2
                  className={`mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                    group.label === "Owner"
                      ? "border-t border-slate-200 pt-4 text-slate-400"
                      : "text-slate-400"
                  }`}
                >
                  {group.label}
                </h2>
              )}
              <div className="space-y-1">
                {group.items.map(({ label, href, icon: Icon }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-[34px] items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-brand-soft text-brand-hover shadow-[inset_3px_0_#171717]"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                      )}
                    >
                      <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
