"use client";

import { Fragment, useState } from "react";
import { persen, rupiah } from "@/lib/format";
import type { PivotTable, TransactionType } from "@/types/transaction";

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
    <section className="rounded-card border border-hairline-strong bg-canvas p-3.5 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-wider text-muted uppercase">
            Tabel Pivot
          </p>
          <h2 className="mt-1 text-xl font-bold text-ink">
            Cashflow Pivot Table ({pivot.year})
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Ringkasan Jan–Des & Total per 5 Tipe Klasifikasi lengkap dengan
            Saldo Last Month carry-over, sub-total kelompok, dan ringkasan
            akuntansi bulanan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAllExpanded(true)}
            className="inline-flex min-h-11 items-center justify-center rounded-ctrl border border-hairline-strong bg-canvas px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Buka Semua
          </button>
          <button
            type="button"
            onClick={() => setAllExpanded(false)}
            className="inline-flex min-h-11 items-center justify-center rounded-ctrl border border-hairline-strong bg-canvas px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Tutup Semua
          </button>
        </div>
      </div>

      <p className="mb-2 text-xs text-muted lg:hidden">Geser tabel ke samping untuk melihat bulan lain.</p>
      <div
        className="w-full overflow-x-auto rounded-card border border-hairline-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        tabIndex={0}
        role="region"
        aria-label="Tabel pivot cashflow Jan sampai Des; dapat digulir horizontal"
      >
        <table className="min-w-[1100px] w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-hairline-strong bg-canvas-soft text-left text-xs font-bold tracking-wider text-muted uppercase">
              <th
                scope="col"
                className="sticky left-0 z-10 min-w-[170px] border-r border-hairline-strong bg-canvas-soft px-3 py-2.5 sm:min-w-[230px]"
              >
                Klasifikasi / Kategori
              </th>
              {pivot.months.map((m) => (
                <th
                  key={m}
                  scope="col"
                  className="whitespace-nowrap px-2.5 py-2.5 text-right"
                >
                  {m}
                </th>
              ))}
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2.5 text-right"
              >
                Total
              </th>
            </tr>
          </thead>

          <tbody>
            {pivot.groups.map((grp) => {
              const isOpen = expanded[grp.type] ?? true;
              return (
                <FragmentGroup
                  key={grp.type}
                  pivot={pivot}
                  group={grp}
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
              borderTop="border-t border-hairline-strong"
            />
            <tr className="border-t border-hairline bg-canvas font-medium text-body">
              <th
                scope="row"
                className="sticky left-0 z-10 border-r border-hairline-strong bg-canvas px-3 py-2.5 text-left"
              >
                <div>Percentage Expense/Income</div>
                <div className="text-[11px] font-normal text-muted">
                  (Total Expenses / Net Income) × 100%
                </div>
              </th>
              {pivot.expense_income_pct_monthly.map((pct, idx) => (
                <td
                  key={idx}
                  className="whitespace-nowrap px-2.5 py-2.5 text-right text-sm font-medium tabular-nums"
                >
                  {pct === null ? "-" : persen(pct / 100)}
                </td>
              ))}
              <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-bold tabular-nums text-ink">
                {pivot.expense_income_pct_year === null
                  ? "-"
                  : persen(pivot.expense_income_pct_year / 100)}
              </td>
            </tr>
            <SummaryRow
              label="Arus Kas Bersih (Net Cash)"
              subtitle="(Net Income + Debt In) − (Expenses + Invest + Debt Out)"
              values={pivot.grand_monthly_cashflow}
              yearValue={pivot.grand_year_cashflow}
              highlightNegative
              borderTop="border-t border-hairline"
            />
            <SummaryRow
              label="Saldo"
              subtitle="Saldo Last Month + Arus Kas Bersih"
              values={pivot.saldo_monthly}
              yearValue={pivot.saldo_year}
              highlightNegative
              strong
              borderTop="border-t border-hairline-strong"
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
  strong = false,
  borderTop = "border-t border-hairline",
}: {
  label: string;
  subtitle: string;
  values: number[];
  yearValue: number;
  highlightNegative?: boolean;
  strong?: boolean;
  borderTop?: string;
}) {
  const rowBg = strong ? "bg-mint-100" : "bg-canvas-soft";
  const stickyBg = strong ? "bg-mint-100" : "bg-canvas-soft";

  return (
    <tr
      className={`${borderTop} ${rowBg} ${
        strong ? "font-bold text-ink" : "font-semibold text-body"
      }`}
    >
      <th
        scope="row"
        className={`sticky left-0 z-10 border-r border-hairline-strong ${stickyBg} px-3 py-2.5 text-left`}
      >
        <div>{label}</div>
        <div
          className={`text-[11px] font-normal ${
            strong ? "text-forest" : "text-muted"
          }`}
        >
          {subtitle}
        </div>
      </th>
      {values.map((val, idx) => (
        <td
          key={idx}
          className={`whitespace-nowrap px-2.5 py-2.5 text-right text-sm tabular-nums ${
            strong ? "font-bold" : "font-medium"
          }`}
        >
          {val === 0 ? "-" : rupiah(val)}
        </td>
      ))}
      <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-bold tabular-nums text-ink">
        {rupiah(yearValue)}
      </td>
    </tr>
  );
}

const TX_DOT_COLORS: Record<TransactionType, string> = {
  INCOME: "var(--color-tx-income)",
  EXPENSE: "var(--color-tx-expense)",
  INVESTMENT: "var(--color-tx-investment)",
  DEBT_IN: "var(--color-tx-debt-in)",
  DEBT_OUT: "var(--color-tx-debt-out)",
};

function FragmentGroup({
  pivot,
  group,
  isOpen,
  onToggle,
}: {
  pivot: PivotTable;
  group: PivotTable["groups"][number];
  isOpen: boolean;
  onToggle: () => void;
}) {
  const isIncome = group.type === "INCOME";

  return (
    <>
      <tr
        className="border-b border-hairline bg-mint-50 font-bold text-forest transition-colors hover:bg-mint-100"
      >
        <th
          scope="row"
          className="sticky left-0 z-10 border-r border-hairline-strong bg-mint-50 px-3 py-2.5 text-left text-sm font-bold"
        >
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={`pivot-group-${group.type}`}
            onClick={onToggle}
            className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-ctrl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="inline-block w-3" aria-hidden="true">
              {isOpen ? "▾" : "▸"}
            </span>
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: TX_DOT_COLORS[group.type] }}
            />
            <span>{group.label}</span>
            <span className="text-[11px] font-normal">
              ({group.categories.length})
            </span>
          </button>
        </th>
        {group.monthly_totals.map((val, idx) => (
          <td
            key={idx}
            className="whitespace-nowrap px-2.5 py-2.5 text-right text-sm font-bold tabular-nums"
          >
            {val === 0 ? (
              <span className="font-normal text-forest/60">-</span>
            ) : (
              rupiah(val)
            )}
          </td>
        ))}
        <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-bold tabular-nums">
          {rupiah(group.year_total)}
        </td>
      </tr>

      {isOpen && (
        <Fragment key={`pivot-group-${group.type}`}>
      {isIncome && (
        <tr className="border-b border-hairline bg-canvas">
          <th
            scope="row"
            className="sticky left-0 z-10 border-r border-hairline-strong bg-canvas py-2 pl-6 pr-3 text-left font-medium text-body sm:pl-8"
          >
            <div className="flex items-center gap-2">
              <span>Saldo Last Month</span>
              <span className="rounded-chip bg-mint-50 px-1.5 py-0.5 text-[10px] font-bold text-forest">
                Auto
              </span>
            </div>
          </th>
          {pivot.saldo_last_month_monthly.map((val, idx) => (
            <td
              key={idx}
              className="whitespace-nowrap px-2.5 py-2 text-right text-sm font-medium tabular-nums text-body"
            >
              {val === 0 ? (
                <span className="text-faint">-</span>
              ) : (
                rupiah(val)
              )}
            </td>
          ))}
          <td className="whitespace-nowrap px-3 py-2 text-right text-sm font-bold tabular-nums text-ink">
            {rupiah(pivot.saldo_last_month_year)}
          </td>
        </tr>
      )}

      {isOpen &&
        group.categories.map((row) => (
          <tr
            key={`${group.type}-${row.category}`}
            className="group border-b border-hairline hover:bg-canvas-soft"
          >
            <th
              scope="row"
              className="sticky left-0 z-10 border-r border-hairline-strong bg-canvas py-2 pl-6 pr-3 text-left font-medium text-body group-hover:bg-canvas-soft sm:pl-8"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: row.color_code?.trim()
                      ? row.color_code
                      : "var(--color-muted)",
                  }}
                />
                <span className="truncate">{row.category}</span>
              </div>
            </th>
            {row.monthly_amounts.map((val, idx) => (
              <td
                key={idx}
                className="whitespace-nowrap px-2.5 py-2 text-right text-sm font-medium tabular-nums text-body"
              >
                {val === 0 ? (
                  <span className="text-faint">-</span>
                ) : (
                  rupiah(val)
                )}
              </td>
            ))}
            <td className="whitespace-nowrap px-3 py-2 text-right text-sm font-bold tabular-nums text-ink">
              {rupiah(row.year_total)}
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
        </Fragment>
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
      className={`border-b border-hairline ${
        emphasize
          ? "bg-canvas-soft font-bold text-ink"
          : "bg-canvas font-semibold text-body"
      }`}
    >
      <th
        scope="row"
        className={`sticky left-0 z-10 border-r border-hairline-strong ${
          emphasize ? "bg-canvas-soft" : "bg-canvas"
        } py-2 pl-6 pr-3 text-left sm:pl-8`}
      >
        {label}
      </th>
      {values.map((val, idx) => (
        <td
          key={idx}
          className={`whitespace-nowrap px-2.5 py-2 text-right text-sm tabular-nums ${
            emphasize ? "font-bold" : "font-medium"
          }`}
        >
          {val === 0 ? (
            <span className="font-normal text-faint">-</span>
          ) : (
            rupiah(val)
          )}
        </td>
      ))}
      <td className="whitespace-nowrap px-3 py-2 text-right text-sm font-bold tabular-nums text-ink">
        {rupiah(yearValue)}
      </td>
    </tr>
  );
}
