"use client";

import { useEffect, useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { apiDownload, apiFetch } from "@/lib/api";
import { formatDateID, rupiah } from "@/lib/format";
import { extractBackendReceiptPath } from "@/lib/receipt";
import type { Transaction } from "@/types/transaction";

interface ReceiptPreviewModalProps {
  transaction: Transaction;
  items?: readonly Transaction[];
  loadAllItems: boolean;
  onClose: () => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;
const iconButton = "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-mint-50 text-primary hover:bg-mint-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint";

function buildSingleFilename(tx: Transaction, serverFilename?: string): string {
  const extMatch = serverFilename?.match(/\.[a-z0-9]+$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
  const safeCat = (tx.category || "nota")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${tx.date}_${safeCat || "nota"}_${Math.round(tx.amount)}${ext}`;
}

export function ReceiptPreviewModal({
  transaction,
  items,
  loadAllItems,
  onClose,
}: ReceiptPreviewModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>(
    buildSingleFilename(transaction)
  );
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [loadedItems, setLoadedItems] = useState<Transaction[] | null>(null);
  const [itemsError, setItemsError] = useState(false);

  const receiptPath = extractBackendReceiptPath(transaction.source_image_url);
  const shouldLoadItems = loadAllItems && Boolean(receiptPath);
  const receiptItems = loadedItems?.length ? loadedItems : (items ?? [transaction]);
  const receipt = receiptItems[0] ?? transaction;
  const merchant = receipt.receipt_merchant_name?.trim();
  const timestamp = receipt.receipt_timestamp?.trim() || transaction.date;
  const [receiptDate, receiptTime] = timestamp.split(/[T ]/);
  const clock = /^\d{2}:\d{2}(?::\d{2})?/.exec(receiptTime ?? "")?.[0];

  useEffect(() => {
    if (!shouldLoadItems || !receiptPath) return;
    const controller = new AbortController();
    const receiptId = receiptPath.slice(receiptPath.lastIndexOf("/") + 1);

    void apiFetch<{ transactions: Transaction[] }>(`/api/v1/transactions?receipt_id=${receiptId}`, {
      signal: controller.signal,
    }).then(({ transactions }) => {
      if (controller.signal.aborted) return;
      const rows = transactions.filter((tx) => extractBackendReceiptPath(tx.source_image_url) === receiptPath);
      setLoadedItems(rows);
      setItemsError(rows.length === 0);
    }).catch(() => {
      if (!controller.signal.aborted) setItemsError(true);
    });

    return () => controller.abort();
  }, [receiptPath, shouldLoadItems]);

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    async function loadReceipt() {
      const sourceUrl = transaction.source_image_url?.trim() ?? "";
      if (!sourceUrl) {
        setError("Transaksi ini tidak memiliki gambar nota.");
        setLoading(false);
        return;
      }

      const apiPath = extractBackendReceiptPath(sourceUrl);
      if (!apiPath) {
        setImageUrl(sourceUrl);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const { blob, filename } = await apiDownload(
          apiPath,
          buildSingleFilename(transaction)
        );
        if (!active) return;

        createdObjectUrl = URL.createObjectURL(blob);
        setImageUrl(createdObjectUrl);
        setDownloadName(buildSingleFilename(transaction, filename));
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat gambar nota tersimpan."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadReceipt();

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [transaction]);

  function handleDownloadSingle() {
    if (!imageUrl) return;
    const anchor = document.createElement("a");
    anchor.href = imageUrl;
    anchor.download = downloadName;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  function handleOpenInNewTab() {
    if (!imageUrl) return;
    window.open(imageUrl, "_blank", "noopener,noreferrer");
  }

  function handleZoomIn() {
    setZoom((prev) => Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2))));
  }

  function handleZoomOut() {
    setZoom((prev) => Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2))));
  }

  function handleRotateRight() {
    setRotation((prev) => (prev + 90) % 360);
  }

  function handleResetTransform() {
    setZoom(1);
    setRotation(0);
  }

  const canActOnImage = !loading && !error && Boolean(imageUrl);
  const toolbar = [
    { label: "Perbesar", onClick: handleZoomIn, disabled: zoom >= MAX_ZOOM, path: "M12 5v14M5 12h14" },
    { label: "Perkecil", onClick: handleZoomOut, disabled: zoom <= MIN_ZOOM, path: "M5 12h14" },
    { label: "Atur ulang", onClick: handleResetTransform, disabled: zoom === 1 && rotation === 0, path: "M3 12a9 9 0 1 1 2.6 6.4M3 12V5m0 7h7" },
    { label: "Putar 90°", onClick: handleRotateRight, path: "M21 12a9 9 0 1 0-9 9m9-9V5m0 7h-7" },
    { label: "Buka di tab baru", onClick: handleOpenInNewTab, path: "M13 5h6v6m0-6-8 8m6 0v6H5V7h6" },
    { label: "Unduh nota", onClick: handleDownloadSingle, path: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" },
  ];

  return (
    <AppDialog labelledBy="receipt-preview-title" onClose={onClose} className="max-w-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="receipt-preview-title" className="text-xl font-bold text-ink">
              Pratinjau nota{merchant && ` — ${merchant}`}
            </h2>
            <p className="mt-1 text-sm wrap-anywhere text-muted">
              <time dateTime={timestamp}>
                {formatDateID(receiptDate)}{clock && ` · ${clock}`}
              </time>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau nota"
            className={iconButton}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <section aria-labelledby="receipt-notes-title" className="mt-3 rounded-card bg-canvas-soft px-3 py-2">
          <h3 id="receipt-notes-title" className="text-sm font-bold text-ink">Catatan</h3>
          <ul tabIndex={0} aria-labelledby="receipt-notes-title" className="mt-1 max-h-60 divide-y divide-hairline overflow-y-auto text-sm text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            {receiptItems.map((item) => (
              <li key={item.id} className="py-1.5 wrap-anywhere">
                <span className="whitespace-pre-wrap">{item.notes?.trim() || "Tanpa catatan item"}</span>
                {" — "}{item.category}{" — "}
                <span className="font-medium tabular-nums text-ink">{rupiah(item.amount)}</span>
              </li>
            ))}
          </ul>
          {shouldLoadItems && loadedItems === null && !itemsError && (
            <p role="status" className="mt-1 text-xs text-muted">Memuat semua item nota…</p>
          )}
          {itemsError && (
            <p role="status" className="mt-1 text-xs text-muted">Daftar lengkap belum tersedia. Menampilkan item yang sudah dimuat.</p>
          )}
        </section>

        <div role="group" aria-label="Aksi pratinjau nota" className="mt-4 flex flex-wrap items-center gap-2">
          {toolbar.map(({ label, onClick, disabled, path }) => (
            <button key={label} type="button" aria-label={label} title={label} onClick={onClick} disabled={!canActOnImage || disabled} className={iconButton}>
              <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={path} />
              </svg>
            </button>
          ))}
          <span className="px-1 text-xs font-medium tabular-nums text-muted">{Math.round(zoom * 100)}%</span>
        </div>

        <div className="mt-3 overflow-auto rounded-card border border-hairline-strong bg-canvas-soft p-3">
          {loading ? (
            <div role="status" className="flex h-64 flex-col items-center justify-center gap-2 text-muted">
              <span aria-hidden="true" className="h-3 w-24 rounded-sm bg-hairline" />
              <span className="text-xs">Memuat gambar nota...</span>
            </div>
          ) : error ? (
            <div role="alert" className="p-6 text-center text-sm text-danger">{error}</div>
          ) : imageUrl ? (
            <div className="flex min-h-[260px] items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- Nota privat dimuat sebagai blob dari API, bukan berkas statis. */}
              <img
                src={imageUrl}
                alt={`Foto nota ${merchant || "belanja"} tanggal ${formatDateID(receiptDate)}`}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: "center center",
                }}
                className="max-h-[52vh] w-auto object-contain transition-transform duration-150 motion-reduce:transition-none"
              />
            </div>
          ) : null}
        </div>

    </AppDialog>
  );
}
