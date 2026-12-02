"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { TRANSACTION_TYPES, type Category } from "@/types/transaction";

interface CategoriesResponse {
  categories: Category[];
}

export default function DashboardPage() {
  const { user, syncedProfile, syncError, refreshSync } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [catLoading, setCatLoading] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadCategories() {
      if (!user) return;
      try {
        setCatLoading(true);
        setCatError(null);
        const data = await apiFetch<CategoriesResponse>("/api/v1/categories");
        if (active) {
          setCategories(data.categories ?? []);
        }
      } catch (err) {
        if (active) {
          setCatError(
            err instanceof Error ? err.message : "Gagal memuat kategori."
          );
        }
      } finally {
        if (active) {
          setCatLoading(false);
        }
      }
    }

    loadCategories();
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                5 Klasifikasi Cashflow & SPK Tersier
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                Selamat Datang{user?.email ? `, ${user.email}` : ""}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Kelola transaksi dengan 5 klasifikasi, atur custom kategori,
                atau evaluasi pembelian barang tersier lewat SPK.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/transactions"
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                Kelola Transaksi
              </Link>
              <Link
                href="/decision"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
              >
                SPK Belanja
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Status Profil User (Firestore Sync)
              </h2>
              {syncedProfile ? (
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">UID</dt>
                    <dd className="truncate font-mono text-xs text-slate-800">
                      {syncedProfile.uid}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="text-slate-900">{syncedProfile.email}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Terdaftar</dt>
                    <dd className="text-slate-700">
                      {new Date(syncedProfile.created_at).toLocaleString(
                        "id-ID"
                      )}
                    </dd>
                  </div>
                </dl>
              ) : syncError ? (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-red-600">{syncError}</p>
                  <button
                    type="button"
                    onClick={refreshSync}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Coba Sinkronisasi Ulang
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  Menyinkronkan profil dengan backend...
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                  Ringkasan Kategori (5 Tipe)
                </h2>
                <Link
                  href="/categories"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Kelola Kategori
                </Link>
              </div>
              {catLoading ? (
                <p className="mt-4 text-sm text-slate-500">Memuat kategori...</p>
              ) : catError ? (
                <p className="mt-4 text-sm text-red-600">{catError}</p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {TRANSACTION_TYPES.map((t) => {
                    const count = categories.filter(
                      (c) => c.type === t.value
                    ).length;
                    return (
                      <li
                        key={t.value}
                        className="flex items-center justify-between text-sm"
                      >
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t.badgeClass}`}
                        >
                          {t.label}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {count} kategori
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
