"use client";

import { useEffect, useState } from "react";
import { apiDownload } from "@/lib/api";
import { formatDateID, rupiah } from "@/lib/format";
import type { Transaction } from "@/types/transaction";

interface ReceiptPreviewModalProps {
  transaction: Transaction;
  onClose: () => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;
const iconButton = "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-mint-50 text-primary hover:bg-mint-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint";

export function extractBackendReceiptPath(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/api/v1/receipts/")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname.startsWith("/api/v1/receipts/")) {
      return parsed.pathname;
    }
  } catch {
    // non-URL strings return null
  }
  return null;
}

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-3 sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="receipt-preview-title" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-card border border-hairline-strong bg-canvas p-4 shadow-overlay sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="receipt-preview-title" className="text-xl font-bold text-ink">
              Pratinjau nota
            </h2>
            <p className="mt-1 text-sm wrap-anywhere text-muted">
              {formatDateID(transaction.date)} · {transaction.category} ·{" "}
              <span className="font-medium tabular-nums text-ink">
                {rupiah(transaction.amount)}
              </span>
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

        {transaction.notes && (
          <p className="mt-3 rounded-card bg-canvas-soft px-3 py-2 text-sm wrap-anywhere whitespace-pre-wrap text-body">
            <span className="font-bold text-ink">Catatan:</span>{" "}
            {transaction.notes}
          </p>
        )}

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
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt={`Nota ${transaction.category} ${transaction.date}`}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: "center center",
                }}
                className="max-h-[52vh] w-auto object-contain transition-transform duration-150 motion-reduce:transition-none"
              />
            </div>
          ) : null}
        </div>

      </div>
    </div>
  );
}
