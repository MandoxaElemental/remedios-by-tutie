"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  UserRound,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import CartPreview from "./CartPreview";
import { createClient } from "@/lib/supabase/client";

export default function StorefrontHeader() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function checkAccount(
      user: {
        id: string;
        email?: string;
      } | null,
    ) {
      if (!active) return;

      setEmail(user?.email ?? null);
      setIsAdmin(false);

      if (!user) {
        setIsLoading(false);
        return;
      }

      const { data } = await supabase
        .from("admin_users")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      setIsAdmin(data?.role === "admin" || data?.role === "owner");
      setIsLoading(false);
    }

    supabase.auth.getSession().then(({ data }) => {
      void checkAccount(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void checkAccount(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function handleLogout() {
    await supabase.auth.signOut();
    setIsOpen(false);
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E0D8] bg-[#FAF6EE]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center">
          <img
            src="/Remedios_Logo.png"
            alt="Remedios by Tutie"
            className="h-10 w-auto"
          />
        </Link>

        <nav className="flex items-center gap-5">
          {email ? (
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsOpen((open) => !open)}
                aria-label="Account menu"
                aria-expanded={isOpen}
                className="cursor-pointer flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E0D8] text-[#095E8E] transition hover:border-[#095E8E] hover:bg-white"
              >
                <UserRound size={20} />
              </button>
              {isOpen && (
                <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-xl border border-[#E5E0D8] bg-white shadow-lg">
                  <div className="border-b border-[#E5E0D8] px-4 py-4">
                    <p className="text-sm font-semibold text-[#25313A]">
                      Your Account
                    </p>
                    <p className="mt-1 break-all text-xs text-gray-500">
                      {email}
                    </p>
                  </div>

                  <div className="p-2">
                    {isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setIsOpen(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#095E8E] transition hover:bg-[#FAF6EE]"
                      >
                        <LayoutDashboard size={17} />
                        Dashboard
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                    >
                      <LogOut size={17} />
                      Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-full border border-[#095E8E] px-5 py-2.5 text-sm font-semibold text-[#095E8E] transition hover:bg-[#095E8E] hover:text-white"
            >
              Login
            </Link>
          )}

          <CartPreview />
        </nav>
      </div>
    </header>
  );
}
