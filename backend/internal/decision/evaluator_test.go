package decision

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/transaction"
)

type stubTxStore struct {
	items []transaction.Transaction
	err   error
}

func (s stubTxStore) List(_ context.Context, _ string, _ transaction.ListFilter) ([]transaction.Transaction, error) {
	return s.items, s.err
}

func (s stubTxStore) Create(_ context.Context, _ string, _ transaction.CreateInput) (transaction.Transaction, error) {
	return transaction.Transaction{}, nil
}

func (s stubTxStore) Update(_ context.Context, _, _ string, _ transaction.CreateInput) (transaction.Transaction, error) {
	return transaction.Transaction{}, nil
}

func (s stubTxStore) Delete(_ context.Context, _, _ string) error {
	return nil
}

func (s stubTxStore) CreateReceiptSplit(_ context.Context, _, _ string, _ []transaction.CreateInput) error {
	panic("unexpected call")
}

func (s stubTxStore) BulkDelete(_ context.Context, _ string, _ []string) (int, error) {
	return 0, nil
}

func TestEvaluateRulesAndScoring(t *testing.T) {
	const month = "2026-12"

	t.Run("hard rule triggers HOLD DULU when cash balance < item price", func(t *testing.T) {
		txs := []transaction.Transaction{
			{Type: category.TypeIncome, Amount: 5000000, Date: "2026-12-01"},
			{Type: category.TypeExpense, Amount: 4500000, Date: "2026-12-02"},
		}
		res := Evaluate(EvaluateInput{ItemName: "Headphone", ItemPrice: 800000, UrgencyLevel: 5}, txs, month)
		if res.Decision != DecisionHold {
			t.Fatalf("got %s, want %s", res.Decision, DecisionHold)
		}
		if res.HardRulePassed {
			t.Fatal("expected HardRulePassed=false")
		}
	})

	t.Run("hard rule triggers HOLD DULU when free cashflow <= 0 despite old cash balance", func(t *testing.T) {
		txs := []transaction.Transaction{
			// Prior month savings give positive cash balance, but current month FCF <= 0
			{Type: category.TypeIncome, Amount: 10000000, Date: "2026-11-01"},
			{Type: category.TypeIncome, Amount: 3000000, Date: "2026-12-01"},
			{Type: category.TypeExpense, Amount: 3200000, Date: "2026-12-02"},
		}
		res := Evaluate(EvaluateInput{ItemName: "Keyboard", ItemPrice: 500000, UrgencyLevel: 4}, txs, month)
		if res.Decision != DecisionHold {
			t.Fatalf("got %s, want %s", res.Decision, DecisionHold)
		}
		if res.HardRulePassed {
			t.Fatal("expected HardRulePassed=false for negative free cashflow")
		}
	})

	t.Run("hard rule triggers HOLD DULU when debt_in > 30% income and urgency <= 3", func(t *testing.T) {
		txs := []transaction.Transaction{
			{Type: category.TypeIncome, Amount: 5000000, Date: "2026-12-01"},
			{Type: category.TypeDebtIn, Amount: 2000000, Date: "2026-12-01"}, // 40% of income
			{Type: category.TypeExpense, Amount: 1000000, Date: "2026-12-02"},
			{Type: category.TypeInvestment, Amount: 1000000, Date: "2026-12-02"},
		}
		resHold := Evaluate(EvaluateInput{ItemName: "Smartwatch", ItemPrice: 500000, UrgencyLevel: 3}, txs, month)
		if resHold.Decision != DecisionHold || resHold.HardRulePassed {
			t.Fatalf("expected HOLD DULU via debt hard rule, got %+v", resHold)
		}

		// With urgency 4, debt hard rule does not block and strong metrics allow BELI
		resBuy := Evaluate(EvaluateInput{ItemName: "Smartwatch", ItemPrice: 500000, UrgencyLevel: 4}, txs, month)
		if !resBuy.HardRulePassed || resBuy.Decision != DecisionBuy {
			t.Fatalf("expected BELI when urgency=4 and score>=70, got %+v", resBuy)
		}
	})

	t.Run("investment and debt_out reduce cash balance and free cashflow but stay separated from expenses", func(t *testing.T) {
		txs := []transaction.Transaction{
			{Type: category.TypeIncome, Amount: 10000000, Date: "2026-12-01"},
			{Type: category.TypeExpense, Amount: 2000000, Date: "2026-12-02"},
			{Type: category.TypeInvestment, Amount: 2000000, Date: "2026-12-02"},
			{Type: category.TypeDebtOut, Amount: 1000000, Date: "2026-12-03"},
		}
		res := Evaluate(EvaluateInput{ItemName: "Monitor", ItemPrice: 1000000, UrgencyLevel: 4}, txs, month)
		if res.Metrics.MonthlyExpenses != 2000000 {
			t.Fatalf("got MonthlyExpenses %.0f, want 2000000", res.Metrics.MonthlyExpenses)
		}
		if res.Metrics.CashBalance != 5000000 {
			t.Fatalf("got CashBalance %.0f, want 5000000", res.Metrics.CashBalance)
		}
		if res.Metrics.FreeCashflow != 5000000 {
			t.Fatalf("got FreeCashflow %.0f, want 5000000", res.Metrics.FreeCashflow)
		}
		if res.Decision != DecisionBuy || res.TotalScore < 70 {
			t.Fatalf("expected BELI with score >= 70, got %s (%.2f)", res.Decision, res.TotalScore)
		}
	})

	t.Run("low weighted score (< 70) returns HOLD DULU even when hard rules pass", func(t *testing.T) {
		txs := []transaction.Transaction{
			{Type: category.TypeIncome, Amount: 5000000, Date: "2026-12-01"},
			{Type: category.TypeExpense, Amount: 2500000, Date: "2026-12-02"},
		}
		// FCF = 2.5M, Balance = 2.5M; item = 2.3M (consumes 92% of FCF & buffer, 0% invest, urgency 1)
		res := Evaluate(EvaluateInput{ItemName: "Console", ItemPrice: 2300000, UrgencyLevel: 1}, txs, month)
		if !res.HardRulePassed {
			t.Fatalf("expected hard rules to pass, got failures: %v", res.HardRuleFailures)
		}
		if res.TotalScore >= 70 || res.Decision != DecisionHold {
			t.Fatalf("expected HOLD DULU with score < 70, got %s (%.2f)", res.Decision, res.TotalScore)
		}
	})
}

