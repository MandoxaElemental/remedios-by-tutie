"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Package,
  ShoppingBag,
  Users,
  MessageSquare,
  Settings,
  Wheat,
  X,
} from "lucide-react";

type SidebarProps = {
  collapsed: boolean;
  mobileOpen: boolean;
  onClose: () => void;
};

const mainLinks = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Drops", href: "/admin/drops", icon: CalendarDays },
  { label: "Items", href: "/admin/items", icon: Package },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Inbox", href: "/admin/inbox", icon: MessageSquare },
];

export default function Sidebar({
  collapsed,
  mobileOpen,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          aria-label="Close navigation menu"
          onClick={onClose}
          className="cursor-pointer fixed inset-0 z-40 bg-black/50 md:hidden"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col
          border-r border-[var(--admin-border)]
          bg-[var(--admin-sidebar)]
          text-[var(--admin-sidebar-text)]
          transition-all duration-200
          md:translate-x-0
          ${collapsed ? "md:w-19" : "md:w-64"}
          ${mobileOpen ? "translate-x-0 w-64" : "-translate-x-full w-64"}
        `}
      >
        {/* Brand */}
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-5">
          <Link
            href="/admin"
            onClick={onClose}
            className="flex min-w-0 items-center gap-3"
          >
            {/* <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--admin-accent)] text-[var(--admin-sidebar)]">
              <Wheat size={22} />
            </div> */}

            <span
              className={`overflow-hidden whitespace-nowrap text-sm font-bold tracking-[0.15em] ${
                collapsed ? "md:hidden" : ""
              }`}
            >
              Remedios by Tutie
            </span>
          </Link>

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="cursor-pointer rounded-lg p-2 hover:bg-white/10 md:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Main navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-6">
          <p
            className={`mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--admin-sidebar-muted)] ${
              collapsed ? "md:hidden" : ""
            }`}
          >
            Main Menu
          </p>

          <nav className="space-y-1">
            {mainLinks.map(({ label, href, icon: Icon }) => {
              const active = isActive(href);

              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  title={collapsed ? label : undefined}
                  className={`
                    flex items-center gap-3 rounded-lg px-3 py-3
                    text-sm transition-colors
                    ${
                      active
                        ? "bg-[var(--admin-sidebar-active)] text-[var(--admin-sidebar-active-text)]"
                        : "text-[var(--admin-sidebar-text)] hover:bg-white/10"
                    }
                    ${collapsed ? "md:justify-center md:px-0" : ""}
                  `}
                >
                  <Icon size={19} className="shrink-0" />

                  <span
                    className={`whitespace-nowrap ${
                      collapsed ? "md:hidden" : ""
                    }`}
                  >
                    {label}
                  </span>

                  {label === "Inbox" && (
                    <span
                      className={`ml-auto rounded-full bg-[var(--admin-accent)] px-2 py-0.5 text-[10px] font-semibold text-[var(--admin-sidebar)] ${
                        collapsed ? "md:hidden" : ""
                      }`}
                    >
                      0
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Settings */}
        <div className="border-t border-white/10 p-3">
          <Link
            href="/admin/settings"
            onClick={onClose}
            title={collapsed ? "Settings" : undefined}
            className={`
              flex items-center gap-3 rounded-lg px-3 py-3 text-sm
              transition-colors hover:bg-white/10
              ${
                isActive("/admin/settings")
                  ? "bg-[var(--admin-sidebar-active)] text-[var(--admin-sidebar-active-text)]"
                  : "text-[var(--admin-sidebar-text)]"
              }
              ${collapsed ? "md:justify-center md:px-0" : ""}
            `}
          >
            <Settings size={19} className="shrink-0" />
            <span className={collapsed ? "md:hidden" : ""}>Settings</span>
          </Link>
        </div>
      </aside>
    </>
  );
}
