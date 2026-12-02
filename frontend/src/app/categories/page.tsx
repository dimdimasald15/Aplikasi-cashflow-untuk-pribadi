"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  TRANSACTION_TYPES,
  type Category,
  type CategoryPayload,
  type TransactionType,
} from "@/types/transaction";

interface CategoriesResponse {
  categories: Category[];
}

const COLOR_PRESETS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#16a34a",
  "#0ea5e9",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#64748b",
];

export default function CategoriesPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [colorCode, setColorCode] = useState("#3b82f6");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!user) return;
    const data = await apiFetch<CategoriesResponse>("/api/v1/categories");
    setCategories(data.categories ?? []);
  }, [user]);

  useEffect(() => {
    let active = true;

    async function init() {
      if (!user) return;
      try {
        setLoading(true);
        setError(null);
        const data = await apiFetch<CategoriesResponse>("/api/v1/categories");
        if (active) {
          setCategories(data.categories ?? []);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat kategori."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [user]);

  function openCreate(defaultType: TransactionType = "EXPENSE") {
    setEditing(null);
    setName("");
    setType(defaultType);
    setColorCode("#3b82f6");
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setColorCode(cat.color_code);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Nama kategori wajib diisi.");
      return;
    }

    const payload: CategoryPayload = {
      name: name.trim(),
      type,
      color_code: colorCode,
    };

    try {
      setSubmitting(true);
      if (editing) {
        await apiFetch<Category>(`/api/v1/categories/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch<Category>("/api/v1/categories", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setFormOpen(false);
      setEditing(null);
      await loadCategories();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan kategori."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCat) return;
    try {
      setDeleting(true);
      setError(null);
      await apiFetch(`/api/v1/categories/${deletingCat.id}`, {
        method: "DELETE",
      });
      setDeletingCat(null);
      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus kategori."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Kategori Transaksi (5 Tipe)
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Kategori bawaan tersedia otomatis. Anda bisa menambah, mengubah,
                atau menghapus custom kategori pribadi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreate()}
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              + Tambah Custom Kategori
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Memuat kategori...
            </div>
          ) : (
            <div className="space-y-4">
              {TRANSACTION_TYPES.map((t) => {
                const items = categories.filter((c) => c.type === t.value);
                return (
                  <section
                    key={t.value}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t.badgeClass}`}
                        >
                          {t.label}
                        </span>
                        <span className="text-xs text-slate-500">
                          {t.description}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCreate(t.value)}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        + Tambah di {t.label}
                      </button>
                    </div>

                    {items.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-400">
                        Belum ada kategori untuk tipe ini.
                      </p>
                    ) : (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {items.map((cat) => (
                          <div
                            key={cat.id}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-800"
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: cat.color_code }}
                            />
                            <span>{cat.name}</span>
                            {cat.is_default ? (
                              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] text-slate-600">
                                Bawaan
                              </span>
                            ) : (
                              <span className="ml-1 inline-flex items-center gap-1.5 border-l border-slate-200 pl-2">
                                <button
                                  type="button"
                                  onClick={() => openEdit(cat)}
                                  className="text-blue-600 hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingCat(cat)}
                                  className="text-red-600 hover:underline"
                                >
                                  Hapus
                                </button>
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {editing ? "Edit Custom Kategori" : "Tambah Custom Kategori"}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
                >
                  Tutup
                </button>
              </div>

              {formError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="cat-type"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Tipe Klasifikasi
                  </label>
                  <select
                    id="cat-type"
                    value={type}
                    onChange={(e) => setType(e.target.value as TransactionType)}
                    className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {TRANSACTION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label} — {t.description}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cat-name"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Nama Kategori
                  </label>
                  <input
                    id="cat-name"
                    type="text"
                    required
                    maxLength={64}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Freelance, Reksadana, Ngopi"
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <span className="block text-sm font-medium text-slate-700">
                    Warna Label
                  </span>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setColorCode(preset)}
                        aria-label={`Pilih warna ${preset}`}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          colorCode.toLowerCase() === preset
                            ? "scale-110 border-slate-900"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: preset }}
                      />
                    ))}
                    <input
                      type="color"
                      value={colorCode}
                      onChange={(e) => setColorCode(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    disabled={submitting}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submitting ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {deletingCat && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <h2 className="text-base font-bold text-slate-900">
                Hapus Custom Kategori?
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Kategori{" "}
                <span className="font-semibold text-slate-900">
                  {deletingCat.name}
                </span>{" "}
                akan dihapus. Transaksi lama yang sudah memakai nama kategori ini
                tetap tersimpan.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingCat(null)}
                  disabled={deleting}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
