"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthCard, authInput, authLabel, authPrimaryButton } from "@/components/AuthCard";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/authErrors";

export default function RegisterPage() {
  const {
    user,
    loading,
    redirectLoading,
    redirectError,
    firebaseReady,
    registerWithEmail,
    signInWithGoogle,
    clearRedirectError,
  } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    try {
      setSubmitting(true);
      await registerWithEmail(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleRegister() {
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
      title="Buat akun"
      description="Mulai catat pemasukan dan pengeluaranmu."
      firebaseReady={firebaseReady}
      status={processingRedirect
        ? (redirectingToGoogle ? "Mengalihkan ke Google…" : "Memproses autentikasi Google…")
        : undefined}
      error={error ?? redirectError}
      disabled={disabled}
      googleLabel={processingRedirect ? "Memproses Google…" : "Daftar dengan Google"}
      onGoogle={handleGoogleRegister}
      alternate={{ prompt: "Sudah punya akun?", href: "/login", label: "Masuk" }}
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
            autoComplete="new-password"
            aria-describedby="password-hint"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInput}
          />
          <p id="password-hint" className="mt-1.5 text-xs text-muted">Minimal 6 karakter.</p>
        </div>
        <div>
          <label htmlFor="confirmPassword" className={authLabel}>Konfirmasi kata sandi</label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={authInput}
          />
        </div>
        <button type="submit" disabled={disabled} className={authPrimaryButton}>
          {submitting ? "Mendaftar…" : "Daftar"}
        </button>
      </form>
    </AuthCard>
  );
}
