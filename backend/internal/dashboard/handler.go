package dashboard

import (
	"errors"
	"fmt"
	"log"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/transaction"
	"cashflow-backend/internal/user"
)

var monthLabels = [12]string{
	"Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
	"Jul", "Agu", "Sep", "Okt", "Nov", "Des",
}

var typeGroupOrder = []struct {
	Type       category.TransactionType
	Label      string
	TotalLabel string
}{
	{Type: category.TypeIncome, Label: "Income", TotalLabel: "Total Income"},
	{Type: category.TypeExpense, Label: "Expense", TotalLabel: "Total Expenses"},
	{Type: category.TypeInvestment, Label: "Investment", TotalLabel: "Total Investment"},
	{Type: category.TypeDebtIn, Label: "Debt In (Hutang)", TotalLabel: "Total Debt In"},
	{Type: category.TypeDebtOut, Label: "Debt Out (Piutang)", TotalLabel: "Total Debt Out"},
}

// MonthlyLinePoint represents one month on the rounded line graph using unified accounting definitions.
type MonthlyLinePoint struct {
	Month              int     `json:"month"`
	Label              string  `json:"label"`
	TotalIncome        float64 `json:"total_income"`
	TotalExpenses      float64 `json:"total_expenses"`
	NetIncome          float64 `json:"net_income"`
	CashSurplusDeficit float64 `json:"cash_surplus_deficit"`
}

// ExpenseSlice represents one category slice in the monthly expense donut chart.
type ExpenseSlice struct {
	Category   string  `json:"category"`
	ColorCode  string  `json:"color_code"`
	Amount     float64 `json:"amount"`
	Percentage float64 `json:"percentage"`
}

// ExpenseDonut holds monthly EXPENSE breakdown data.
type ExpenseDonut struct {
	Month        string         `json:"month"`
	TotalExpense float64        `json:"total_expense"`
	Items        []ExpenseSlice `json:"items"`
}

// PivotCategoryRow represents a category row under a classification group.
type PivotCategoryRow struct {
	Category       string      `json:"category"`
	ColorCode      string      `json:"color_code"`
	MonthlyAmounts [12]float64 `json:"monthly_amounts"`
	YearTotal      float64     `json:"year_total"`
}

// PivotTypeGroup represents a collapsible classification group (INCOME, EXPENSE, etc.).
type PivotTypeGroup struct {
	Type          category.TransactionType `json:"type"`
	Label         string                   `json:"label"`
	TotalLabel    string                   `json:"total_label"`
	MonthlyTotals [12]float64              `json:"monthly_totals"`
	YearTotal     float64                  `json:"year_total"`
	Categories    []PivotCategoryRow       `json:"categories"`
}

// PivotTable represents the annual cashflow pivot table (Jan–Des + Total).
type PivotTable struct {
	Year                    int              `json:"year"`
	Months                  [12]string       `json:"months"`
	InitialBalance          float64          `json:"initial_balance"`
	SaldoLastMonthMonthly   [12]float64      `json:"saldo_last_month_monthly"`
	SaldoLastMonthYear      float64          `json:"saldo_last_month_year"`
	NetIncomeMonthly        [12]float64      `json:"net_income_monthly"`
	NetIncomeYear           float64          `json:"net_income_year"`
	TotalIncomeMonthly      [12]float64      `json:"total_income_monthly"`
	TotalIncomeYear         float64          `json:"total_income_year"`
	Groups                  []PivotTypeGroup `json:"groups"`
	SurplusDeficitMonthly   [12]float64      `json:"surplus_deficit_monthly"`
	SurplusDeficitYear      float64          `json:"surplus_deficit_year"`
	ExpenseIncomePctMonthly [12]*float64     `json:"expense_income_pct_monthly"`
	ExpenseIncomePctYear    *float64         `json:"expense_income_pct_year"`
	GrandMonthlyCashflow    [12]float64      `json:"grand_monthly_cashflow"`
	GrandYearCashflow       float64          `json:"grand_year_cashflow"`
	SaldoMonthly            [12]float64      `json:"saldo_monthly"`
	SaldoYear               float64          `json:"saldo_year"`
}

