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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F9F8F6] px-4 py-10 text-[#141413]">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] font-serif text-xl text-[#1D4ED8]">
            U
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-2xl tracking-tight text-[#141413]">
                Upworker
              </h1>
              <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
            </div>
            <p className="text-xs text-[#575652]">
              Single-user workspace access
            </p>
          </div>
        </div>

        {/* Demo Mode Notice */}
        {IS_DEMO_MODE && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-[#B45309]">
                  Running in Local Demo Mode
                </p>
                <p className="leading-relaxed text-[#575652]">
                  Supabase environment variables (
                  <code className="rounded bg-[#F2F0EB] px-1 py-0.5 font-mono text-[#141413]">
                    NEXT_PUBLIC_SUPABASE_URL
                  </code>{" "}
                  and{" "}
                  <code className="rounded bg-[#F2F0EB] px-1 py-0.5 font-mono text-[#141413]">
                    NEXT_PUBLIC_SUPABASE_ANON_KEY
                  </code>
                  ) are not configured. Proposals are stored locally in your
                  browser without authentication.
                </p>
                <Link
                  href="/"
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 font-medium text-white transition-colors hover:bg-[#1E40AF]"
                >
                  Open Demo Studio
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Sign-in Card */}
        <div className="rounded-xl border border-[#E5E3DC] bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl tracking-tight text-[#141413]">
              Sign in
            </h2>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#0F766E]">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              Supabase Auth
            </span>
          </div>

          {/* Auth Mode Toggle */}
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-[#E5E3DC] bg-[#F2F0EB] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("password");
                setError(null);
              }}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                authMode === "password"
                  ? "border border-[#D4D1C8] bg-white text-[#141413] shadow-2xs"
                  : "border border-transparent text-[#575652] hover:text-[#141413]"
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
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                authMode === "magic_link"
                  ? "border border-[#D4D1C8] bg-white text-[#141413] shadow-2xs"
                  : "border border-transparent text-[#575652] hover:text-[#141413]"
              }`}
            >
              Magic Link
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1 block text-xs font-medium text-[#575652]"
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
                placeholder="you@example.com"
                disabled={IS_DEMO_MODE}
                className="min-h-[42px] w-full rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] px-3 py-2 text-sm text-[#141413] placeholder:text-[#8C8A82] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]/25 disabled:opacity-50"
              />
            </div>

            {authMode === "password" && (
              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 block text-xs font-medium text-[#575652]"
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
                  className="min-h-[42px] w-full rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] px-3 py-2 text-sm text-[#141413] placeholder:text-[#8C8A82] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]/25 disabled:opacity-50"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]"
              >
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {magicLinkSent && (
              <div className="flex items-start gap-2 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-3 py-2 text-xs text-[#0F766E]">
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
              className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-45"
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
            className="text-xs font-medium text-[#575652] hover:text-[#141413]"
          >
            &larr; Back to Proposal Studio
          </Link>
        </div>
      </div>
    </div>
  );
}
