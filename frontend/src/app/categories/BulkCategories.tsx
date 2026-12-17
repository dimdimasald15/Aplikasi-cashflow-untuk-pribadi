"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";
import { TRANSACTION_TYPES, type Category, type CategoryPayload, type TransactionType } from "@/types/transaction";

export const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const button = `min-h-11 rounded-ctrl px-3 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint ${focusRing}`;
export const bulkSecondary = `${button} border border-hairline-strong bg-canvas text-primary hover:bg-canvas-soft`;
export const bulkDanger = `${button} border border-danger bg-canvas text-danger hover:bg-canvas-soft disabled:border-hairline`;
export const bulkPrimary = `${button} bg-primary text-on-primary hover:bg-primary-deep`;
const field = `mt-1 block min-h-10 min-w-0 rounded-ctrl border border-hairline-strong bg-canvas text-sm text-ink ${focusRing}`;
export const defaultCategoryColor = "#008254";

export function BulkCategoryDialog({ title, busy, onClose, children }: {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="category-bulk-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-card border border-hairline-strong bg-canvas p-4 text-ink shadow-overlay backdrop:bg-ink/30 sm:p-6"
    >
      <h2 id="category-bulk-title" className="text-lg font-bold">{title}</h2>
      {children}
    </dialog>
  );
}

interface Draft extends CategoryPayload {
  id: number;
  error?: string;
}

function newDraft(id: number): Draft {
  return { id, name: "", type: "EXPENSE", color_code: defaultCategoryColor };
}

export function BulkCreateCategories({ onClose, onCreated }: {
  onClose: () => void;
  onCreated: (created: Category[], pending: number) => void;
}) {
  const [rows, setRows] = useState<Draft[]>(() => [newDraft(1)]);
  const [saving, setSaving] = useState(false);
  const nextId = useRef(2);

  function updateRow(id: number, patch: Partial<CategoryPayload>) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...patch, error: undefined } : row));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (rows.some((row) => !row.name.trim())) {
      setRows((current) => current.map((row) => row.name.trim() ? row : { ...row, error: "Nama kategori wajib diisi." }));
      return;
    }

    setSaving(true);
    const created: Category[] = [];
    const pending: Draft[] = [];
    for (const row of rows) {
      const payload: CategoryPayload = { name: row.name.trim(), type: row.type, color_code: row.color_code };
      try {
        created.push(await apiFetch<Category>("/api/v1/categories", { method: "POST", body: JSON.stringify(payload) }));
      } catch (error) {
        pending.push({ ...row, error: error instanceof Error ? error.message : "Gagal membuat kategori." });
      }
    }
    onCreated(created, pending.length);
    setSaving(false);
    if (pending.length) setRows(pending);
    else onClose();
  }

  return (
    <BulkCategoryDialog title="Tambah kategori massal" busy={saving} onClose={onClose}>
      <p className="mt-1 text-sm text-body">Isi nama, tipe, dan warna untuk setiap kategori yang ingin ditambahkan.</p>
      <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
        {rows.map((row, index) => (
          <fieldset key={row.id} disabled={saving} className="min-w-0 rounded-card border border-hairline-strong p-3 disabled:opacity-60">
            <legend className="px-1 text-xs font-semibold">Kategori {index + 1}</legend>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_auto_auto] sm:items-end">
              <label className="text-xs font-medium">
                Nama
                <input required maxLength={64} value={row.name} onChange={(event) => updateRow(row.id, { name: event.target.value })} className={`${field} w-full px-2 py-1.5`} />
              </label>
              <label className="text-xs font-medium">
                Tipe
                <select value={row.type} onChange={(event) => updateRow(row.id, { type: event.target.value as TransactionType })} className={`${field} w-full px-2 py-1.5`}>
                  {TRANSACTION_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium">
                Warna
                <input type="color" value={row.color_code} onChange={(event) => updateRow(row.id, { color_code: event.target.value })} className={`${field} w-12 cursor-pointer p-1`} />
              </label>
              <button type="button" aria-label={`Hapus baris ${index + 1}`} disabled={rows.length === 1} className={bulkSecondary} onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}>Hapus baris</button>
            </div>
            {row.error && <p role="alert" className="mt-2 break-words text-sm text-danger">{row.error}</p>}
          </fieldset>
        ))}
        <button type="button" className={bulkSecondary} disabled={saving} onClick={() => {
          const row = newDraft(nextId.current++);
          setRows((current) => [...current, row]);
        }}>Tambah baris</button>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={bulkSecondary} onClick={onClose} disabled={saving}>Tutup</button>
          <button type="submit" className={bulkPrimary} disabled={saving}>{saving ? "Menyimpan…" : `Simpan ${rows.length} kategori`}</button>
        </div>
      </form>
    </BulkCategoryDialog>
  );
}
