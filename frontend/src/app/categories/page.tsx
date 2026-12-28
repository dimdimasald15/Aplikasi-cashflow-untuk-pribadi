"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AppDialog } from "@/components/AppDialog";
import { AppShell } from "@/components/AppShell";
import { LoadError } from "@/components/LoadError";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  BulkCategoryDialog,
  BulkCreateCategories,
  bulkDanger,
  bulkPrimary,
  bulkSecondary,
  defaultCategoryColor,
  focusRing,
} from "./BulkCategories";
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
  defaultCategoryColor,
  "#00482f",
  "#4b99e6",
  "#005fb9",
  "#8dc63f",
  "#a8ea4c",
  "#64666a",
  "#3d4045",
  "#b7ecda",
  "#9ae600",
];

const typeDot: Record<TransactionType, string> = {
  INCOME: "bg-tx-income",
  EXPENSE: "bg-tx-expense",
  INVESTMENT: "bg-tx-investment",
  DEBT_IN: "bg-tx-debt-in",
  DEBT_OUT: "bg-tx-debt-out",
};
const field = `mt-1 block w-full rounded-ctrl border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink ${focusRing}`;
const lockedMessage = "Kategori terkunci. Aktifkan 'Bisa diubah' untuk mengedit atau menghapus.";

export default function CategoriesPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [colorCode, setColorCode] = useState(defaultCategoryColor);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [bulkCreateOpen, setBulkCreateOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteFailures, setBulkDeleteFailures] = useState<string[]>([]);
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);

  const editableCategories = categories.filter((category) => category.is_default);
  const selected = new Set(selectedIds);
  const selectedCategories = editableCategories.filter((category) => selected.has(category.id));

  useEffect(() => {
    let active = true;

    async function init() {
      if (!user) return;
      try {
        setLoading(true);
        setLoadError(null);
        const data = await apiFetch<CategoriesResponse>("/api/v1/categories");
        if (active) {
          setCategories(data.categories ?? []);
        }
      } catch (err) {
        if (active) {
          setLoadError(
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
  }, [user, retryCount]);

  function openCreate(defaultType: TransactionType = "EXPENSE") {
    setEditing(null);
    setName("");
    setType(defaultType);
    setColorCode(defaultCategoryColor);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(cat: Category) {
    if (!cat.is_default) return;
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setColorCode(cat.color_code);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleToggleDefault(cat: Category) {
    try {
      setTogglingId(cat.id);
      setError(null);
      const updated = await apiFetch<Category>(
        `/api/v1/categories/${cat.id}/toggle-default`,
        {
          method: "PATCH",
          body: JSON.stringify({ is_default: !cat.is_default }),
        }
      );
      setCategories((prev) =>
        prev.map((item) => (item.id === cat.id ? updated : item))
      );
      if (!updated.is_default) setSelectedIds((ids) => ids.filter((id) => id !== cat.id));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengubah status is_default kategori."
      );
    } finally {
      setTogglingId(null);
    }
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
      setRetryCount((count) => count + 1);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan kategori."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCat || !deletingCat.is_default) return;
    try {
      setDeleting(true);
      setDeleteError(null);
      await apiFetch(`/api/v1/categories/${deletingCat.id}`, {
        method: "DELETE",
      });
      setSelectedIds((ids) => ids.filter((id) => id !== deletingCat.id));
      setDeletingCat(null);
      setRetryCount((count) => count + 1);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Gagal menghapus kategori."
      );
    } finally {
      setDeleting(false);
    }
  }

  function toggleSelection(id: string) {
    setSelectedIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  }

  function handleBulkCreated(created: Category[], pending: number) {
    if (created.length) {
      setCategories((current) => [...current, ...created].sort((a, b) =>
        Number(b.is_default) - Number(a.is_default) || a.name.localeCompare(b.name)
      ));
    }
    setBulkNotice(`${created.length} kategori ditambahkan.${pending ? ` ${pending} belum tersimpan.` : ""}`);
  }

  async function handleBulkDelete() {
    if (bulkDeleting || !selectedCategories.length) return;
    setBulkDeleting(true);
    setBulkDeleteFailures([]);
    setBulkNotice(null);
    const deleted = new Set<string>();
    const failures: string[] = [];
    for (const category of selectedCategories) {
      try {
        await apiFetch(`/api/v1/categories/${category.id}`, { method: "DELETE" });
        deleted.add(category.id);
      } catch (error) {
        failures.push(`${category.name}: ${error instanceof Error ? error.message : "Gagal menghapus kategori."}`);
      }
    }
    setCategories((current) => current.filter((category) => !deleted.has(category.id)));
    setSelectedIds((ids) => ids.filter((id) => !deleted.has(id)));
    setBulkDeleteFailures(failures);
    setBulkNotice(`${deleted.size} kategori dihapus.${failures.length ? ` ${failures.length} gagal dihapus.` : ""}`);
    setBulkDeleting(false);
    if (!failures.length) setBulkDeleteOpen(false);
  }

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="@container space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-[28px] font-bold leading-tight text-ink">
                Kategori transaksi
              </h1>
              <p className="mt-1 text-sm text-body">
                Kelola kategori per tipe transaksi. Aktifkan “Bisa diubah” untuk mengubah atau menghapus kategori.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={bulkSecondary} disabled={loading} onClick={() => {
                setBulkNotice(null);
                setBulkCreateOpen(true);
              }}>Tambah massal</button>
              <button
                type="button"
                onClick={() => openCreate()}
                className={bulkPrimary}
              >
                + Tambah Kategori
              </button>
            </div>
          </div>

          {bulkNotice && <p role="status" className="text-sm text-body">{bulkNotice}</p>}
          {!loading && !loadError && editableCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline-strong bg-canvas px-3 py-2">
              <label className="flex items-center gap-2 text-sm text-body">
                <input
                  type="checkbox"
                  checked={selectedCategories.length === editableCategories.length}
                  ref={(input) => {
                    if (input) input.indeterminate = selectedCategories.length > 0 && selectedCategories.length < editableCategories.length;
                  }}
                  onChange={(event) => setSelectedIds(event.target.checked ? editableCategories.map(({ id }) => id) : [])}
                  className={`size-4 accent-primary ${focusRing}`}
                />
                Pilih semua kategori yang bisa dihapus
              </label>
              {selectedCategories.length > 0 && (
                <>
                  <span className="text-sm tabular-nums text-body">{selectedCategories.length} dipilih</span>
                  <button
                    type="button"
                    className={bulkDanger}
                    onClick={() => {
                      setBulkDeleteFailures([]);
                      setBulkDeleteOpen(true);
                    }}
                  >
                    Hapus terpilih
                  </button>
                </>
              )}
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-card border border-danger bg-canvas p-4 text-sm text-danger">
              {error}
            </div>
          )}

          {loading ? (
            <div role="status" className="rounded-2xl border border-hairline-strong bg-canvas p-8 text-center text-sm text-muted">
              Memuat kategori...
            </div>
          ) : loadError ? (
            <LoadError message={loadError} onRetry={() => setRetryCount((count) => count + 1)} />
          ) : categories.length === 0 ? (
            <div className="rounded-card border border-hairline-strong bg-canvas-soft p-6 text-center">
              <p className="text-sm text-body">Belum ada kategori. Tambahkan kategori untuk mulai mengelompokkan transaksi.</p>
              <button type="button" className={`mt-3 ${bulkPrimary}`} onClick={() => openCreate()}>
                Tambah kategori
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {TRANSACTION_TYPES.map((t) => {
                const items = categories.filter((c) => c.type === t.value);
                return (
                  <section
                    key={t.value}
                    className="rounded-2xl border border-hairline-strong bg-canvas p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full border border-transparent bg-mint-50 px-2.5 py-0.5 text-xs font-semibold text-forest"
                        >
                          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${typeDot[t.value]}`} />
                          {t.label}
                        </span>
                        <span className="text-xs text-muted">
                          {t.description}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCreate(t.value)}
                        className={`min-h-11 rounded-ctrl px-2 text-xs font-semibold text-primary hover:underline ${focusRing}`}
                      >
                        + Tambah di {t.label}
                      </button>
                    </div>

                    {items.length === 0 ? (
                      <p className="mt-3 text-xs text-muted">
                        Belum ada kategori untuk tipe ini.
                      </p>
                    ) : (
                      <div className="mt-4 grid min-w-0 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
                        {items.map((cat) => {
                          const isUnlocked = cat.is_default;
                          const isToggling = togglingId === cat.id;
                          return (
                            <div
                              key={cat.id}
                              className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-3 rounded-xl border border-hairline-strong px-3.5 py-2.5 transition-colors sm:flex-nowrap ${
                                isUnlocked
                                  ? "bg-canvas"
                                  : "bg-canvas-soft"
                              }`}
                            >
                               <input
                                 type="checkbox"
                                 aria-label={`Pilih kategori ${cat.name}`}
                                 title={isUnlocked ? "Pilih untuk hapus massal" : "Kategori terkunci"}
                                 checked={isUnlocked && selected.has(cat.id)}
                                 disabled={!isUnlocked || isToggling}
                                 onChange={() => toggleSelection(cat.id)}
                                 className={`size-4 shrink-0 accent-primary disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                               />
                               <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-3 w-3 shrink-0 rounded-full"
                                    style={{ backgroundColor: cat.color_code }}
                                  />
                                  <span className="min-w-0 truncate text-sm font-medium text-ink">
                                    {cat.name}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      isUnlocked
                                        ? "bg-mint-50 text-forest"
                                        : "bg-hairline text-muted"
                                    }`}
                                  >
                                    {isUnlocked ? "Bisa diubah" : "Terkunci"}
                                  </span>
                                </div>
                              </div>

                              <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={isUnlocked}
                                  aria-label={`Izin mengubah kategori ${cat.name}`}
                                  title={
                                    isUnlocked
                                      ? "Kunci kategori"
                                      : "Izinkan kategori diubah"
                                  }
                                  disabled={isToggling}
                                  onClick={() => handleToggleDefault(cat)}
                                  className={`relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors motion-reduce:transition-none disabled:cursor-wait disabled:opacity-60 sm:h-5 sm:w-9 ${focusRing} ${
                                    isUnlocked
                                      ? "bg-primary"
                                      : "bg-hairline-strong"
                                  }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-5 w-9 shrink-0 rounded-full bg-canvas shadow-none transition-transform motion-reduce:transition-none sm:h-4 sm:w-4 ${isUnlocked ? "translate-x-4 sm:translate-x-4" : "-translate-x-4 sm:translate-x-0"}`}
                                  />
                                </button>

                                <div className="flex items-center gap-1.5 border-l border-hairline pl-2 text-xs">
                                  <button
                                    type="button"
                                    disabled={!isUnlocked}
                                    onClick={() => openEdit(cat)}
                                    title={
                                      isUnlocked
                                        ? "Ubah kategori"
                                        : lockedMessage
                                    }
                                    className={`inline-flex min-h-11 items-center rounded-ctrl px-2 font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-faint disabled:no-underline ${focusRing}`}
                                  >
                                    Ubah
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!isUnlocked}
                                    onClick={() => {
                                      setDeleteError(null);
                                      setDeletingCat(cat);
                                    }}
                                    title={
                                      isUnlocked
                                        ? "Hapus kategori"
                                        : lockedMessage
                                    }
                                    className={`inline-flex min-h-11 items-center rounded-ctrl px-2 font-medium text-danger hover:underline disabled:cursor-not-allowed disabled:text-faint disabled:no-underline ${focusRing}`}
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {bulkCreateOpen && <BulkCreateCategories onClose={() => setBulkCreateOpen(false)} onCreated={handleBulkCreated} />}
        {bulkDeleteOpen && (
          <BulkCategoryDialog title={`Hapus ${selectedCategories.length} kategori terpilih?`} busy={bulkDeleting} onClose={() => setBulkDeleteOpen(false)}>
            <p className="mt-2 text-sm text-body">
              Kategori terpilih akan dihapus. Transaksi lama yang memakai kategori ini tetap tersimpan.
            </p>
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto break-words text-sm text-body">
              {selectedCategories.map((category) => <li key={category.id}>{category.name}</li>)}
            </ul>
            {bulkDeleteFailures.length > 0 && (
              <ul role="alert" className="mt-3 max-h-40 space-y-1 overflow-y-auto break-words rounded-card border border-danger bg-canvas p-3 text-sm text-danger">
                {bulkDeleteFailures.map((message, index) => <li key={index}>{message}</li>)}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" disabled={bulkDeleting} className={bulkSecondary} onClick={() => setBulkDeleteOpen(false)}>Batal</button>
              <button type="button" disabled={bulkDeleting || !selectedCategories.length} className={bulkDanger} onClick={handleBulkDelete}>
                {bulkDeleting ? "Menghapus…" : bulkDeleteFailures.length ? "Coba lagi" : "Ya, hapus"}
              </button>
            </div>
          </BulkCategoryDialog>
        )}

        {formOpen && (
          <AppDialog labelledBy="category-form-title" onClose={() => setFormOpen(false)} busy={submitting} className="max-w-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="category-form-title" className="text-lg font-bold text-ink">
                  {editing ? "Edit Kategori" : "Tambah Kategori"}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={submitting}
                  className={bulkSecondary}
                >
                  Tutup
                </button>
              </div>

              {formError && (
                <div role="alert" className="mt-4 rounded-card border border-danger p-3 text-sm text-danger">
                  {formError}
                </div>
              )}

              {editing && (
                <div className="mt-4 rounded-card bg-mint-50 p-3 text-xs text-forest">
                  Jika nama atau tipe diubah, transaksi dengan kategori ini ikut diperbarui.
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="cat-type"
                    className="block text-sm font-medium text-body"
                  >
                    Tipe Klasifikasi
                  </label>
                  <select
                    id="cat-type"
                    value={type}
                    onChange={(e) => setType(e.target.value as TransactionType)}
                    className={field}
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
                    className="block text-sm font-medium text-body"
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
                    className={field}
                  />
                </div>

                <div>
                  <span className="block text-sm font-medium text-body">
                    Warna Label
                  </span>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setColorCode(preset)}
                        aria-label={`Pilih warna ${preset}`}
                        aria-pressed={colorCode.toLowerCase() === preset}
                        className={`h-7 w-7 rounded-full border-2 ${focusRing} ${
                          colorCode.toLowerCase() === preset
                            ? "border-ink"
                            : "border-hairline-strong"
                        }`}
                        style={{ backgroundColor: preset }}
                      />
                    ))}
                    <input
                      type="color"
                      value={colorCode}
                      onChange={(e) => setColorCode(e.target.value)}
                      aria-label="Pilih warna custom"
                      title="Warna custom"
                      className={`h-8 w-10 cursor-pointer rounded-ctrl border border-hairline-strong bg-canvas p-0.5 ${focusRing}`}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    disabled={submitting}
                    className={bulkSecondary}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className={bulkPrimary}
                  >
                    {submitting ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
          </AppDialog>
        )}

        {deletingCat && (
          <AppDialog labelledBy="delete-category-title" onClose={() => setDeletingCat(null)} busy={deleting} className="max-w-sm">
              <h2 id="delete-category-title" className="text-base font-bold text-ink">
                Hapus Kategori?
              </h2>
              <p className="mt-2 text-sm wrap-anywhere text-body">
                Kategori{" "}
                <span className="font-semibold text-ink">
                  {deletingCat.name}
                </span>{" "}
                akan dihapus. Transaksi lama yang sudah memakai nama kategori ini
                tetap tersimpan.
              </p>
              {deleteError && <p role="alert" className="mt-3 text-sm wrap-anywhere text-danger">{deleteError}</p>}
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingCat(null)}
                  disabled={deleting}
                  className={bulkSecondary}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className={bulkDanger}
                >
                  {deleting ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
          </AppDialog>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
