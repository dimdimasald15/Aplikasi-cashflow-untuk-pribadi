"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { formatIDR } from "@/lib/format";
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
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="flex items-center gap-2 font-semibold text-slate-900">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.color_code }}
        />
        <span>{item.category}</span>
      </div>
      <p className="mt-1 text-slate-700">
        {formatIDR(item.amount)} ({item.percentage.toFixed(1)}%)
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
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Persentase Pengeluaran ({donut.month})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Proporsi kategori pada kelompok EXPENSE.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter bulan donut pengeluaran"
            value={selectedMonthNumber}
            onChange={(e) => onChangeMonthNumber(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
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
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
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
        <div className="flex h-64 items-center justify-center text-sm text-slate-400">
          Belum ada pengeluaran pada bulan {donut.month}.
        </div>
      ) : (
        <div className="mt-4 grid items-center gap-4 sm:grid-cols-2">
          <div className="relative h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donut.items}
                  dataKey="amount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={2}
                >
                  {donut.items.map((slice) => (
                    <Cell key={slice.category} fill={slice.color_code} />
                  ))}
                </Pie>
                <Tooltip content={<CustomDonutTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Total Expense
              </span>
              <span className="mt-0.5 text-xs font-bold text-slate-900">
                {formatIDR(donut.total_expense)}
              </span>
            </div>
          </div>

          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
            {donut.items.map((slice) => (
              <li
                key={slice.category}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color_code }}
                  />
                  <span className="truncate font-medium text-slate-800">
                    {slice.category}
                  </span>
                </span>
                <span className="shrink-0 text-right font-semibold text-slate-900">
                  {slice.percentage.toFixed(1)}%{" "}
                  <span className="font-normal text-slate-500">
                    ({formatIDR(slice.amount)})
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
