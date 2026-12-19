import { fieldClass, focusRing } from "./TransactionList";

interface TransactionPaginationProps {
  total: number;
  transactionCount: number;
  page: number;
  pageCount: number;
  pageSize: number;
  pageStart: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

const number = new Intl.NumberFormat("id-ID");
const pageButton = `min-h-11 min-w-11 items-center justify-center rounded-ctrl border px-2 text-sm font-medium tabular-nums disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint ${focusRing}`;
const outline = "border-hairline-strong bg-canvas text-ink hover:bg-canvas-soft";

function pageNumbers(page: number, count: number): Array<number | "left-gap" | "right-gap"> {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, "right-gap", count];
  if (page >= count - 3) {
    return [1, "left-gap", count - 4, count - 3, count - 2, count - 1, count];
  }
  return [1, "left-gap", page - 1, page, page + 1, "right-gap", count];
}

export function TransactionPagination({
  total,
  transactionCount,
  page,
  pageCount,
  pageSize,
  pageStart,
  onPageChange,
  onPageSizeChange,
}: TransactionPaginationProps) {
  const info = (
    <p role="status" className="text-xs text-muted">
      Menampilkan {number.format(pageStart + 1)}–{number.format(Math.min(pageStart + pageSize, total))} dari {number.format(total)} {transactionCount === total ? "transaksi" : `baris (${number.format(transactionCount)} transaksi)`}
    </p>
  );

  if (pageCount === 1) return <div className="pt-3">{info}</div>;

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 pt-3">
      {info}
      <label className="flex flex-wrap items-center gap-2 text-xs text-muted">
        Baris per halaman
        <select
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
          className={fieldClass}
        >
          <option value={25}>25</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>
      </label>
      <nav aria-label="Paginasi transaksi" className="flex min-w-0 flex-wrap items-center gap-1">
        <button
          type="button"
          aria-label="Halaman pertama"
          disabled={page === 1}
          onClick={() => onPageChange(1)}
          className={`hidden @xl:inline-flex ${pageButton} ${outline}`}
        >
          «
        </button>
        <button
          type="button"
          aria-label="Halaman sebelumnya"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
          className={`inline-flex ${pageButton} ${outline}`}
        >
          ‹
        </button>
        <span className="px-1 text-xs text-muted @xl:hidden">
          Halaman {number.format(page)} dari {number.format(pageCount)}
        </span>
        <div className="hidden min-w-0 flex-wrap items-center gap-1 @xl:flex">
          {pageNumbers(page, pageCount).map((item) =>
            typeof item === "number" ? (
              <button
                key={item}
                type="button"
                aria-label={`Halaman ${number.format(item)}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => { if (item !== page) onPageChange(item); }}
                className={`inline-flex ${pageButton} ${item === page ? "border-primary bg-primary text-on-primary" : outline}`}
              >
                {number.format(item)}
              </button>
            ) : (
              <span key={item} aria-hidden="true" className="px-1 text-muted">…</span>
            )
          )}
        </div>
        <button
          type="button"
          aria-label="Halaman berikutnya"
          disabled={page === pageCount}
          onClick={() => onPageChange(page + 1)}
          className={`inline-flex ${pageButton} ${outline}`}
        >
          ›
        </button>
        <button
          type="button"
          aria-label="Halaman terakhir"
          disabled={page === pageCount}
          onClick={() => onPageChange(pageCount)}
          className={`hidden @xl:inline-flex ${pageButton} ${outline}`}
        >
          »
        </button>
      </nav>
    </div>
  );
}