// SmartInsights holds deterministic automated summary insights for the selected month.
type SmartInsights struct {
	Month                     string   `json:"month"`
	PreviousMonth             string   `json:"previous_month"`
	TopExpenseCategory        string   `json:"top_expense_category"`
	TopExpenseAmount          float64  `json:"top_expense_amount"`
	TopExpensePercentage      float64  `json:"top_expense_percentage"`
	CurrentMonthExpense       float64  `json:"current_month_expense"`
	PreviousMonthExpense      float64  `json:"previous_month_expense"`
	ExpenseChangePercentage   float64  `json:"expense_change_percentage"`
	ExpenseChangeDirection    string   `json:"expense_change_direction"` // UP, DOWN, FLAT, NO_PREVIOUS
	CurrentMonthIncome        float64  `json:"current_month_income"`     // Net Income
	CurrentMonthTotalIncome   float64  `json:"current_month_total_income"`
	CurrentMonthSurplus       float64  `json:"current_month_surplus_deficit"`
	ExpenseToIncomePercentage *float64 `json:"expense_to_income_percentage"`
	SavingsInvestmentRatio    float64  `json:"savings_investment_ratio"`
	HasIncome                 bool     `json:"has_income"`
}

// AnalyticsResponse is the unified payload for the Phase 4 dashboard.
type AnalyticsResponse struct {
	Year           int                `json:"year"`
	Month          string             `json:"month"`
	AvailableYears []int              `json:"available_years"`
	LineSeries     []MonthlyLinePoint `json:"line_series"`
	ExpenseDonut   ExpenseDonut       `json:"expense_donut"`
	PivotTable     PivotTable         `json:"pivot_table"`
	Insights       SmartInsights      `json:"insights"`
}

// Handler exposes Phase 4 dashboard analytics endpoints.
type Handler struct {
	txStore        transaction.Store
	catStore       category.Store
	userStore      user.Store
	analyticsStore AnalyticsStore
	now            func() time.Time
}

// NewHandler creates a dashboard analytics HTTP handler.
func NewHandler(txStore transaction.Store, catStore category.Store, userStore user.Store, analyticsStore ...AnalyticsStore) *Handler {
	var aStore AnalyticsStore
	if len(analyticsStore) > 0 {
		aStore = analyticsStore[0]
	}
	return &Handler{
		txStore:        txStore,
		catStore:       catStore,
		userStore:      userStore,
		analyticsStore: aStore,
		now:            time.Now,
	}
}

