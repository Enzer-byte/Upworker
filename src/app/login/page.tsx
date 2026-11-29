"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import {
  AlertTriangleIcon,
  CheckIcon,
  ShieldCheckIcon,
} from "@/components/Icons";

type AuthMode = "password" | "magic_link";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const IS_DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

export default function LoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (IS_DEMO_MODE || loading) return;

    setLoading(true);
    setError(null);
    setMagicLinkSent(false);

    try {
      const supabase = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);

      if (authMode === "password") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        router.push("/");
        router.refresh();
      } else {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (otpError) throw otpError;
        setMagicLinkSent(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-4 py-10 text-[#F4F4F5]">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#10B981]/30 bg-[#10B981]/15 font-mono text-base font-bold text-[#10B981]">
            U
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-lg font-bold tracking-tight text-[#F4F4F5]">
                Upworker
              </h1>
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            </div>
            <p className="text-xs text-[#A1A1AA]">
              Ebenezer O. · Single-user workspace access
            </p>
          </div>
        </div>

        {/* Demo Mode Notice */}
        {IS_DEMO_MODE && (
          <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-[#F59E0B]">
                  Running in Local Demo Mode
                </p>
                <p className="leading-relaxed text-[#A1A1AA]">
                  Supabase environment variables (
                  <code className="font-mono text-[#F4F4F5]">
                    NEXT_PUBLIC_SUPABASE_URL
                  </code>{" "}
                  and{" "}
                  <code className="font-mono text-[#F4F4F5]">
                    NEXT_PUBLIC_SUPABASE_ANON_KEY
                  </code>
                  ) are not configured. Proposals are stored locally in your
                  browser without authentication.
                </p>
                <Link
                  href="/"
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#10B981] px-3.5 py-1.5 font-semibold text-[#09090B] transition-colors hover:bg-[#34D399]"
                >
                  Open Demo Studio
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Sign-in Card */}
        <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F4F4F5]">Sign in</h2>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#10B981]">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              Supabase Auth
            </span>
          </div>

          {/* Auth Mode Toggle */}
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-[#09090B] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("password");
                setError(null);
              }}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                authMode === "password"
                  ? "bg-[#18181B] text-[#F4F4F5] ring-1 ring-white/[0.12]"
                  : "text-[#A1A1AA] hover:text-[#F4F4F5]"
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("magic_link");
                setError(null);
              }}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                authMode === "magic_link"
                  ? "bg-[#18181B] text-[#F4F4F5] ring-1 ring-white/[0.12]"
                  : "text-[#A1A1AA] hover:text-[#F4F4F5]"
              }`}
            >
              Magic Link
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1 block text-xs font-medium text-[#A1A1AA]"
              >
                Allowed Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ebenezer@example.com"
                disabled={IS_DEMO_MODE}
                className="min-h-[42px] w-full rounded-lg border border-white/[0.08] bg-[#09090B] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#10B981]/60 focus:outline-none focus:ring-1 focus:ring-[#10B981]/40 disabled:opacity-50"
              />
            </div>

            {authMode === "password" && (
              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 block text-xs font-medium text-[#A1A1AA]"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  disabled={IS_DEMO_MODE}
                  className="min-h-[42px] w-full rounded-lg border border-white/[0.08] bg-[#09090B] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#10B981]/60 focus:outline-none focus:ring-1 focus:ring-[#10B981]/40 disabled:opacity-50"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]"
              >
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {magicLinkSent && (
              <div className="flex items-start gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#10B981]">
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Magic link sent to <strong>{email}</strong>. Check your inbox
                  to finish signing in.
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={IS_DEMO_MODE || loading}
              className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading
                ? "Signing in..."
                : authMode === "password"
                  ? "Sign In"
                  : "Send Magic Link"}
            </button>
          </form>
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            &larr; Back to Proposal Studio
          </Link>
        </div>
      </div>
    </div>
  );
}
