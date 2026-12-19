import { useId, useState } from "react";
import { computeWeekOfMonth, rupiah } from "@/lib/format";
import { TRANSACTION_TYPE_MAP, type Transaction, type TransactionType } from "@/types/transaction";
import type { TransactionGroup } from "./transactionGroups";

export const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const button = `inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;
export const primaryButton = `${button} rounded-ctrl bg-primary text-on-primary hover:bg-primary-deep`;
export const outlineButton = `${button} rounded-card border border-hairline-strong bg-canvas text-primary hover:bg-canvas-soft`;
export const dangerButton = `${button} rounded-card border border-danger bg-canvas text-danger hover:bg-canvas-soft`;
export const fieldClass = `min-h-11 rounded-ctrl border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink ${focusRing}`;

export const typeDot: Record<TransactionType, string> = {
  INCOME: "bg-tx-income",
  EXPENSE: "bg-tx-expense",
  INVESTMENT: "bg-tx-investment",
  DEBT_IN: "bg-tx-debt-in",
  DEBT_OUT: "bg-tx-debt-out",
};
const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatTransactionDate(date: string) {
  const [year, month, day] = date.split("-");
  const monthName = monthNames[Number(month) - 1];
  return year && monthName && day ? `${day} ${monthName} ${year}` : date;
}

const columns = "@4xl:grid-cols-[44px_104px_minmax(0,1fr)_112px_minmax(0,1.3fr)_120px_128px]";
const iconButton = `inline-flex size-11 shrink-0 items-center justify-center rounded-card border hover:bg-canvas-soft @4xl:size-10 ${focusRing}`;
const iconPaths = {
  detail: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h3",
  edit: "M13.5 6.5l4 4M4 20l4-.8L20 7l-4-4L4.8 15 4 20Z",
  delete: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7",
};

function ActionIcon({ name }: { name: keyof typeof iconPaths }) {
  return (
    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={iconPaths[name]} />
    </svg>
  );
}

interface TransactionActions {
  categoryColors: ReadonlyMap<string, string>;
  onDetails: (tx: Transaction, trigger: HTMLButtonElement | null) => void;
  onPreview: (tx: Transaction) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

interface TransactionListProps extends TransactionActions {
  groups: TransactionGroup[];
  selected: ReadonlySet<string>;
  allSelected: boolean;
  partiallySelected: boolean;
  onSelectAll: () => void;
  onSelect: (key: string) => void;
}

export function TransactionList({
  groups, selected, allSelected, partiallySelected,
  onSelectAll, onSelect, ...actions
}: TransactionListProps) {
  return (
    <div className="min-w-0 @4xl:rounded-card @4xl:border @4xl:border-hairline-strong @4xl:bg-canvas">
      <div className={`grid items-center gap-x-2 rounded-card border border-hairline-strong bg-canvas px-2 text-xs font-bold text-muted @4xl:rounded-b-none @4xl:border-0 @4xl:bg-canvas-soft ${columns}`}>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 @4xl:justify-center">
          <input
            type="checkbox"
            aria-label="Pilih semua di halaman ini"
            ref={(input) => { if (input) input.indeterminate = partiallySelected; }}
            checked={allSelected}
            onChange={onSelectAll}
            className={`size-4 accent-primary ${focusRing}`}
          />
          <span className="@4xl:sr-only">Pilih semua di halaman ini ({groups.length})</span>
        </label>
        <span className="hidden @4xl:block">Tanggal</span>
        <span className="hidden @4xl:block">Kategori</span>
        <span className="hidden @4xl:block">Tipe</span>
        <span className="hidden @4xl:block">Catatan</span>
        <span className="hidden text-right @4xl:block">Nominal</span>
        <span className="hidden text-right @4xl:block">Aksi</span>
      </div>

      <ul aria-label="Daftar transaksi" className="mt-2 space-y-2 @4xl:mt-0 @4xl:space-y-0">
        {groups.map((group) =>
          group.transactions.length > 1 ? (
            <ReceiptGroup
              key={group.key}
              transactions={group.transactions}
              checked={selected.has(group.key)}
              onSelect={() => onSelect(group.key)}
              {...actions}
            />
          ) : (
            <TransactionRow
              key={group.key}
              tx={group.transactions[0]}
              checked={selected.has(group.key)}
              onSelect={() => onSelect(group.key)}
              {...actions}
            />
          )
        )}
      </ul>
    </div>
  );
}

function ReceiptGroup({
  transactions, checked, onSelect, ...actions
}: TransactionActions & {
  transactions: TransactionGroup["transactions"];
  checked: boolean;
  onSelect: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const itemsId = useId();
  const first = transactions[0];
  const merchant = first.receipt_merchant_name?.trim();
  const date = formatTransactionDate(first.date);
  const count = `${transactions.length} transaksi`;
  const total = transactions.reduce((sum, tx) =>
    sum + (TRANSACTION_TYPE_MAP[tx.type]?.cashDirection === "+" ? tx.amount : -tx.amount), 0);

  return (
    <li className="min-w-0 rounded-card border border-hairline-strong @4xl:rounded-none @4xl:border-0 @4xl:border-t @4xl:border-hairline">
      <div className={`grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-2 rounded-card px-2 py-2 @4xl:rounded-none ${columns} ${
        checked ? "bg-mint-50" : "bg-canvas-soft"
      }`}>
        <label className="flex size-11 cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            aria-label={`Pilih nota ${date}, ${count}`}
            checked={checked}
            onChange={onSelect}
            className={`size-4 accent-primary ${focusRing}`}
          />
        </label>
        <time dateTime={first.date} className="col-start-2 row-start-2 text-xs text-muted @4xl:row-start-1">{date}</time>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={itemsId}
          onClick={() => setExpanded(!expanded)}
          className={`col-start-2 row-start-1 flex min-h-11 min-w-0 items-center gap-2 rounded-ctrl text-left text-sm font-bold text-ink hover:text-primary @4xl:col-span-3 @4xl:col-start-3 @4xl:justify-self-start ${focusRing}`}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={`size-4 shrink-0 ${expanded ? "rotate-90" : ""}`}>
            <path d="m6 4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="min-w-0 wrap-anywhere">
            Nota{merchant && ` — ${merchant}`}<span className="font-medium text-muted">{` · ${count}`}</span>
          </span>
        </button>
        <span className={`col-start-3 row-start-2 text-right text-sm font-bold wrap-anywhere tabular-nums @4xl:col-start-6 @4xl:row-start-1 ${total > 0 ? "text-primary" : "text-ink"}`}>
          {total > 0 ? `+${rupiah(total)}` : rupiah(total)}
        </span>
        <button
          type="button"
          aria-label={`Lihat nota ${date}, ${count}`}
          title="Lihat nota"
          onClick={() => actions.onPreview(first)}
          className={`${iconButton} col-start-3 row-start-1 justify-self-end border-hairline-strong bg-canvas text-primary @4xl:col-start-7`}
        >
          <ActionIcon name="receipt" />
        </button>
      </div>
      <ul id={itemsId} hidden={!expanded} aria-label={`Rincian nota ${date}`} className="space-y-1 bg-canvas p-1 @4xl:space-y-0 @4xl:p-0">
        {expanded && transactions.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} checked={checked} {...actions} />
        ))}
      </ul>
    </li>
  );
}

function TransactionRow({
  tx, checked, onSelect, categoryColors, onDetails, onPreview, onEdit, onDelete,
}: TransactionActions & { tx: Transaction; checked: boolean; onSelect?: () => void }) {
  const meta = TRANSACTION_TYPE_MAP[tx.type];
  const categoryName = tx.category.toLowerCase();
  const color = categoryColors.get(`${tx.type}:${categoryName}`)?.trim() ||
    categoryColors.get(categoryName)?.trim() || "var(--color-muted)";
  const week = tx.week >= 1 && tx.week <= 5 ? tx.week : computeWeekOfMonth(tx.date);
  const incoming = meta?.cashDirection === "+";

  return (
    <li
      onClick={(event) => {
        if (!(event.target instanceof Element) ||
          event.target.closest("button, a, input, label, [data-no-row-click]") ||
          window.getSelection()?.toString()) return;
        onDetails(tx, event.currentTarget.querySelector<HTMLButtonElement>("[data-detail-trigger]"));
      }}
      className={`grid min-w-0 cursor-pointer grid-cols-[44px_minmax(0,1fr)_fit-content(45%)] items-center gap-2 rounded-card border px-2 py-2 @4xl:rounded-none @4xl:border-0 @4xl:border-t ${columns} ${
        checked ? "border-primary bg-canvas hover:bg-canvas-soft @4xl:border-hairline @4xl:bg-mint-50 @4xl:hover:bg-canvas-soft" : "border-hairline-strong bg-canvas hover:bg-canvas-soft @4xl:border-hairline"
      }`}
    >
      {onSelect && (
        <label className="col-start-1 row-span-2 row-start-1 flex size-11 cursor-pointer items-center justify-center self-start @4xl:row-span-1 @4xl:self-center">
          <input
            type="checkbox"
            aria-label={`Pilih transaksi ${tx.category} ${formatTransactionDate(tx.date)}`}
            checked={checked}
            onChange={onSelect}
            className={`size-4 accent-primary ${focusRing}`}
          />
        </label>
      )}
      <div className="col-start-2 row-start-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-body @4xl:contents">
        <div className="flex max-w-full min-w-0 items-center gap-2 @4xl:col-start-3 @4xl:row-start-1">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          <span className="truncate" title={tx.category}>{tx.category}</span>
          {onSelect && tx.source_image_url?.trim() && (
            <button type="button" aria-label="Lihat nota" title="Lihat nota" onClick={() => onPreview(tx)} className={`${iconButton} border-transparent text-primary`}>
              <ActionIcon name="receipt" />
            </button>
          )}
        </div>
        <span className="inline-flex max-w-full items-center gap-1.5 rounded-chip bg-mint-50 px-2 py-0.5 text-xs text-forest @4xl:col-start-4 @4xl:row-start-1 @4xl:justify-self-start">
          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${typeDot[tx.type]}`} />
          <span>{meta?.label ?? tx.type}</span>
        </span>
      </div>
      <span className={`col-start-3 row-start-1 min-w-0 text-right text-sm font-medium [overflow-wrap:anywhere] tabular-nums @4xl:col-start-6 ${incoming ? "text-primary" : "text-ink"}`}>
        {incoming ? "+" : "−"}{rupiah(tx.amount)}
      </span>
      <div className="col-span-2 col-start-2 row-start-2 flex min-w-0 items-start gap-2 @4xl:contents">
        <div className="shrink-0 text-xs text-muted @4xl:col-start-2 @4xl:row-start-1">
          <time dateTime={tx.date} className="whitespace-nowrap">{formatTransactionDate(tx.date)}</time>
          <span className="block whitespace-nowrap">Minggu ke-{week}</span>
        </div>
        <p className="min-w-0 truncate text-sm text-body @4xl:col-start-5 @4xl:row-start-1" title={tx.notes || undefined}>
          {tx.notes || "—"}
        </p>
      </div>
      <div data-no-row-click className="col-span-2 col-start-2 row-start-3 flex min-w-0 cursor-default flex-wrap justify-end gap-1 @4xl:col-span-1 @4xl:col-start-7 @4xl:row-start-1">
        <button data-detail-trigger type="button" aria-haspopup="dialog" aria-label="Lihat detail transaksi" title="Lihat detail transaksi" onClick={(event) => onDetails(tx, event.currentTarget)} className={`${iconButton} border-hairline-strong text-primary`}>
          <ActionIcon name="detail" />
        </button>
        <button type="button" aria-label="Ubah transaksi" title="Ubah transaksi" onClick={() => onEdit(tx)} className={`${iconButton} border-hairline-strong text-primary`}>
          <ActionIcon name="edit" />
        </button>
        <button type="button" aria-label="Hapus transaksi" title="Hapus transaksi" onClick={() => onDelete(tx)} className={`${iconButton} border-danger text-danger`}>
          <ActionIcon name="delete" />
        </button>
      </div>
    </li>
  );
}
