"use client";

import { useEffect, useState } from "react";
import { isFirebaseConfigured } from "@/lib/firebase";

interface HealthResponse {
  status: string;
  service: string;
  firestore: string;
  timestamp: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export default function Home() {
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
          Fase 1 — Fondasi Sistem
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
          Aplikasi Cashflow Pribadi
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Verifikasi koneksi Frontend Next.js, Tailwind CSS, Backend Go, dan
          konfigurasi Firebase.
        </p>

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
                  Firestore backend: {health?.firestore}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
