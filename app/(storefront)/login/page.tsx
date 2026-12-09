"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
} from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  // Check whether an admin is already signed in.

  useEffect(() => {
    let active = true;

    async function checkExistingSession() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!active) return;

        if (sessionError || !session?.user) {
          setCheckingSession(false);
          return;
        }

        if (!sessionError && session?.user) {
          const { data: admin } = await supabase
            .from("admin_users")
            .select("role")
            .eq("id", session.user.id)
            .maybeSingle();

          if (!active) return;

          router.replace(admin ? "/admin" : "/");
          router.refresh();
          return;
        }

        setCheckingSession(false);
      } catch (err) {
        console.error("Session check failed:", err);

        if (active) {
          setCheckingSession(false);
        }
      }
    }

    checkExistingSession();

    return () => {
      active = false;
    };
  }, [router, supabase]);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (loginError) {
      setError(
        loginError.message === "Invalid login credentials"
          ? "Incorrect email address or password."
          : loginError.message,
      );
      setLoading(false);
      return;
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();

    if (adminError) {
      setError(
        "We couldn't verify your account permissions. Please try again.",
      );
      setLoading(false);
      return;
    }

    router.replace(admin ? "/admin" : "/");
    router.refresh();
  }

  // Prevent the login form from flashing before session verification.
  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF6EE]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#095E8E]" />
          <p className="text-sm text-[#69737A]">Checking your session...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF6EE] px-4 py-12">
      <div className="w-full max-w-md">
        {/* Back to storefront */}
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#69737A] transition hover:text-[#095E8E]"
        >
          <ArrowLeft size={16} />
          Back to Storefront
        </Link>

        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8 shadow-sm sm:p-10">
          {/* Logo / Heading */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-[#095E8E] text-white">
              <LockKeyhole size={24} />
            </div>

            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#317DA2]">
              Remedios by Tutie
            </p>

            <h1 className="mt-3 text-2xl font-semibold text-[#095E8E]">
              Welcome Back
            </h1>

            <p className="mt-2 text-sm text-[#69737A]">
              Sign in to your Remedios account.
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-5">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-[#25313A]"
              >
                Email Address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA3A9]"
                />

                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={loading}
                  className="w-full rounded-lg border border-[#E5E0D8] bg-white py-3 pl-10 pr-3 text-sm text-[#25313A] outline-none transition placeholder:text-[#A6ADB1] focus:border-[#095E8E] focus:ring-2 focus:ring-[#095E8E]/10 disabled:opacity-60"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-[#25313A]"
                >
                  Password
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  disabled={loading}
                  className="w-full rounded-lg border border-[#E5E0D8] bg-white px-3 py-3 pr-12 text-sm text-[#25313A] outline-none transition placeholder:text-[#A6ADB1] focus:border-[#095E8E] focus:ring-2 focus:ring-[#095E8E]/10 disabled:opacity-60"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#9AA3A9] transition hover:text-[#095E8E]"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Sign In */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#095E8E] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#074B72] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          {/* Footer */}
          <div className="mt-8 border-t border-[#E5E0D8] pt-6 text-center">
            <p className="text-sm text-[#69737A]">
              Don't have an account?{" "}
              <Link
                href="/signup"
                className="font-semibold text-[#095E8E] transition hover:text-[#317DA2]"
              >
                Sign Up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
