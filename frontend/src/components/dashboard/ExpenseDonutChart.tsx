"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { persen, rupiah } from "@/lib/format";
import type { ExpenseDonut, ExpenseSlice } from "@/types/transaction";

interface ExpenseDonutChartProps {
  donut: ExpenseDonut;
  selectedYear: number;
  selectedMonthNumber: number; // 1..12
  availableYears: number[];
  onChangeYear: (year: number) => void;
  onChangeMonthNumber: (monthNum: number) => void;
}

const MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

/** Palet kategori DESIGN (10 warna) sebagai token existing — hanya fallback
 *  bila color_code kategori kosong. */
const CATEGORY_PALETTE = [
  "var(--color-primary)",
  "var(--color-forest)",
  "var(--color-info)",
  "var(--color-link)",
  "var(--color-logo-lime)",
  "var(--color-lime-ribbon)",
  "var(--color-muted)",
  "var(--color-body)",
  "var(--color-mint-200)",
  "var(--color-lime-hero)",
];

function sliceColor(slice: ExpenseSlice, index: number): string {
  return slice.color_code?.trim()
    ? slice.color_code
    : CATEGORY_PALETTE[index % CATEGORY_PALETTE.length];
}

interface DonutTooltipEntry {
  payload?: ExpenseSlice;
}

function CustomDonutTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: DonutTooltipEntry[];
}) {
  if (!active || !payload || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-card border border-hairline-strong bg-canvas px-3 py-2 text-xs shadow-overlay">
      <div className="flex items-center gap-2 font-semibold text-ink">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{
            backgroundColor: item.color_code?.trim()
              ? item.color_code
              : "var(--color-muted)",
          }}
        />
        <span>{item.category}</span>
      </div>
      <p className="mt-1 tabular-nums text-body">
        {rupiah(item.amount)} ({persen(item.percentage / 100)})
      </p>
    </div>
  );
}

export function ExpenseDonutChart({
  donut,
  selectedYear,
  selectedMonthNumber,
  availableYears,
  onChangeYear,
  onChangeMonthNumber,
}: ExpenseDonutChartProps) {
  const [dataYear, dataMonth] = donut.month.split("-");
  const monthName = MONTH_OPTIONS.find((m) => m.value === Number(dataMonth))?.label;
  const periodLabel = monthName ? `${monthName} ${dataYear}` : donut.month;

  return (
    <section className="min-w-0 rounded-card border border-hairline-strong bg-canvas p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-full flex-1 basis-56">
          <p className="text-xs font-bold tracking-wider text-muted uppercase">
            Donut Pengeluaran
          </p>
          <h2 className="mt-1 text-xl font-bold text-ink">
            Pengeluaran <span className="inline-block">({periodLabel})</span>
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Proporsi kategori pada kelompok EXPENSE.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter bulan donut pengeluaran"
            value={selectedMonthNumber}
            onChange={(e) => onChangeMonthNumber(Number(e.target.value))}
            className="min-h-11 rounded-ctrl border border-hairline-strong bg-canvas px-3 text-sm font-bold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter tahun donut pengeluaran"
            value={selectedYear}
            onChange={(e) => onChangeYear(Number(e.target.value))}
            className="min-h-11 rounded-ctrl border border-hairline-strong bg-canvas px-3 text-sm font-bold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {donut.items.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm text-muted">
            Belum ada pengeluaran pada {periodLabel}.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid items-center gap-4">
          <div
            className="relative h-56 w-full"
            role="img"
            aria-label={`Donut persentase pengeluaran ${periodLabel}; rincian kategori ada di legenda di bawah donut`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donut.items}
                  dataKey="amount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={74}
                  outerRadius={86}
                  paddingAngle={2}
                  stroke="var(--color-canvas)"
                  strokeWidth={2}
                >
                  {donut.items.map((slice, index) => (
                    <Cell key={slice.category} fill={sliceColor(slice, index)} />
                  ))}
                </Pie>
                <Tooltip content={<CustomDonutTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-medium text-muted">
                Total pengeluaran
              </span>
              <span className="mt-0.5 max-w-32 px-1 text-sm leading-tight font-bold wrap-anywhere tabular-nums text-ink">
                {rupiah(donut.total_expense)}
              </span>
            </div>
          </div>

          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1 text-sm">
            {donut.items.map((slice, index) => (
              <li
                key={slice.category}
                 className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-card bg-canvas-soft px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: sliceColor(slice, index) }}
                  />
                   <span className="font-medium wrap-anywhere text-body">
                    {slice.category}
                  </span>
                </span>
                 <span className="min-w-0 text-right font-bold wrap-anywhere tabular-nums text-ink">
                  {persen(slice.percentage / 100)}{" "}
                  <span className="font-normal text-muted">
                    ({rupiah(slice.amount)})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
