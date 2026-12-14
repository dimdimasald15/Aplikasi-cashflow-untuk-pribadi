"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/authErrors";

export default function LoginPage() {
  const {
    user,
    loading,
    redirectLoading,
    redirectError,
    firebaseReady,
    signInWithEmail,
    signInWithGoogle,
    clearRedirectError,
  } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [redirectingToGoogle, setRedirectingToGoogle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !redirectLoading && user) {
      router.replace("/dashboard");
    }
  }, [loading, redirectLoading, user, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    clearRedirectError();
    if (!email.trim() || !password) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }

    try {
      setSubmitting(true);
      await signInWithEmail(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    clearRedirectError();
    try {
      setSubmitting(true);
      const outcome = await signInWithGoogle();
      if (outcome === "redirect") {
        setRedirectingToGoogle(true);
        return;
      }
      router.replace("/dashboard");
    } catch (err) {
      setRedirectingToGoogle(false);
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const processingRedirect = redirectLoading || redirectingToGoogle;
  const displayError = error ?? redirectError;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Masuk ke Cashflow Pribadi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola pencatatan keuangan pribadi Anda dengan cepat.
        </p>

        {!firebaseReady && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Konfigurasi Firebase belum diisi di{" "}
            <code className="font-mono">frontend/.env.local</code>.
          </div>
        )}

        {processingRedirect && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
            <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600" />
            <span>
              {redirectingToGoogle
                ? "Mengalihkan ke halaman login Google..."
                : "Memproses autentikasi Google..."}
            </span>
          </div>
        )}

        {displayError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {displayError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-slate-700"
            >
              Kata Sandi
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || processingRedirect || !firebaseReady}
            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs text-slate-400">atau</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={submitting || processingRedirect || !firebaseReady}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {processingRedirect ? "Memproses Google..." : "Masuk dengan Google"}
        </button>

        <p className="mt-6 text-center text-sm text-slate-600">
          Belum punya akun?{" "}
          <Link
            href="/register"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Daftar di sini
          </Link>
        </p>
      </div>
    </main>
  );
}
