"use client";

import { useState } from "react";
import { formatIDR } from "@/lib/format";
import {
  TRANSACTION_TYPE_MAP,
  type PivotTable,
  type TransactionType,
} from "@/types/transaction";

interface CashflowPivotTableProps {
  pivot: PivotTable;
}

export function CashflowPivotTable({ pivot }: CashflowPivotTableProps) {
  const [expanded, setExpanded] = useState<Record<TransactionType, boolean>>({
    INCOME: true,
    EXPENSE: true,
    INVESTMENT: true,
    DEBT_IN: false,
    DEBT_OUT: false,
  });

  function toggleGroup(type: TransactionType) {
    setExpanded((prev) => ({ ...prev, [type]: !prev[type] }));
  }

  function setAllExpanded(open: boolean) {
    setExpanded({
      INCOME: open,
      EXPENSE: open,
      INVESTMENT: open,
      DEBT_IN: open,
      DEBT_OUT: open,
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Cashflow Pivot Table ({pivot.year})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ringkasan Jan–Des & Total per 5 Tipe Klasifikasi lengkap dengan
            Saldo Last Month carry-over, sub-total kelompok, dan ringkasan
            akuntansi bulanan.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setAllExpanded(true)}
            className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
          >
            Buka Semua
          </button>
          <button
            type="button"
            onClick={() => setAllExpanded(false)}
            className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
          >
            Tutup Semua
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-[1100px] w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left font-semibold uppercase tracking-wider text-slate-500">
              <th className="sticky left-0 z-10 min-w-[170px] border-r border-slate-200 bg-slate-50 px-3 py-2.5 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)] sm:min-w-[230px]">
                Klasifikasi / Kategori
              </th>
              {pivot.months.map((m) => (
                <th
                  key={m}
                  className="whitespace-nowrap px-2.5 py-2.5 text-right"
                >
                  {m}
                </th>
              ))}
              <th className="whitespace-nowrap border-l border-slate-200 bg-slate-100/80 px-3 py-2.5 text-right text-slate-700">
                Total
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {pivot.groups.map((grp) => {
              const isOpen = expanded[grp.type] ?? true;
              const meta = TRANSACTION_TYPE_MAP[grp.type];
              return (
                <FragmentGroup
                  key={grp.type}
                  pivot={pivot}
                  group={grp}
                  badgeClass={
                    meta?.badgeClass ??
                    "bg-slate-100 text-slate-700 border-slate-200"
                  }
                  isOpen={isOpen}
                  onToggle={() => toggleGroup(grp.type)}
                />
              );
            })}
          </tbody>

          <tfoot>
            <SummaryRow
              label="Surplus / Defisit"
              subtitle="Net Income − Total Expenses"
              values={pivot.surplus_deficit_monthly}
              yearValue={pivot.surplus_deficit_year}
              highlightNegative
              borderTop="border-t-2 border-slate-300"
            />
            <tr className="border-t border-slate-200 bg-slate-50/70 font-medium text-slate-700">
              <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-3 py-2.5 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]">
                <div>Percentage Expense/Income</div>
                <div className="text-[10px] font-normal text-slate-500">
                  (Total Expenses / Net Income) × 100%
                </div>
              </td>
              {pivot.expense_income_pct_monthly.map((pct, idx) => (
                <td
                  key={idx}
                  className={`whitespace-nowrap px-2.5 py-2.5 text-right ${
                    pct !== null && pct > 100
                      ? "font-semibold text-rose-600"
                      : "text-slate-700"
                  }`}
                >
                  {pct === null ? "-" : `${pct.toFixed(1)}%`}
                </td>
              ))}
              <td
                className={`whitespace-nowrap border-l border-slate-200 bg-slate-100/80 px-3 py-2.5 text-right font-semibold ${
                  pivot.expense_income_pct_year !== null &&
                  pivot.expense_income_pct_year > 100
                    ? "text-rose-600"
                    : "text-slate-900"
                }`}
              >
                {pivot.expense_income_pct_year === null
                  ? "-"
                  : `${pivot.expense_income_pct_year.toFixed(1)}%`}
              </td>
            </tr>
            <SummaryRow
              label="Arus Kas Bersih (Net Cash)"
              subtitle="(Net Income + Debt In) − (Expenses + Invest + Debt Out)"
              values={pivot.grand_monthly_cashflow}
              yearValue={pivot.grand_year_cashflow}
              highlightNegative
              borderTop="border-t border-slate-200"
            />
            <SummaryRow
              label="Saldo"
              subtitle="Saldo Last Month + Arus Kas Bersih"
              values={pivot.saldo_monthly}
              yearValue={pivot.saldo_year}
              highlightNegative
              strong
              borderTop="border-t border-slate-300"
            />
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function SummaryRow({
  label,
  subtitle,
  values,
  yearValue,
  highlightNegative = false,
  strong = false,
  borderTop = "border-t border-slate-200",
}: {
  label: string;
  subtitle: string;
  values: number[];
  yearValue: number;
  highlightNegative?: boolean;
  strong?: boolean;
  borderTop?: string;
}) {
  const rowBg = strong ? "bg-blue-50/70" : "bg-slate-50";
  const stickyBg = strong ? "bg-blue-50" : "bg-slate-50";

  return (
    <tr
      className={`${borderTop} ${rowBg} ${
        strong ? "font-bold text-slate-900" : "font-semibold text-slate-800"
      }`}
    >
      <td
        className={`sticky left-0 z-10 border-r border-slate-200 ${stickyBg} px-3 py-2.5 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]`}
      >
        <div>{label}</div>
        <div className="text-[10px] font-normal text-slate-500">
          {subtitle}
        </div>
      </td>
      {values.map((val, idx) => (
        <td
          key={idx}
          className={`whitespace-nowrap px-2.5 py-2.5 text-right ${
            highlightNegative && val < 0 ? "text-rose-600" : ""
          }`}
        >
          {val === 0 ? "-" : formatIDR(val)}
        </td>
      ))}
      <td
        className={`whitespace-nowrap border-l border-slate-200 bg-slate-100/80 px-3 py-2.5 text-right ${
          highlightNegative && yearValue < 0
            ? "text-rose-600"
            : strong
              ? "text-blue-700"
              : "text-slate-900"
        }`}
      >
        {formatIDR(yearValue)}
      </td>
    </tr>
  );
}

function FragmentGroup({
  pivot,
  group,
  badgeClass,
  isOpen,
  onToggle,
}: {
  pivot: PivotTable;
  group: PivotTable["groups"][number];
  badgeClass: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const isIncome = group.type === "INCOME";

  return (
    <>
      <tr
        onClick={onToggle}
        className="cursor-pointer bg-slate-50/70 font-semibold text-slate-900 transition-colors hover:bg-slate-100/80"
      >
        <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-3 py-2.5 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 text-slate-500">
              {isOpen ? "▾" : "▸"}
            </span>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
            >
              {group.label}
            </span>
            <span className="text-[11px] font-normal text-slate-500">
              ({group.categories.length})
            </span>
          </div>
        </td>
        {group.monthly_totals.map((val, idx) => (
          <td key={idx} className="whitespace-nowrap px-2.5 py-2.5 text-right">
            {val === 0 ? (
              <span className="font-normal text-slate-300">-</span>
            ) : (
              formatIDR(val)
            )}
          </td>
        ))}
        <td className="whitespace-nowrap border-l border-slate-200 bg-slate-100/60 px-3 py-2.5 text-right">
          {formatIDR(group.year_total)}
        </td>
      </tr>

      {isOpen && isIncome && (
        <tr className="bg-emerald-50/40">
          <td className="sticky left-0 z-10 border-r border-slate-200 bg-emerald-50 py-2 pl-6 pr-3 font-medium text-emerald-900 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)] sm:pl-8">
            <div className="flex items-center gap-2">
              <span>Saldo Last Month</span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                Auto
              </span>
            </div>
          </td>
          {pivot.saldo_last_month_monthly.map((val, idx) => (
            <td
              key={idx}
              className={`whitespace-nowrap px-2.5 py-2 text-right font-medium ${
                val < 0 ? "text-rose-600" : "text-emerald-800"
              }`}
            >
              {val === 0 ? (
                <span className="text-slate-300">-</span>
              ) : (
                formatIDR(val)
              )}
            </td>
          ))}
          <td
            className={`whitespace-nowrap border-l border-slate-200 bg-emerald-50/60 px-3 py-2 text-right font-semibold ${
              pivot.saldo_last_month_year < 0
                ? "text-rose-600"
                : "text-emerald-900"
            }`}
          >
            {formatIDR(pivot.saldo_last_month_year)}
          </td>
        </tr>
      )}

      {isOpen &&
        group.categories.map((row) => (
          <tr
            key={`${group.type}-${row.category}`}
            className="hover:bg-slate-50/60"
          >
            <td className="sticky left-0 z-10 border-r border-slate-200 bg-white py-2 pl-6 pr-3 text-slate-700 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)] sm:pl-8">
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: row.color_code }}
                />
                <span className="truncate">{row.category}</span>
              </div>
            </td>
            {row.monthly_amounts.map((val, idx) => (
              <td
                key={idx}
                className="whitespace-nowrap px-2.5 py-2 text-right text-slate-700"
              >
                {val === 0 ? (
                  <span className="text-slate-300">-</span>
                ) : (
                  formatIDR(val)
                )}
              </td>
            ))}
            <td className="whitespace-nowrap border-l border-slate-200 bg-slate-50/40 px-3 py-2 text-right font-semibold text-slate-900">
              {formatIDR(row.year_total)}
            </td>
          </tr>
        ))}

      {isOpen && isIncome && (
        <>
          <SubTotalRow
            label="Net Income"
            values={pivot.net_income_monthly}
            yearValue={pivot.net_income_year}
          />
          <SubTotalRow
            label="Total Income"
            values={pivot.total_income_monthly}
            yearValue={pivot.total_income_year}
            emphasize
          />
        </>
      )}

      {isOpen && !isIncome && (
        <SubTotalRow
          label={group.total_label}
          values={group.monthly_totals}
          yearValue={group.year_total}
          emphasize
        />
      )}
    </>
  );
}

function SubTotalRow({
  label,
  values,
  yearValue,
  emphasize = false,
}: {
  label: string;
  values: number[];
  yearValue: number;
  emphasize?: boolean;
}) {
  return (
    <tr
      className={`${
        emphasize
          ? "bg-slate-100/70 font-bold text-slate-900"
          : "bg-slate-50/60 font-semibold text-slate-800"
      }`}
    >
      <td
        className={`sticky left-0 z-10 border-r border-slate-200 ${
          emphasize ? "bg-slate-100" : "bg-slate-50"
        } py-2 pl-6 pr-3 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)] sm:pl-8`}
      >
        {label}
      </td>
      {values.map((val, idx) => (
        <td key={idx} className="whitespace-nowrap px-2.5 py-2 text-right">
          {val === 0 ? (
            <span className="font-normal text-slate-300">-</span>
          ) : (
            formatIDR(val)
          )}
        </td>
      ))}
      <td className="whitespace-nowrap border-l border-slate-200 bg-slate-100 px-3 py-2 text-right">
        {formatIDR(yearValue)}
      </td>
    </tr>
  );
}
