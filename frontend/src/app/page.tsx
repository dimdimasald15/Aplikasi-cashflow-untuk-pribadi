"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { API_BASE_URL } from "@/lib/api";
import { isFirebaseConfigured } from "@/lib/firebase";

interface HealthResponse {
  status: string;
  service: string;
  postgresql: string;
  auth: string;
  timestamp: string;
}

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const firebaseReady = isFirebaseConfigured();

  useEffect(() => {
    const controller = new AbortController();

    async function checkBackend() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`${API_BASE_URL}/api/v1/health`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data: HealthResponse = await res.json();
        setHealth(data);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal menghubungi backend Go"
          );
        }
      } finally {
        setLoading(false);
      }
    }

    checkBackend();
    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          Rilis Penuh — Cashflow, Budget, SPK & OCR
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
          Arus Tenang
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Catat dan pantau arus kas pribadi dengan autentikasi Firebase dan
          backend Go.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {!authLoading && user ? (
            <Link
              href="/dashboard"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Buka Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Daftar Akun
              </Link>
            </>
          )}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Firebase Client SDK
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {firebaseReady ? "Terkonfigurasi" : "Belum Dikonfigurasi"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {firebaseReady
                ? "Variabel NEXT_PUBLIC_FIREBASE_* terdeteksi."
                : "Salin .env.example ke frontend/.env.local lalu isi kredensial Firebase."}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Backend Go API
            </p>
            {loading ? (
              <p className="mt-2 text-sm font-medium text-slate-500">
                Memeriksa {API_BASE_URL}/api/v1/health...
              </p>
            ) : error ? (
              <>
                <p className="mt-2 text-sm font-semibold text-red-600">
                  Tidak Terhubung ({error})
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Jalankan server Go di {API_BASE_URL} untuk memverifikasi
                  health check.
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm font-semibold text-emerald-600">
                  {health?.status.toUpperCase()} ({health?.service})
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  PostgreSQL backend: {health?.postgresql}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
