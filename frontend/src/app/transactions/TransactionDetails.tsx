import { useEffect, useRef, useState } from "react";
import { extractBackendReceiptPath } from "@/components/ReceiptPreviewModal";
import { apiDownload } from "@/lib/api";
import { computeWeekOfMonth, rupiah } from "@/lib/format";
import { TRANSACTION_TYPE_MAP, type Transaction } from "@/types/transaction";
import { dangerButton, formatTransactionDate, outlineButton } from "./TransactionList";

interface TransactionDetailsProps {
  transaction: Transaction | null;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}

function DetailReceipt({ source }: { source: string }) {
  const apiPath = extractBackendReceiptPath(source);
  const [imageUrl, setImageUrl] = useState<string | null>(apiPath ? null : source);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!apiPath) return;
    let active = true;
    let objectUrl: string | undefined;
    apiDownload(apiPath, "nota-transaksi.jpg")
      .then(({ blob }) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError("Gagal memuat gambar nota.");
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [apiPath]);

  return (
    <section className="space-y-2">
      <h3 className="font-bold text-ink">Nota</h3>
      {error ? (
        <p role="status" className="text-sm text-danger">{error}</p>
      ) : imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element -- Nota privat dimuat sebagai blob. */
        <img
          src={imageUrl}
          alt="Nota transaksi"
          className="max-h-[60vh] w-full rounded-card border border-hairline-strong bg-canvas-soft object-contain"
          onError={() => setError("Gambar nota tidak dapat ditampilkan.")}
        />
      ) : (
        <p role="status" className="text-sm text-muted">Memuat nota...</p>
      )}
    </section>
  );
}

export function TransactionDetails({ transaction, onEdit, onDelete }: TransactionDetailsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (transaction && dialog && !dialog.open) dialog.showModal();
  }, [transaction]);

  const receipt = transaction?.source_image_url?.trim();
  const type = transaction ? TRANSACTION_TYPE_MAP[transaction.type] : undefined;
  const week = transaction && (transaction.week >= 1 && transaction.week <= 5
    ? transaction.week
    : computeWeekOfMonth(transaction.date));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="transaction-detail-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md translate-x-full border-l border-hairline-strong bg-canvas p-0 text-body shadow-overlay transition-[translate,display,overlay] transition-discrete duration-200 ease-out open:translate-x-0 backdrop:bg-ink/35 starting:open:translate-x-full motion-reduce:transition-none"
    >
      {transaction && (
        <div className="flex min-h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-hairline p-5">
            <h2 id="transaction-detail-title" className="pt-2 text-xl font-bold text-ink">Detail transaksi</h2>
            <button type="button" className={outlineButton} onClick={() => dialogRef.current?.close()}>Tutup</button>
          </header>

          <div className="flex-1 space-y-5 p-5">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div className="col-span-2 min-w-0">
                <dt className="text-xs text-muted">Nominal</dt>
                <dd className="text-2xl font-bold wrap-anywhere tabular-nums text-ink">
                  {type?.cashDirection === "+" ? "+" : "−"}{rupiah(transaction.amount)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">Kategori</dt>
                <dd className="wrap-anywhere">{transaction.category}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">Tipe</dt>
                <dd>{type?.label ?? transaction.type}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Tanggal</dt>
                <dd><time dateTime={transaction.date}>{formatTransactionDate(transaction.date)}</time></dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Minggu</dt>
                <dd>Minggu ke-{week}</dd>
              </div>
              <div className="col-span-2 min-w-0">
                <dt className="text-xs text-muted">Catatan</dt>
                <dd className="wrap-anywhere whitespace-pre-wrap">{transaction.notes || "Tidak ada catatan."}</dd>
              </div>
            </dl>
            {receipt && <DetailReceipt key={receipt} source={receipt} />}
          </div>

          <footer className="flex flex-wrap gap-2 border-t border-hairline p-5">
            <button type="button" className={outlineButton} onClick={() => {
              dialogRef.current?.close();
              onEdit(transaction);
            }}>
              Ubah transaksi
            </button>
            <button type="button" className={dangerButton} onClick={() => {
              dialogRef.current?.close();
              onDelete(transaction);
            }}>
              Hapus transaksi
            </button>
          </footer>
        </div>
      )}
    </dialog>
  );
}
