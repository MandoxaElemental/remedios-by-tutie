"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LogOut, UserCircle, Store } from "lucide-react";
import { Menu } from "lucide-react";
import Link from "next/link";
type TopbarProps = {
  collapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
};

export default function Topbar({
  collapsed,
  onToggleSidebar,
  onOpenMobileMenu,
}: TopbarProps) {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadUser() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!mounted) return;

      if (error || !user) {
        router.replace("/admin/login");
        return;
      }

      setEmail(user.email ?? null);
      setLoading(false);
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.replace("/admin/login");
        return;
      }

      setEmail(session.user.email ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router, supabase]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <header className="flex h-16 items-center justify-between border-b border-(--admin-border) bg-(--admin-surface) px-6">
      <button
        onClick={onOpenMobileMenu}
        className="cursor-pointer lg:hidden flex items-center justify-center rounded-lg p-2 text-(--admin-text) hover:bg-(--admin-hover)"
        aria-label="Open navigation menu"
      >
        <Menu size={24} />
      </button>
      <Link
        href="/"
        className="inline-flex w-fit items-center gap-2 rounded-lg border border-(--admin-border) bg-(--admin-surface) px-4 py-2.5 text-sm font-medium text-(--admin-text) transition hover:bg-(--admin-hover)"
      >
        <Store size={17} />
        Return to Storefront
      </Link>
      <div className="flex items-center gap-4">
        <div className="hidden items-center gap-2 sm:flex">
          <UserCircle size={20} className="text-(--admin-muted)" />

          <div>
            <p className="text-xs font-medium text-(--admin-text)">
              {loading ? "Checking session..." : "Signed in"}
            </p>
            <p className="text-xs text-(--admin-muted)">{email ?? ""}</p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="cursor-pointer flex items-center gap-2 rounded-lg border border-(--admin-border) px-3 py-2 text-sm text-(--admin-text) transition hover:bg-(--admin-hover)"
        >
          <LogOut size={16} />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
}
