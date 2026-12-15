export interface Budget {
  id: string;
  user_id: string;
  category: string;
  month: string; // YYYY-MM
  amount: number;
  spent: number;
  remaining: number;
  percentage: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetPayload {
  category: string;
  month: string; // YYYY-MM
  amount: number;
}

export interface BudgetsResponse {
  budgets: Budget[];
}