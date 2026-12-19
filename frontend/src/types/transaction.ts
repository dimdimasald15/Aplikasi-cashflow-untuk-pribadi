export type TransactionType =
  | "INCOME"
  | "EXPENSE"
  | "INVESTMENT"
  | "DEBT_IN"
  | "DEBT_OUT";

export interface TransactionTypeMeta {
  value: TransactionType;
  label: string;
  description: string;
  badgeClass: string;
  cashDirection: "+" | "-";
}

export const TRANSACTION_TYPES: TransactionTypeMeta[] = [
  {
    value: "INCOME",
    label: "Income",
    description: "Pemasukan kas (Salary, Sell Data, dll)",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    cashDirection: "+",
  },
  {
    value: "EXPENSE",
    label: "Expense",
    description: "Pengeluaran harian & kebutuhan",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    cashDirection: "-",
  },
  {
    value: "INVESTMENT",
    label: "Investment",
    description: "Investasi (Cicil Emas, dll — terpisah dari Expenses)",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    cashDirection: "-",
  },
  {
    value: "DEBT_IN",
    label: "Debt In (Hutang)",
    description: "Dana hutang masuk (menambah kas, terpisah dari Income)",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    cashDirection: "+",
  },
  {
    value: "DEBT_OUT",
    label: "Debt Out (Piutang)",
    description: "Meminjamkan uang (memotong kas, terpisah dari Expenses)",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    cashDirection: "-",
  },
];

export const TRANSACTION_TYPE_MAP: Record<TransactionType, TransactionTypeMeta> =
  TRANSACTION_TYPES.reduce(
    (acc, item) => {
      acc[item.value] = item;
      return acc;
    },
    {} as Record<TransactionType, TransactionTypeMeta>
  );

export interface Category {
  id: string;
  user_id?: string;
  name: string;
  type: TransactionType;
  color_code: string;
  is_default: boolean;
  created_at?: string;
}

export interface CategoryPayload {
  name: string;
  type: TransactionType;
  color_code: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  week: number; // 1..5
  notes?: string;
  source_image_url?: string;
  receipt_merchant_name?: string;
  receipt_timestamp?: string;
  ocr_confidence_score?: number;
  created_at: string;
}

export interface TransactionPayload {
  type: TransactionType;
  amount: number;
  category: string;
  date: string;
  week?: number;
  notes?: string;
  source_image_url?: string;
  ocr_confidence_score?: number;
}

export interface BulkDeleteResponse {
  deleted_count: number;
  ids: string[];
}

export interface DecisionEvaluateRequest {
  item_name: string;
  item_price: number;
  urgency_level: number;
}

export interface DecisionIndicator {
  key: string;
  label: string;
  weight: number;
  raw_score: number;
  weighted_score: number;
  detail: string;
}

export interface DecisionMetrics {
  month: string;
  cash_balance: number;
  monthly_income: number;
  monthly_expenses: number;
  monthly_investment: number;
  monthly_debt_in: number;
  monthly_debt_out: number;
  free_cashflow: number;
  debt_to_income_ratio: number;
}

export interface DecisionEvaluateResponse {
  item_name: string;
  item_price: number;
  urgency_level: number;
  decision: "BELI" | "HOLD DULU";
  total_score: number;
  hard_rule_passed: boolean;
  hard_rule_failures: string[];
  indicators: DecisionIndicator[];
  metrics: DecisionMetrics;
  reasons: string[];
}

export interface MonthlyLinePoint {
  month: number;
  label: string;
  total_income: number;
  total_expenses: number;
  net_income: number;
  cash_surplus_deficit: number;
}

export interface ExpenseSlice {
  category: string;
  color_code: string;
  amount: number;
  percentage: number;
}

export interface ExpenseDonut {
  month: string;
  total_expense: number;
  items: ExpenseSlice[];
}

export interface PivotCategoryRow {
  category: string;
  color_code: string;
  monthly_amounts: number[];
  year_total: number;
}

export interface PivotTypeGroup {
  type: TransactionType;
  label: string;
  total_label: string;
  monthly_totals: number[];
  year_total: number;
  categories: PivotCategoryRow[];
}

export interface PivotTable {
  year: number;
  months: string[];
  initial_balance: number;
  saldo_last_month_monthly: number[];
  saldo_last_month_year: number;
  net_income_monthly: number[];
  net_income_year: number;
  total_income_monthly: number[];
  total_income_year: number;
  groups: PivotTypeGroup[];
  surplus_deficit_monthly: number[];
  surplus_deficit_year: number;
  expense_income_pct_monthly: Array<number | null>;
  expense_income_pct_year: number | null;
  grand_monthly_cashflow: number[];
  grand_year_cashflow: number;
  saldo_monthly: number[];
  saldo_year: number;
}

export interface SmartInsights {
  month: string;
  previous_month: string;
  top_expense_category: string;
  top_expense_amount: number;
  top_expense_percentage: number;
  current_month_expense: number;
  previous_month_expense: number;
  expense_change_percentage: number;
  expense_change_direction: "UP" | "DOWN" | "FLAT" | "NO_PREVIOUS";
  current_month_income: number;
  current_month_total_income: number;
  current_month_surplus_deficit: number;
  expense_to_income_percentage: number | null;
  savings_investment_ratio: number;
  has_income: boolean;
}

export interface DashboardAnalyticsResponse {
  year: number;
  month: string;
  available_years: number[];
  line_series: MonthlyLinePoint[];
  expense_donut: ExpenseDonut;
  pivot_table: PivotTable;
  insights: SmartInsights;
}

export interface CsvImportResponse {
  imported_count: number;
  created_categories: Category[];
  skipped_count: number;
  errors: string[];
}

export interface OcrRawItem {
  name: string;
  price: number;
}

export interface OcrReceiptResponse {
  receipt_id?: string;
  receipt_url?: string;
  merchant_name?: string;
  nominal: number;
  timestamp: string;
  suggested_category_id: string;
  suggested_category_name: string;
  suggested_type: TransactionType;
  notes: string;
  raw_items: OcrRawItem[];
}
