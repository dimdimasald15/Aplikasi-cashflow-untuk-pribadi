package dashboard

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/transaction"
	"cashflow-backend/internal/user"
)

type stubTxStore struct {
	items []transaction.Transaction
	err   error
}

func (s stubTxStore) List(_ context.Context, userID string, _ transaction.ListFilter) ([]transaction.Transaction, error) {
	if s.err != nil {
		return nil, s.err
	}
	var out []transaction.Transaction
	for _, tx := range s.items {
		if tx.UserID == userID {
			out = append(out, tx)
		}
	}
	return out, nil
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

type stubCatStore struct {
	items []category.Category
}

func (s stubCatStore) ListForUser(_ context.Context, _ string, _ category.TransactionType) ([]category.Category, error) {
	return s.items, nil
}

func (s stubCatStore) Create(_ context.Context, _ string, _ category.CreateInput) (category.Category, error) {
	return category.Category{}, nil
}

func (s stubCatStore) Update(_ context.Context, _, _ string, _ category.CreateInput) (category.Category, error) {
	return category.Category{}, nil
}

func (s stubCatStore) Delete(_ context.Context, _, _ string) error {
	return nil
}

func (s stubCatStore) ToggleDefault(_ context.Context, _, _ string, _ *bool) (category.Category, error) {
	return category.Category{}, nil
}

type stubUserStore struct {
	u   user.User
	err error
}

func (s stubUserStore) SyncUser(_ context.Context, uid, email string) (user.User, bool, error) {
	return user.User{UID: uid, Email: email, InitialBalance: s.u.InitialBalance}, false, s.err
}

func (s stubUserStore) UpdateProfile(_ context.Context, uid, email string, p user.Profile) (user.User, error) {
	return user.User{UID: uid, Email: email, Profile: p}, s.err
}

func (s stubUserStore) GetUser(_ context.Context, _ string) (user.User, error) {
	if s.err != nil {
		return user.User{}, s.err
	}
	return s.u, nil
}

func (s stubUserStore) UpdateInitialBalance(_ context.Context, uid, email string, initialBalance float64) (user.User, error) {
	return user.User{UID: uid, Email: email, InitialBalance: initialBalance}, s.err
}

func TestAnalyticsHandlerWithInitialBalanceAndCarryOver(t *testing.T) {
	txs := []transaction.Transaction{
		// November (index 10): first recorded month -> Saldo Last Month = initial_balance (2,000,000)
		// NetIncome = 0 (only Expense 2,500,000) -> NetCash = -2,500,000 -> Saldo(Nov) = 2M - 2.5M = -500,000
		{ID: "5", UserID: "u1", Type: category.TypeExpense, Amount: 2500000, Category: "Jatah Ortu", Date: "2026-11-05"},
		// December (index 11): Saldo Last Month = -500,000
		// NetIncome = 10M, TotalIncome = 9.5M
		// Expense = 3M (2M + 1M), Investment = 1.5M, DebtIn = 1M, DebtOut = 0.5M
		// Surplus/Defisit = 10M - 3M = 7M
		// Expense/Income % = (3M / 10M) * 100 = 30%
		// NetCash = (10M + 1M) - (3M + 1.5M + 0.5M) = 6M
		// Saldo(Dec) = -500,000 + 6M = 5,500,000
		{ID: "1", UserID: "u1", Type: category.TypeIncome, Amount: 10000000, Category: "Salary", Date: "2026-12-01"},
		{ID: "2", UserID: "u1", Type: category.TypeExpense, Amount: 2000000, Category: "Jatah Ortu", Date: "2026-12-02"},
		{ID: "3", UserID: "u1", Type: category.TypeExpense, Amount: 1000000, Category: "Bensin", Date: "2026-12-05"},
		{ID: "4", UserID: "u1", Type: category.TypeInvestment, Amount: 1500000, Category: "Cicil Emas", Date: "2026-12-10"},
		{ID: "6", UserID: "u1", Type: category.TypeDebtIn, Amount: 1000000, Category: "Hutang", Date: "2026-12-11"},
		{ID: "7", UserID: "u1", Type: category.TypeDebtOut, Amount: 500000, Category: "Piutang", Date: "2026-12-12"},
	}

	uStore := stubUserStore{u: user.User{UID: "u1", Email: "u1@example.com", InitialBalance: 2000000}}
	h := NewHandler(stubTxStore{items: txs}, stubCatStore{items: category.DefaultCategories}, uStore)
	h.now = func() time.Time { return time.Date(2026, 12, 4, 10, 0, 0, 0, time.UTC) }

	req := httptest.NewRequest(http.MethodGet, "/api/v1/dashboard/analytics?year=2026&month=2026-12", nil)
	req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u1", Email: "u1@example.com"}))
	rec := httptest.NewRecorder()

	h.Analytics(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
	}

	var got AnalyticsResponse
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	pt := got.PivotTable
	// Oct (before first tx) must remain 0
	if pt.SaldoLastMonthMonthly[9] != 0 || pt.SaldoMonthly[9] != 0 {
		t.Fatalf("expected Oct balances 0, got last=%.0f saldo=%.0f", pt.SaldoLastMonthMonthly[9], pt.SaldoMonthly[9])
	}
	// Nov checks (index 10): zero Net Income => ExpenseIncomePctMonthly[10] must be nil
	if pt.SaldoLastMonthMonthly[10] != 2000000 || pt.SaldoMonthly[10] != -500000 {
		t.Fatalf("unexpected Nov balances: last=%.0f saldo=%.0f", pt.SaldoLastMonthMonthly[10], pt.SaldoMonthly[10])
	}
	if pt.ExpenseIncomePctMonthly[10] != nil {
		t.Fatalf("expected nil Expense/Income %% when Net Income is 0, got %v", *pt.ExpenseIncomePctMonthly[10])
	}
	// Dec checks (index 11)
	if pt.SaldoLastMonthMonthly[11] != -500000 || pt.NetIncomeMonthly[11] != 10000000 || pt.TotalIncomeMonthly[11] != 9500000 {
		t.Fatalf("unexpected Dec income rows: last=%.0f net=%.0f total=%.0f", pt.SaldoLastMonthMonthly[11], pt.NetIncomeMonthly[11], pt.TotalIncomeMonthly[11])
	}
	if pt.SurplusDeficitMonthly[11] != 7000000 || pt.GrandMonthlyCashflow[11] != 6000000 || pt.SaldoMonthly[11] != 5500000 {
		t.Fatalf("unexpected Dec summary rows: surplus=%.0f netcash=%.0f saldo=%.0f", pt.SurplusDeficitMonthly[11], pt.GrandMonthlyCashflow[11], pt.SaldoMonthly[11])
	}
	if pt.ExpenseIncomePctMonthly[11] == nil || *pt.ExpenseIncomePctMonthly[11] != 30 {
		t.Fatalf("unexpected Dec Expense/Income %%: %v", pt.ExpenseIncomePctMonthly[11])
	}
	// Year reconciliation: SaldoYear (5.5M) == SaldoLastMonthYear (2M) + GrandYearCashflow (3.5M)
	if pt.SaldoLastMonthYear != 2000000 || pt.GrandYearCashflow != 3500000 || pt.SaldoYear != 5500000 {
		t.Fatalf("year totals did not reconcile: opening=%.0f netcash=%.0f closing=%.0f", pt.SaldoLastMonthYear, pt.GrandYearCashflow, pt.SaldoYear)
	}

	// Rounded Line Graph consistency check (Dec)
	decLine := got.LineSeries[11]
	if decLine.TotalIncome != 9500000 || decLine.NetIncome != 10000000 || decLine.TotalExpenses != 3000000 || decLine.CashSurplusDeficit != 7000000 {
		t.Fatalf("unexpected Dec line point: %+v", decLine)
	}

	// Smart Insights consistency check
	if got.Insights.CurrentMonthIncome != 10000000 || got.Insights.CurrentMonthTotalIncome != 9500000 || got.Insights.CurrentMonthSurplus != 7000000 {
		t.Fatalf("unexpected insights income/surplus: %+v", got.Insights)
	}
	if got.Insights.ExpenseToIncomePercentage == nil || *got.Insights.ExpenseToIncomePercentage != 30 {
		t.Fatalf("unexpected insights expense/income %%: %v", got.Insights.ExpenseToIncomePercentage)
	}
	if got.Insights.SavingsInvestmentRatio != 70 {
		t.Fatalf("got savings ratio %.2f, want 70", got.Insights.SavingsInvestmentRatio)
	}
}

// TestAnalyticsCrossYearCarryOver covers the year-rollover report: viewing a
// year with no transactions of a type must show pure selected-year Net Income
// (not carried-over balance) and cumulative debt/investment positions from prior years.
func TestAnalyticsCrossYearCarryOver(t *testing.T) {
	txs := []transaction.Transaction{
		// 2026 activity only; 2027 has just one expense.
		// Saldo akhir 2026 = 10M - 4M + 3M - 1M - 2M = 6M.
		{ID: "a", UserID: "u1", Type: category.TypeIncome, Amount: 10000000, Category: "Salary", Date: "2026-06-01"},
		{ID: "b", UserID: "u1", Type: category.TypeExpense, Amount: 4000000, Category: "Jatah Ortu", Date: "2026-06-05"},
		{ID: "c", UserID: "u1", Type: category.TypeDebtIn, Amount: 3000000, Category: "Hutang", Date: "2026-07-01"},
		{ID: "d", UserID: "u1", Type: category.TypeDebtOut, Amount: 1000000, Category: "Piutang", Date: "2026-08-01"},
		{ID: "f", UserID: "u1", Type: category.TypeInvestment, Amount: 2000000, Category: "Cicil Emas", Date: "2026-09-01"},
		{ID: "e", UserID: "u1", Type: category.TypeExpense, Amount: 594302, Category: "Jatah Ortu", Date: "2027-01-03"},
	}

	uStore := stubUserStore{u: user.User{UID: "u1", Email: "u1@example.com", InitialBalance: 0}}
	h := NewHandler(stubTxStore{items: txs}, stubCatStore{items: category.DefaultCategories}, uStore)
	h.now = func() time.Time { return time.Date(2027, 1, 2, 10, 0, 0, 0, time.UTC) }

	req := httptest.NewRequest(http.MethodGet, "/api/v1/dashboard/analytics?year=2027&month=2026-12", nil)
	req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u1", Email: "u1@example.com"}))
	rec := httptest.NewRecorder()

	h.Analytics(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
	}

	var got AnalyticsResponse
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatalf("decode failed: %v", err)
	}

	pt := got.PivotTable
	// Saldo akhir 2026 = 6M terbawa sebagai Saldo Last Month Jan 2027.
	if pt.SaldoLastMonthMonthly[0] != 6000000 {
		t.Fatalf("expected Jan 2027 opening saldo 6000000, got %.0f", pt.SaldoLastMonthMonthly[0])
	}
	if pt.SaldoMonthly[0] != 5405698 {
		t.Fatalf("expected Jan 2027 saldo 5405698, got %.0f", pt.SaldoMonthly[0])
	}
	// Net Income 2027 murni: nol di semua bulan (tidak ada income 2027).
	if pt.NetIncomeYear != 0 {
		t.Fatalf("expected NetIncomeYear 0 for 2027, got %.0f", pt.NetIncomeYear)
	}
	// TotalIncomeYear adalah definisi akuntansi (Net + opening) untuk grafik/insights.
	if pt.TotalIncomeYear != 6000000 {
		t.Fatalf("expected TotalIncomeYear 6000000, got %.0f", pt.TotalIncomeYear)
	}
	// Grafik tren Januari 2027: expense 594.302 tercatat (donut yang sama),
	// Net Income 0, Surplus/Defisit -594.302, Total Income = opening 6M.
	if got.LineSeries[0].TotalExpenses != 594302 || got.LineSeries[0].NetIncome != 0 || got.LineSeries[0].CashSurplusDeficit != -594302 || got.LineSeries[0].TotalIncome != 6000000 {
		t.Fatalf("unexpected Jan 2027 line point: %+v", got.LineSeries[0])
	}

	groups := map[category.TransactionType]PivotTypeGroup{}
	for _, g := range pt.Groups {
		groups[g.Type] = g
	}
	// Baris Income utama tidak lagi menampilkan carry-over sebagai income bulanan.
	if g := groups[category.TypeIncome]; g.YearTotal != 0 || g.MonthlyTotals[0] != 0 {
		t.Fatalf("expected INCOME group zero for 2027, got year=%.0f jan=%.0f", g.YearTotal, g.MonthlyTotals[0])
	}
	// Subtotal Debt In/Out kumulatif: posisi akhir 2026 terbawa ke semua bulan 2027.
	if g := groups[category.TypeDebtIn]; g.YearTotal != 3000000 || g.MonthlyTotals[0] != 3000000 || g.MonthlyTotals[11] != 3000000 {
		t.Fatalf("expected cumulative DEBT_IN 3000000, got year=%.0f jan=%.0f dec=%.0f", g.YearTotal, g.MonthlyTotals[0], g.MonthlyTotals[11])
	}
	if g := groups[category.TypeDebtOut]; g.YearTotal != 1000000 || g.MonthlyTotals[0] != 1000000 || g.MonthlyTotals[11] != 1000000 {
		t.Fatalf("expected cumulative DEBT_OUT 1000000, got year=%.0f jan=%.0f dec=%.0f", g.YearTotal, g.MonthlyTotals[0], g.MonthlyTotals[11])
	}
	// Investment ikut kumulatif seperti debt: posisi akhir 2026 terbawa ke 2027.
	if g := groups[category.TypeInvestment]; g.YearTotal != 2000000 || g.MonthlyTotals[0] != 2000000 || g.MonthlyTotals[11] != 2000000 {
		t.Fatalf("expected cumulative INVESTMENT 2000000, got year=%.0f jan=%.0f dec=%.0f", g.YearTotal, g.MonthlyTotals[0], g.MonthlyTotals[11])
	}
	// Baris kategori tetap transaksi tahun terpilih (2027 kosong untuk debt/investment).
	if g := groups[category.TypeDebtIn]; len(g.Categories) != 1 || g.Categories[0].YearTotal != 0 {
		t.Fatalf("expected DEBT_IN category row zero in 2027, got %+v", g.Categories)
	}
	if g := groups[category.TypeInvestment]; len(g.Categories) != 1 || g.Categories[0].YearTotal != 0 {
		t.Fatalf("expected INVESTMENT category row zero in 2027, got %+v", g.Categories)
	}
}