// Analytics computes the Pivot Table, Rounded Line Series, Expense Donut, and Smart Insights.
func (h *Handler) Analytics(w http.ResponseWriter, r *http.Request) {
	if h.txStore == nil && h.analyticsStore == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	now := h.now()
	year := now.Year()
	if rawYear := strings.TrimSpace(r.URL.Query().Get("year")); rawYear != "" {
		parsedYear, err := strconv.Atoi(rawYear)
		if err != nil || parsedYear < 1900 || parsedYear > 2100 {
			httpx.WriteError(w, http.StatusBadRequest, "year must be a 4-digit number between 1900 and 2100")
			return
		}
		year = parsedYear
	}

	selectedMonth := fmt.Sprintf("%04d-%02d", year, int(now.Month()))
	if rawMonth := strings.TrimSpace(r.URL.Query().Get("month")); rawMonth != "" {
		validatedMonth, err := transaction.ValidateMonthFilter(rawMonth)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}
		selectedMonth = validatedMonth
	}

	var cats []category.Category
	if h.catStore != nil {
		loadedCats, catErr := h.catStore.ListForUser(r.Context(), authUser.UID, "")
		if catErr != nil {
			log.Printf("dashboard analytics load categories error (%s): %v", authUser.UID, catErr)
			httpx.WriteStoreError(w, catErr, http.StatusInternalServerError, "failed to load categories")
			return
		}
		cats = loadedCats
	}

	initialBalance := 0.0
	if h.userStore != nil {
		u, uErr := h.userStore.GetUser(r.Context(), authUser.UID)
		if uErr != nil {
			if !errors.Is(uErr, user.ErrNotFound) {
				log.Printf("dashboard analytics load user error (%s): %v", authUser.UID, uErr)
				httpx.WriteStoreError(w, uErr, http.StatusInternalServerError, "failed to load user profile")
				return
			}
		} else {
			initialBalance = u.InitialBalance
		}
	}

	if h.analyticsStore != nil {
		resp, err := h.analyticsStore.ComputeForUser(r.Context(), authUser.UID, cats, year, selectedMonth, now, initialBalance)
		if err != nil {
			log.Printf("dashboard sql analytics error (%s): %v", authUser.UID, err)
			httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to compute dashboard analytics")
			return
		}
		httpx.WriteJSON(w, http.StatusOK, resp)
		return
	}

	txs, err := h.txStore.List(r.Context(), authUser.UID, transaction.ListFilter{})
	if err != nil {
		log.Printf("dashboard analytics load transactions error (%s): %v", authUser.UID, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to load transactions")
		return
	}

	resp := ComputeAnalyticsWithBalance(txs, cats, year, selectedMonth, now, initialBalance)
	httpx.WriteJSON(w, http.StatusOK, resp)
}

// ComputeAnalytics aggregates all Phase 4 dashboard visualizations assuming initialBalance = 0.
func ComputeAnalytics(
	txs []transaction.Transaction,
	cats []category.Category,
	year int,
	selectedMonth string,
	currentYear int,
) AnalyticsResponse {
	now := time.Date(currentYear, 1, 1, 0, 0, 0, 0, time.UTC)
	return ComputeAnalyticsWithBalance(txs, cats, year, selectedMonth, now, 0)
}

type ymTotals struct {
	income     float64
	expense    float64
	investment float64
	debtIn     float64
	debtOut    float64
}

