"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { apiFetch } from "@/lib/api";
import type { OcrReceiptResponse } from "@/types/transaction";

const MAX_RECEIPT_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION_PX = 1600;
const JPEG_QUALITY = 0.85;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_EXT_REGEX = /\.(jpe?g|png|webp)$/i;
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const outlineButton = `inline-flex min-h-11 items-center justify-center rounded-card border border-hairline-strong bg-canvas px-4 py-2 text-sm font-bold text-primary hover:bg-canvas-soft disabled:bg-hairline disabled:text-faint ${focusRing}`;

interface PreparedImage {
  file: File;
  previewUrl: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

interface ReceiptScannerModalProps {
  onScanned: (result: OcrReceiptResponse) => void;
  onClose: () => void;
}

export function ReceiptScannerModal({
  onScanned,
  onClose,
}: ReceiptScannerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [dragActive, setDragActive] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);

  useEffect(() => {
    return () => {
      if (prepared?.previewUrl) {
        URL.revokeObjectURL(prepared.previewUrl);
      }
    };
  }, [prepared]);

  async function processFile(file: File) {
    setError(null);

    const mime = file.type.toLowerCase();
    const validType =
      (mime && ALLOWED_MIME_TYPES.has(mime)) || ALLOWED_EXT_REGEX.test(file.name);
    if (!validType || (mime && !ALLOWED_MIME_TYPES.has(mime))) {
      setError(
        "Format file tidak didukung. Hanya gambar JPG/JPEG, PNG, atau WebP yang diizinkan."
      );
      return;
    }

    try {
      setPreparing(true);
      const compressed = await compressReceiptImage(file);
      if (compressed.file.size > MAX_RECEIPT_BYTES) {
        URL.revokeObjectURL(compressed.previewUrl);
        setError(
          `Ukuran gambar setelah kompresi (${formatFileSize(compressed.file.size)}) masih melebihi batas maksimal 2 MB. Gunakan foto yang lebih jelas/dekat.`
        );
        return;
      }
      setPrepared(compressed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membaca atau mengompresi gambar struk."
      );
    } finally {
      setPreparing(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      void processFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (scanning || preparing) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  async function handleScanSubmit() {
    if (!prepared) {
      setError("Pilih atau ambil gambar struk terlebih dahulu.");
      return;
    }

    try {
      setScanning(true);
      setError(null);
      const formData = new FormData();
      formData.append("receipt", prepared.file);

      const result = await apiFetch<OcrReceiptResponse>("/api/v1/ocr/receipt", {
        method: "POST",
        body: formData,
      });
      onScanned(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memindai struk belanja. Silakan coba lagi."
      );
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-3 sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="receipt-scanner-title" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-card border border-hairline-strong bg-canvas p-4 shadow-overlay sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="receipt-scanner-title" className="text-xl font-bold text-ink">
              Pindai struk belanja
            </h2>
            <p className="mt-1 text-sm text-muted">
              Unggah foto struk (JPG/JPEG, PNG, WebP, maks 2 MB). Foto otomatis
              dikompresi sebelum diproses AI.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            disabled={scanning}
            className={`inline-flex size-11 shrink-0 items-center justify-center rounded-ctrl text-muted hover:bg-canvas-soft disabled:bg-hairline disabled:text-faint ${focusRing}`}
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

        {error && (
          <div role="alert" className="mt-4 rounded-card border border-danger p-3 text-sm text-danger">
            {error}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="mt-5">
          {!prepared ? (
            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-card border border-dashed px-4 py-6 text-center ${
                dragActive
                  ? "border-primary bg-mint-100"
                  : "border-primary bg-mint-50"
              }`}
            >
              <div className="flex size-12 items-center justify-center rounded-full bg-mint-100 text-forest">
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 9a2 2 0 012-2h2l1.5-2h7L17 7h2a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
              <p className="mt-3 text-sm font-bold text-forest">
                {preparing
                  ? "Mengompresi gambar struk..."
                  : "Seret foto struk ke sini atau pilih file"}
              </p>
              <p className="mt-1 text-xs text-forest">
                JPG, PNG, WebP · Maks. 2 MB
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={preparing || scanning}
                  onClick={() => fileInputRef.current?.click()}
                  className={outlineButton}
                >
                  Pilih Gambar
                </button>
                <button
                  type="button"
                  disabled={preparing || scanning}
                  onClick={() => cameraInputRef.current?.click()}
                  className={outlineButton}
                >
                  Ambil Foto Kamera
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-card border border-hairline-strong bg-canvas-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={prepared.previewUrl}
                  alt="Preview struk belanja"
                  className="mx-auto max-h-72 w-auto object-contain"
                />
                {scanning && (
                  <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-canvas-soft px-3 text-center text-body">
                    <span aria-hidden="true" className="h-3 w-28 rounded-sm bg-hairline" />
                    <span aria-hidden="true" className="h-3 w-20 rounded-sm bg-hairline" />
                    <p className="mt-1 text-sm font-bold">
                      Membaca struk…
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-hairline-strong bg-canvas-soft px-3 py-2 text-xs text-body">
                <div>
                  <span className="font-bold tabular-nums text-ink">
                    {prepared.width} x {prepared.height}px
                  </span>{" "}
                  · Ukuran siap kirim:{" "}
                  <span className="font-bold tabular-nums text-ink">
                    {formatFileSize(prepared.compressedSize)}
                  </span>
                  {prepared.originalSize > prepared.compressedSize && (
                    <span className="text-muted">
                      {" "}
                      (asli {formatFileSize(prepared.originalSize)})
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => fileInputRef.current?.click()}
                    className={outlineButton}
                  >
                    Ganti File
                  </button>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => cameraInputRef.current?.click()}
                    className={outlineButton}
                  >
                    Foto Ulang
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={scanning}
            className={outlineButton}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleScanSubmit}
            disabled={!prepared || preparing || scanning}
            className={`min-h-11 rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary hover:bg-primary-deep disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint ${focusRing}`}
          >
            {scanning ? "Membaca struk…" : "Pindai struk"}
          </button>
        </div>
      </div>
    </div>
  );
}

async function compressReceiptImage(file: File): Promise<PreparedImage> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(sourceUrl);
    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;

    if (!srcWidth || !srcHeight) {
      throw new Error("Dimensi gambar struk tidak valid.");
    }

    const longestSide = Math.max(srcWidth, srcHeight);
    const scale =
      longestSide > MAX_DIMENSION_PX ? MAX_DIMENSION_PX / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser tidak mendukung HTML5 Canvas untuk kompresi gambar.");
    }

    // Fill white background so PNG/WebP transparent areas remain clean in JPEG output.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("Gagal mengonversi gambar struk ke JPEG."));
          }
        },
        "image/jpeg",
        JPEG_QUALITY
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, "") || "receipt";
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
    });
    const previewUrl = URL.createObjectURL(compressedFile);

    return {
      file: compressedFile,
      previewUrl,
      originalSize: file.size,
      compressedSize: compressedFile.size,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("File gambar rusak atau tidak dapat didekode oleh browser."));
    img.src = src;
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
