"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { rupiah } from "@/lib/format";
import type { MonthlyLinePoint } from "@/types/transaction";

interface CashflowLineChartProps {
  year: number;
  data: MonthlyLinePoint[];
}

function formatAxisCompact(value: number): string {
  const jt = (value / 1_000_000).toLocaleString("id-ID", {
    maximumFractionDigits: 1,
  });
  return `${jt.replace("-", "−")} jt`;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

function CustomLineTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-card border border-hairline-strong bg-canvas px-3 py-2 text-xs shadow-overlay">
      <p className="mb-2 font-bold text-ink">{label}</p>
      <ul className="space-y-1">
        {payload.map((entry, idx) => (
          <li key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-body">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? "var(--color-muted)" }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-ink">
              {rupiah(Number(entry.value ?? 0))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CashflowLineChart({ year, data }: CashflowLineChartProps) {
  return (
    <section className="flex min-w-0 flex-1 flex-col rounded-card border border-hairline-strong bg-canvas p-5">
      <div className="mb-4">
        <p className="text-xs font-bold tracking-wider text-muted uppercase">
          Grafik Tren
        </p>
        <h2 className="mt-1 text-xl font-bold text-ink">
          Tren Cashflow Bulanan ({year})
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          Grafik garis melengkung 4 metrik konsisten: Total Income (Net Income +
          Saldo Last Month), Net Income, Total Expenses, dan Surplus/Defisit
          (Net Income − Total Expenses).
        </p>
      </div>

      <div
        className="relative min-h-72 w-full flex-1"
        role="img"
        aria-label={`Grafik tren cashflow bulanan ${year}; data lengkap ada di tabel pivot di bawah`}
      >
        <ResponsiveContainer className="absolute inset-0" width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid vertical={false} stroke="var(--color-hairline)" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: "var(--color-muted)" }}
              axisLine={{ stroke: "var(--color-hairline-strong)" }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatAxisCompact}
              tick={{ fontSize: 12, fill: "var(--color-muted)" }}
              axisLine={false}
              tickLine={false}
              width={54}
            />
            <Tooltip content={<CustomLineTooltip />} />
            <Legend
              formatter={(label) => <span className="text-body">{label}</span>}
              wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
            />
            <Line
              type="monotone"
              dataKey="total_income"
              name="Total Income"
              stroke="var(--color-chart-income)"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="net_income"
              name="Net Income"
              stroke="var(--color-chart-net-income)"
              strokeDasharray="6 4"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="total_expenses"
              name="Total Expenses"
              stroke="var(--color-chart-expense)"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="cash_surplus_deficit"
              name="Surplus / Defisit"
              stroke="var(--color-chart-surplus)"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