// ComputeAnalyticsWithBalance aggregates all Phase 4 visualizations with opening balance carry-over.
func ComputeAnalyticsWithBalance(
	txs []transaction.Transaction,
	cats []category.Category,
	year int,
	selectedMonth string,
	now time.Time,
	initialBalance float64,
) AnalyticsResponse {
	colorLookup := make(map[string]string, len(cats)*2)
	canonicalNameLookup := make(map[string]string, len(cats)*2)
	for _, c := range cats {
		typeKey := categoryKey(c.Type, c.Name)
		colorLookup[typeKey] = c.ColorCode
		canonicalNameLookup[typeKey] = c.Name

		nameKey := strings.ToLower(strings.TrimSpace(c.Name))
		if _, exists := colorLookup[nameKey]; !exists {
			colorLookup[nameKey] = c.ColorCode
			canonicalNameLookup[nameKey] = c.Name
		}
	}

	yearSet := map[int]struct{}{
		year:       {},
		now.Year(): {},
	}

	var monthlyIncome [12]float64
	var monthlyExpense [12]float64
	var monthlyInvestment [12]float64
	var monthlyDebtIn [12]float64
	var monthlyDebtOut [12]float64

	allMonths := make(map[string]*ymTotals)
	hasEarliest := false
	earliestYear, earliestMonthIdx := now.Year(), int(now.Month())-1

	pivotData := make(map[category.TransactionType]map[string]*PivotCategoryRow)
	for _, grp := range typeGroupOrder {
		pivotData[grp.Type] = make(map[string]*PivotCategoryRow)
	}
	for _, c := range cats {
		grpMap, ok := pivotData[c.Type]
		if !ok {
			continue
		}
		lowerName := strings.ToLower(strings.TrimSpace(c.Name))
		if lowerName == "" {
			continue
		}
		if _, exists := grpMap[lowerName]; !exists {
			grpMap[lowerName] = &PivotCategoryRow{
				Category:  c.Name,
				ColorCode: c.ColorCode,
			}
		}
	}

	expenseByCat := make(map[string]*ExpenseSlice)
	var currentMonthExpense, currentMonthNetIncome float64
	previousMonth := prevMonthYYYYMM(selectedMonth)
	var previousMonthExpense float64

	for _, tx := range txs {
		txType := tx.Type
		if txType == "" {
			txType = category.TypeExpense
		}

		txYear, txMonthIdx, ok := parseYearMonth(tx.Date)
		if ok {
			yearSet[txYear] = struct{}{}
			if !hasEarliest || txYear < earliestYear || (txYear == earliestYear && txMonthIdx < earliestMonthIdx) {
				hasEarliest = true
				earliestYear = txYear
				earliestMonthIdx = txMonthIdx
			}

			ymKey := fmt.Sprintf("%04d-%02d", txYear, txMonthIdx+1)
			bucket, exists := allMonths[ymKey]
			if !exists {
				bucket = &ymTotals{}
				allMonths[ymKey] = bucket
			}
			switch txType {
			case category.TypeIncome:
				bucket.income += tx.Amount
			case category.TypeExpense:
				bucket.expense += tx.Amount
			case category.TypeInvestment:
				bucket.investment += tx.Amount
			case category.TypeDebtIn:
				bucket.debtIn += tx.Amount
			case category.TypeDebtOut:
				bucket.debtOut += tx.Amount
			}
		}

		if ok && txYear == year {
			switch txType {
			case category.TypeIncome:
				monthlyIncome[txMonthIdx] += tx.Amount
			case category.TypeExpense:
				monthlyExpense[txMonthIdx] += tx.Amount
			case category.TypeInvestment:
				monthlyInvestment[txMonthIdx] += tx.Amount
			case category.TypeDebtIn:
				monthlyDebtIn[txMonthIdx] += tx.Amount
			case category.TypeDebtOut:
				monthlyDebtOut[txMonthIdx] += tx.Amount
			}

			if grpMap, hasGroup := pivotData[txType]; hasGroup {
				rawName := strings.TrimSpace(tx.Category)
				if rawName == "" {
					rawName = "Other"
				}
				lowerName := strings.ToLower(rawName)
				row, exists := grpMap[lowerName]
				if !exists {
					displayName := canonicalNameLookup[categoryKey(txType, rawName)]
					if displayName == "" {
						displayName = rawName
					}
					color := colorLookup[categoryKey(txType, rawName)]
					if color == "" {
						color = colorLookup[lowerName]
					}
					if color == "" {
						color = "#64748b"
					}
					row = &PivotCategoryRow{
						Category:  displayName,
						ColorCode: color,
					}
					grpMap[lowerName] = row
				}
				row.MonthlyAmounts[txMonthIdx] += tx.Amount
				row.YearTotal += tx.Amount
			}
		}

		if strings.HasPrefix(tx.Date, selectedMonth) {
			switch txType {
			case category.TypeIncome:
				currentMonthNetIncome += tx.Amount
			case category.TypeExpense:
				currentMonthExpense += tx.Amount
				rawName := strings.TrimSpace(tx.Category)
				if rawName == "" {
					rawName = "Other"
				}
				lowerName := strings.ToLower(rawName)
				slice, exists := expenseByCat[lowerName]
				if !exists {
					displayName := canonicalNameLookup[categoryKey(category.TypeExpense, rawName)]
					if displayName == "" {
						displayName = rawName
					}
					color := colorLookup[categoryKey(category.TypeExpense, rawName)]
					if color == "" {
						color = colorLookup[lowerName]
					}
					if color == "" {
						color = "#64748b"
					}
					slice = &ExpenseSlice{
						Category:  displayName,
						ColorCode: color,
					}
					expenseByCat[lowerName] = slice
				}
				slice.Amount += tx.Amount
			}
		} else if previousMonth != "" && strings.HasPrefix(tx.Date, previousMonth) {
			if txType == category.TypeExpense {
				previousMonthExpense += tx.Amount
			}
		}
	}

	// Walk chronologically from earliest month (or current month if no transactions) through Dec of target year
	// and selectedMonth (in case selectedMonth is in another year) to carry Saldo -> Saldo Last Month.
	endWalkYear := year
	if selY, _, ok := parseYearMonth(selectedMonth); ok && selY > endWalkYear {
		endWalkYear = selY
	}
	openingByYM := make(map[string]float64)
	closingByYM := make(map[string]float64)

	if earliestYear < endWalkYear || (earliestYear == endWalkYear) {
		y, m := earliestYear, earliestMonthIdx
		prevClosing := initialBalance
		for y < endWalkYear || (y == endWalkYear && m < 12) {
			ymKey := fmt.Sprintf("%04d-%02d", y, m+1)
			opening := prevClosing
			var t ymTotals
			if b, ok := allMonths[ymKey]; ok {
				t = *b
			}
			netCash := (t.income + t.debtIn) - (t.expense + t.investment + t.debtOut)
			closing := opening + netCash

			openingByYM[ymKey] = opening
			closingByYM[ymKey] = closing
			prevClosing = closing

			m++
			if m == 12 {
				m = 0
				y++
			}
		}
	}

	availableYears := make([]int, 0, len(yearSet))
	for y := range yearSet {
		availableYears = append(availableYears, y)
	}
	sort.Sort(sort.Reverse(sort.IntSlice(availableYears)))

	var saldoLastMonthMonthly [12]float64
	var netIncomeMonthly [12]float64
	var totalIncomeMonthly [12]float64
	var surplusDeficitMonthly [12]float64
	var expenseIncomePctMonthly [12]*float64
	var grandMonthly [12]float64
	var saldoMonthly [12]float64

	var netIncomeYear, totalExpensesYear, surplusDeficitYear, grandYear float64
	lineSeries := make([]MonthlyLinePoint, 12)

	for i := 0; i < 12; i++ {
		ymKey := fmt.Sprintf("%04d-%02d", year, i+1)
		saldoLast := openingByYM[ymKey]
		netInc := monthlyIncome[i]
		totInc := netInc + saldoLast
		exp := monthlyExpense[i]
		inv := monthlyInvestment[i]
		debtIn := monthlyDebtIn[i]
		debtOut := monthlyDebtOut[i]

		surplus := netInc - exp
		netCash := (netInc + debtIn) - (exp + inv + debtOut)
		saldo := saldoLast + netCash

		saldoLastMonthMonthly[i] = round2(saldoLast)
		netIncomeMonthly[i] = round2(netInc)
		totalIncomeMonthly[i] = round2(totInc)
		surplusDeficitMonthly[i] = round2(surplus)
		grandMonthly[i] = round2(netCash)
		saldoMonthly[i] = round2(saldo)

		if netInc > 0 {
			pct := round2((exp / netInc) * 100.0)
			expenseIncomePctMonthly[i] = &pct
		}

		netIncomeYear += netInc
		totalExpensesYear += exp
		surplusDeficitYear += surplus
		grandYear += netCash

		lineSeries[i] = MonthlyLinePoint{
			Month:              i + 1,
			Label:              monthLabels[i],
			TotalIncome:        round2(totInc),
			TotalExpenses:      round2(exp),
			NetIncome:          round2(netInc),
			CashSurplusDeficit: round2(surplus),
		}
	}

	var yearOpeningBalance, yearClosingBalance float64
	if earliestYear < year {
		yearOpeningBalance = saldoLastMonthMonthly[0]
		yearClosingBalance = saldoMonthly[11]
	} else if earliestYear == year {
		yearOpeningBalance = saldoLastMonthMonthly[earliestMonthIdx]
		yearClosingBalance = saldoMonthly[11]
	}
	totalIncomeYear := round2(netIncomeYear + yearOpeningBalance)

	var expenseIncomePctYear *float64
	if netIncomeYear > 0 {
		pct := round2((totalExpensesYear / netIncomeYear) * 100.0)
		expenseIncomePctYear = &pct
	}

	donutItems := make([]ExpenseSlice, 0, len(expenseByCat))
	for _, s := range expenseByCat {
		if currentMonthExpense > 0 {
			s.Percentage = round2((s.Amount / currentMonthExpense) * 100.0)
		}
		s.Amount = round2(s.Amount)
		donutItems = append(donutItems, *s)
	}
	sort.Slice(donutItems, func(i, j int) bool {
		if donutItems[i].Amount != donutItems[j].Amount {
			return donutItems[i].Amount > donutItems[j].Amount
		}
		return donutItems[i].Category < donutItems[j].Category
	})

	pivotGroups := make([]PivotTypeGroup, 0, len(typeGroupOrder))
	for _, grp := range typeGroupOrder {
		grpMap := pivotData[grp.Type]
		rows := make([]PivotCategoryRow, 0, len(grpMap))
		var grpMonthly [12]float64
		var grpTotal float64

		for _, r := range grpMap {
			for m := 0; m < 12; m++ {
				grpMonthly[m] += r.MonthlyAmounts[m]
			}
			grpTotal += r.YearTotal
			rows = append(rows, *r)
		}

		sort.Slice(rows, func(i, j int) bool {
			if rows[i].YearTotal != rows[j].YearTotal {
				return rows[i].YearTotal > rows[j].YearTotal
			}
			return rows[i].Category < rows[j].Category
		})

		if grp.Type == category.TypeIncome {
			// Baris Income utama = Net Income murni tahun terpilih; carry-over
			// saldo tampil terpisah lewat baris Saldo Last Month (Total Income
			// tetap tersedia sebagai subtotal dan metrik grafik tren).
			grpTotal = 0
			for m := 0; m < 12; m++ {
				grpMonthly[m] = netIncomeMonthly[m]
				grpTotal += netIncomeMonthly[m]
			}
		}
		if grp.Type == category.TypeDebtIn || grp.Type == category.TypeDebtOut || grp.Type == category.TypeInvestment {
			// Subtotal hutang/piutang/investment = posisi kumulatif sejak transaksi pertama
			// (termasuk tahun sebelumnya), bukan hanya transaksi tahun terpilih.
			var prior float64
			for ymKey, t := range allMonths {
				ymYear, _, ok := parseYearMonth(ymKey)
				if !ok {
					continue
				}
				if ymYear < year {
					switch grp.Type {
					case category.TypeDebtIn:
						prior += t.debtIn
					case category.TypeDebtOut:
						prior += t.debtOut
					case category.TypeInvestment:
						prior += t.investment
					}
				}
			}
			running := prior
			for m := 0; m < 12; m++ {
				running += grpMonthly[m]
				grpMonthly[m] = running
			}
			grpTotal = running
		}

		pivotGroups = append(pivotGroups, PivotTypeGroup{
			Type:          grp.Type,
			Label:         grp.Label,
			TotalLabel:    grp.TotalLabel,
			MonthlyTotals: grpMonthly,
			YearTotal:     round2(grpTotal),
			Categories:    rows,
		})
	}

	selectedOpening := openingByYM[selectedMonth]
	insights := buildSmartInsights(
		selectedMonth,
		previousMonth,
		donutItems,
		currentMonthExpense,
		previousMonthExpense,
		currentMonthNetIncome,
		currentMonthNetIncome+selectedOpening,
	)

	return AnalyticsResponse{
		Year:           year,
		Month:          selectedMonth,
		AvailableYears: availableYears,
		LineSeries:     lineSeries,
		ExpenseDonut: ExpenseDonut{
			Month:        selectedMonth,
			TotalExpense: round2(currentMonthExpense),
			Items:        donutItems,
		},
		PivotTable: PivotTable{
			Year:                    year,
			Months:                  monthLabels,
			InitialBalance:          round2(initialBalance),
			SaldoLastMonthMonthly:   saldoLastMonthMonthly,
			SaldoLastMonthYear:      round2(yearOpeningBalance),
			NetIncomeMonthly:        netIncomeMonthly,
			NetIncomeYear:           round2(netIncomeYear),
			TotalIncomeMonthly:      totalIncomeMonthly,
			TotalIncomeYear:         totalIncomeYear,
			Groups:                  pivotGroups,
			SurplusDeficitMonthly:   surplusDeficitMonthly,
			SurplusDeficitYear:      round2(surplusDeficitYear),
			ExpenseIncomePctMonthly: expenseIncomePctMonthly,
			ExpenseIncomePctYear:    expenseIncomePctYear,
			GrandMonthlyCashflow:    grandMonthly,
			GrandYearCashflow:       round2(grandYear),
			SaldoMonthly:            saldoMonthly,
			SaldoYear:               round2(yearClosingBalance),
		},
		Insights: insights,
	}
}

