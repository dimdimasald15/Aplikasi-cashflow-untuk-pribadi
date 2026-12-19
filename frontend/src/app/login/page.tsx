"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthCard, authInput, authLabel, authPrimaryButton } from "@/components/AuthCard";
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
  const disabled = submitting || processingRedirect || !firebaseReady;

  return (
    <AuthCard
      title="Masuk"
      description="Lanjutkan mencatat dan memantau arus kasmu."
      firebaseReady={firebaseReady}
      status={processingRedirect
        ? (redirectingToGoogle ? "Mengalihkan ke Google…" : "Memproses autentikasi Google…")
        : undefined}
      error={error ?? redirectError}
      disabled={disabled}
      googleLabel={processingRedirect ? "Memproses Google…" : "Masuk dengan Google"}
      onGoogle={handleGoogleLogin}
      alternate={{ prompt: "Belum punya akun?", href: "/register", label: "Daftar" }}
    >
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className={authLabel}>Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className={authInput}
          />
        </div>
        <div>
          <label htmlFor="password" className={authLabel}>Kata sandi</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInput}
          />
        </div>
        <button type="submit" disabled={disabled} className={authPrimaryButton}>
          {submitting ? "Memproses…" : "Masuk"}
        </button>
      </form>
    </AuthCard>
  );
}