func TestHandlerEvaluate(t *testing.T) {
	store := stubTxStore{
		items: []transaction.Transaction{
			{Type: category.TypeIncome, Amount: 8000000, Date: "2026-12-01"},
			{Type: category.TypeExpense, Amount: 2000000, Date: "2026-12-02"},
			{Type: category.TypeInvestment, Amount: 1600000, Date: "2026-12-02"},
		},
	}
	h := NewHandler(store)
	h.now = func() time.Time { return time.Date(2026, 12, 2, 11, 0, 0, 0, time.UTC) }

	t.Run("rejects invalid urgency_level with 400", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/decision/evaluate", bytes.NewBufferString(`{"item_name":"Tas","item_price":500000,"urgency_level":6}`))
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u1"}))
		rec := httptest.NewRecorder()

		h.Evaluate(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", rec.Code)
		}
	})

	t.Run("returns 200 with EvaluateResult", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/decision/evaluate", bytes.NewBufferString(`{"item_name":"Kursi Ergonomis","item_price":1000000,"urgency_level":4}`))
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u1"}))
		rec := httptest.NewRecorder()

		h.Evaluate(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
		}

		var got EvaluateResult
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if got.Decision != DecisionBuy || len(got.Indicators) != 4 {
			t.Fatalf("unexpected result: %+v", got)
		}
	})
}
