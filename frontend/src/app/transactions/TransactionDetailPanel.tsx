import { useCallback, useEffect, useRef, useState } from "react";
import { extractBackendReceiptPath } from "@/lib/receipt";
import { apiDownload } from "@/lib/api";
import { computeWeekOfMonth, formatDateID, rupiah } from "@/lib/format";
import { TRANSACTION_TYPE_MAP, type Transaction } from "@/types/transaction";
import { dangerButton, focusRing, formatTransactionDate, outlineButton, primaryButton, typeDot } from "./TransactionList";

interface TransactionDetailPanelProps {
  snapshot: { transaction: Transaction; visit: number } | null;
  open: boolean;
  covered: boolean;
  categoryColors: ReadonlyMap<string, string>;
  onClose: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onPreview: (transaction: Transaction) => void;
}

function ReceiptImage({ source, open, onRetry, onPreview, alt }: {
  source: string;
  open: boolean;
  onRetry: () => void;
  onPreview: () => void;
  alt: string;
}) {
  const apiPath = extractBackendReceiptPath(source);
  const [image, setImage] = useState(() => apiPath ? null : { url: source, filename: "nota-transaksi.jpg" });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || !apiPath) return;

    const controller = new AbortController();
    let objectUrl: string | undefined;

    apiDownload(apiPath, "nota-transaksi.jpg", { signal: controller.signal })
      .then(({ blob, filename }) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setImage({ url: objectUrl, filename });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [apiPath, open]);

  if (failed) return (
    <div className="space-y-2">
      <p role="status" className="text-sm text-body">Nota tidak bisa dimuat.</p>
      <button type="button" className={outlineButton} onClick={onRetry}>Coba lagi</button>
    </div>
  );

  if (!image) return (
    <div role="status" className="h-32 rounded-card bg-hairline">
      <span className="sr-only">Memuat nota...</span>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- Nota privat ditampilkan dari object URL. */}
      <img src={image.url} alt={alt} onError={() => setFailed(true)} className="max-h-80 w-full rounded-card border border-hairline-strong bg-canvas-soft object-contain" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={outlineButton} onClick={onPreview}>Perbesar</button>
        <a className={outlineButton} href={image.url} download={image.filename} target="_blank" rel="noopener noreferrer">Unduh nota</a>
      </div>
    </div>
  );
}

function DetailReceipt({ source, open, onPreview, merchant, date }: {
  source: string;
  open: boolean;
  onPreview: () => void;
  merchant?: string;
  date: string;
}) {
  const alt = `Foto nota ${merchant?.trim() || "belanja"} tanggal ${formatDateID(date)}`;
  const [attempt, setAttempt] = useState(0);

  return (
    <section aria-label="Nota transaksi" className="space-y-2">
      <h3 className="font-bold text-ink">Nota</h3>
      <ReceiptImage key={attempt} source={source} open={open} alt={alt} onRetry={() => setAttempt((index) => index + 1)} onPreview={onPreview} />
    </section>
  );
}

export function TransactionDetailPanel({
  snapshot, open, covered, categoryColors, onClose, onEdit, onDelete, onPreview,
}: TransactionDetailPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const active = open && !covered;
  const focusClose = useCallback((button: HTMLButtonElement | null) => {
    if (active) button?.focus();
  }, [active]);

  useEffect(() => {
    if (!active) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "Tab") {
        const panel = panelRef.current;
        if (!panel) return;
        const focusable = panel.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]");
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;

        const focused = document.activeElement;
        if (!panel.contains(focused) || focused === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [active, onClose]);

  const tx = snapshot?.transaction;
  const type = tx && TRANSACTION_TYPE_MAP[tx.type];
  const receipt = tx?.source_image_url?.trim();
  const category = tx?.category.toLowerCase();
  const color = tx && (
    categoryColors.get(`${tx.type}:${category}`)?.trim() ||
    categoryColors.get(category ?? "")?.trim()
  ) || "var(--color-muted)";
  const week = tx && (tx.week >= 1 && tx.week <= 5 ? tx.week : computeWeekOfMonth(tx.date));
  const chip = tx && (
    <span className="inline-flex items-center gap-2 rounded-chip bg-mint-50 px-2.5 py-1 text-xs font-medium text-forest">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${typeDot[tx.type]}`} />
      {type?.label ?? tx.type}
    </span>
  );

  return (
    <div className={`pointer-events-none fixed inset-0 z-[52] overflow-hidden contain-paint ${open ? "[html:has(&)]:overflow-hidden" : ""}`}>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 bg-ink/30 transition-opacity duration-200 motion-reduce:transition-none ${active ? "pointer-events-auto opacity-100" : open ? "opacity-100" : "opacity-0"}`}
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal={active ? true : undefined}
        aria-labelledby="transaction-detail-title"
        inert={!active}
        className={`fixed inset-y-0 right-0 w-full overflow-y-auto overscroll-contain border-l border-hairline-strong bg-canvas text-ink shadow-overlay transition-[transform,translate,visibility] duration-200 ease-out motion-reduce:transition-none sm:max-w-md ${
          open ? "visible translate-x-0 pointer-events-auto" : "invisible translate-x-full"
        }`}
      >
        <div className="flex min-h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-hairline p-5">
            <div>
              <p className="text-xs font-bold tracking-wider text-muted uppercase">Detail transaksi</p>
              <h2 id="transaction-detail-title" className="mt-1 text-xl font-bold">Rincian transaksi</h2>
            </div>
            <button ref={focusClose} type="button" aria-label="Tutup detail" onClick={onClose}
              className={`inline-flex size-11 shrink-0 items-center justify-center rounded-ctrl border border-hairline-strong hover:bg-canvas-soft ${focusRing}`}>
              <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </header>

          {snapshot && tx && (
            <>
              <div className="flex-1 space-y-5 p-5">
                <div className="space-y-1">
                  {chip}
                  <p className="text-2xl font-bold wrap-anywhere tabular-nums">
                    {type?.cashDirection === "+" ? "+" : "−"}{rupiah(tx.amount)}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-4 text-base">
                  <div>
                    <dt className="text-xs text-muted">Tanggal</dt>
                    <dd><time dateTime={tx.date}>{formatTransactionDate(tx.date)}</time></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Minggu</dt>
                    <dd>Minggu ke-{week}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Kategori</dt>
                    <dd className="flex items-center gap-2 wrap-anywhere">
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                      {tx.category}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Tipe</dt>
                    <dd className="mt-0.5">{chip}</dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-xs text-muted">Catatan</dt>
                    <dd className="wrap-anywhere whitespace-pre-wrap">{tx.notes || "Tidak ada catatan."}</dd>
                  </div>
                </dl>
                {receipt && <DetailReceipt key={snapshot.visit} source={receipt} open={open} merchant={tx.receipt_merchant_name} date={tx.date} onPreview={() => onPreview(tx)} />}
              </div>

              <footer className="sticky bottom-0 flex flex-col gap-2 border-t border-hairline bg-canvas p-5 sm:flex-row sm:*:flex-1">
                <button type="button" className={primaryButton} onClick={() => onEdit(tx)}>Ubah transaksi</button>
                <button type="button" className={dangerButton} onClick={() => onDelete(tx)}>Hapus transaksi</button>
              </footer>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