func buildSmartInsights(
	selectedMonth string,
	previousMonth string,
	donutItems []ExpenseSlice,
	currentExpense float64,
	previousExpense float64,
	currentNetIncome float64,
	currentTotalIncome float64,
) SmartInsights {
	ins := SmartInsights{
		Month:                   selectedMonth,
		PreviousMonth:           previousMonth,
		CurrentMonthExpense:     round2(currentExpense),
		PreviousMonthExpense:    round2(previousExpense),
		CurrentMonthIncome:      round2(currentNetIncome),
		CurrentMonthTotalIncome: round2(currentTotalIncome),
		CurrentMonthSurplus:     round2(currentNetIncome - currentExpense),
		HasIncome:               currentNetIncome > 0,
	}

	if len(donutItems) > 0 {
		ins.TopExpenseCategory = donutItems[0].Category
		ins.TopExpenseAmount = donutItems[0].Amount
		ins.TopExpensePercentage = donutItems[0].Percentage
	}

	switch {
	case previousExpense == 0 && currentExpense == 0:
		ins.ExpenseChangeDirection = "FLAT"
		ins.ExpenseChangePercentage = 0
	case previousExpense == 0 && currentExpense > 0:
		ins.ExpenseChangeDirection = "NO_PREVIOUS"
		ins.ExpenseChangePercentage = 100
	default:
		diffPct := ((currentExpense - previousExpense) / previousExpense) * 100.0
		ins.ExpenseChangePercentage = round2(math.Abs(diffPct))
		switch {
		case diffPct > 0.005:
			ins.ExpenseChangeDirection = "UP"
		case diffPct < -0.005:
			ins.ExpenseChangeDirection = "DOWN"
		default:
			ins.ExpenseChangeDirection = "FLAT"
			ins.ExpenseChangePercentage = 0
		}
	}

	if currentNetIncome > 0 {
		expPct := round2((currentExpense / currentNetIncome) * 100.0)
		ins.ExpenseToIncomePercentage = &expPct
		ins.SavingsInvestmentRatio = round2(((currentNetIncome - currentExpense) / currentNetIncome) * 100.0)
	}

	return ins
}

func parseYearMonth(dateStr string) (int, int, bool) {
	if len(dateStr) < 7 {
		return 0, 0, false
	}
	t, err := time.Parse("2006-01", dateStr[:7])
	if err != nil {
		return 0, 0, false
	}
	return t.Year(), int(t.Month()) - 1, true
}

func prevMonthYYYYMM(monthStr string) string {
	t, err := time.Parse("2006-01", monthStr)
	if err != nil {
		return ""
	}
	return t.AddDate(0, -1, 0).Format("2006-01")
}

func categoryKey(t category.TransactionType, name string) string {
	return string(t) + "::" + strings.ToLower(strings.TrimSpace(name))
}

func round2(v float64) float64 {
	return math.Round(v*100.0) / 100.0
}
