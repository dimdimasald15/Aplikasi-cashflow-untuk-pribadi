package dashboard

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"cashflow-backend/internal/category"

	"github.com/jackc/pgx/v5/pgxpool"
)

// AnalyticsStore computes aggregated dashboard analytics directly in the database.
type AnalyticsStore interface {
	ComputeForUser(
		ctx context.Context,
		userID string,
		cats []category.Category,
		year int,
		selectedMonth string,
		now time.Time,
		initialBalance float64,
	) (AnalyticsResponse, error)
}

// PostgresAnalyticsStore executes optimized SQL aggregations (SUM, GROUP BY, DATE_TRUNC) on PostgreSQL.
type PostgresAnalyticsStore struct {
	pool *pgxpool.Pool
}

// NewPostgresAnalyticsStore creates a PostgreSQL-backed dashboard analytics store.
func NewPostgresAnalyticsStore(pool *pgxpool.Pool) *PostgresAnalyticsStore {
	return &PostgresAnalyticsStore{pool: pool}
}

// ComputeForUser aggregates monthly cashflow series, annual pivot table, monthly expense donut,
// and smart insights using SQL SUM, GROUP BY, and DATE_TRUNC queries.
func (s *PostgresAnalyticsStore) ComputeForUser(
	ctx context.Context,
	userID string,
	cats []category.Category,
	year int,
	selectedMonth string,
	now time.Time,
	initialBalance float64,
) (AnalyticsResponse, error) {
	if s == nil || s.pool == nil {
		return AnalyticsResponse{}, fmt.Errorf("postgresql pool is not initialized")
	}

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

	previousMonth := prevMonthYYYYMM(selectedMonth)
	var currentMonthExpense, currentMonthNetIncome, previousMonthExpense float64

	// 1) Aggregated monthly totals across all recorded months via DATE_TRUNC + SUM + GROUP BY.
	monthRows, err := s.pool.Query(ctx, `
		SELECT DATE_TRUNC('month', transaction_date)::date AS month_start,
		       type,
		       COALESCE(SUM(amount), 0)::bigint AS total_amount
		FROM transactions
		WHERE user_id = $1
		GROUP BY 1, 2
		ORDER BY 1 ASC
	`, userID)
	if err != nil {
		return AnalyticsResponse{}, fmt.Errorf("failed to aggregate monthly cashflow totals: %w", err)
	}
	defer monthRows.Close()

	for monthRows.Next() {
		var monthStart time.Time
		var rawType string
		var totalInt int64
		if scanErr := monthRows.Scan(&monthStart, &rawType, &totalInt); scanErr != nil {
			return AnalyticsResponse{}, fmt.Errorf("failed scanning monthly aggregation row: %w", scanErr)
		}

		txType := category.TransactionType(rawType)
		if txType == "" {
			txType = category.TypeExpense
		}
		total := float64(totalInt)
		txYear := monthStart.Year()
		txMonthIdx := int(monthStart.Month()) - 1
		ymKey := monthStart.Format("2006-01")

		yearSet[txYear] = struct{}{}
		if !hasEarliest || txYear < earliestYear || (txYear == earliestYear && txMonthIdx < earliestMonthIdx) {
			hasEarliest = true
			earliestYear = txYear
			earliestMonthIdx = txMonthIdx
		}

		bucket, exists := allMonths[ymKey]
		if !exists {
			bucket = &ymTotals{}
			allMonths[ymKey] = bucket
		}
		switch txType {
		case category.TypeIncome:
			bucket.income += total
		case category.TypeExpense:
			bucket.expense += total
		case category.TypeInvestment:
			bucket.investment += total
		case category.TypeDebtIn:
			bucket.debtIn += total
		case category.TypeDebtOut:
			bucket.debtOut += total
		}

		if txYear == year {
			switch txType {
			case category.TypeIncome:
				monthlyIncome[txMonthIdx] += total
			case category.TypeExpense:
				monthlyExpense[txMonthIdx] += total
			case category.TypeInvestment:
				monthlyInvestment[txMonthIdx] += total
			case category.TypeDebtIn:
				monthlyDebtIn[txMonthIdx] += total
			case category.TypeDebtOut:
				monthlyDebtOut[txMonthIdx] += total
			}
		}

		if ymKey == selectedMonth {
			if txType == category.TypeIncome {
				currentMonthNetIncome += total
			} else if txType == category.TypeExpense {
				currentMonthExpense += total
			}
		} else if previousMonth != "" && ymKey == previousMonth {
			if txType == category.TypeExpense {
				previousMonthExpense += total
			}
		}
	}
	if rowsErr := monthRows.Err(); rowsErr != nil {
		return AnalyticsResponse{}, fmt.Errorf("failed iterating monthly aggregation rows: %w", rowsErr)
	}

	// 2) Pivot category breakdown for the selected year via EXTRACT(MONTH) + SUM + GROUP BY.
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

	yearStart := fmt.Sprintf("%04d-01-01", year)
	nextYearStart := fmt.Sprintf("%04d-01-01", year+1)
	pivotRows, err := s.pool.Query(ctx, `
		SELECT EXTRACT(MONTH FROM transaction_date)::int AS month_num,
		       type,
		       category,
		       COALESCE(SUM(amount), 0)::bigint AS total_amount
		FROM transactions
		WHERE user_id = $1
		  AND transaction_date >= $2::date
		  AND transaction_date < $3::date
		GROUP BY 1, 2, 3
	`, userID, yearStart, nextYearStart)
	if err != nil {
		return AnalyticsResponse{}, fmt.Errorf("failed to aggregate pivot table for year %d: %w", year, err)
	}
	defer pivotRows.Close()

	for pivotRows.Next() {
		var monthNum int
		var rawType, rawCat string
		var totalInt int64
		if scanErr := pivotRows.Scan(&monthNum, &rawType, &rawCat, &totalInt); scanErr != nil {
			return AnalyticsResponse{}, fmt.Errorf("failed scanning pivot row: %w", scanErr)
		}
		if monthNum < 1 || monthNum > 12 {
			continue
		}
		txType := category.TransactionType(rawType)
		grpMap, hasGroup := pivotData[txType]
		if !hasGroup {
			continue
		}
		rawName := strings.TrimSpace(rawCat)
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
		val := float64(totalInt)
		row.MonthlyAmounts[monthNum-1] += val
		row.YearTotal += val
	}
	if rowsErr := pivotRows.Err(); rowsErr != nil {
		return AnalyticsResponse{}, fmt.Errorf("failed iterating pivot rows: %w", rowsErr)
	}

	// 3) Expense donut breakdown for selectedMonth via SUM + GROUP BY.
	monthStartDate := selectedMonth + "-01"
	donutRows, err := s.pool.Query(ctx, `
		SELECT category,
		       COALESCE(SUM(amount), 0)::bigint AS total_amount
		FROM transactions
		WHERE user_id = $1
		  AND type = 'EXPENSE'
		  AND transaction_date >= $2::date
		  AND transaction_date < ($2::date + INTERVAL '1 month')
		GROUP BY 1
		ORDER BY 2 DESC, 1 ASC
	`, userID, monthStartDate)
	if err != nil {
		return AnalyticsResponse{}, fmt.Errorf("failed to aggregate expense donut for %s: %w", selectedMonth, err)
	}
	defer donutRows.Close()

	expenseByCat := make(map[string]*ExpenseSlice)
	for donutRows.Next() {
		var rawCat string
		var totalInt int64
		if scanErr := donutRows.Scan(&rawCat, &totalInt); scanErr != nil {
			return AnalyticsResponse{}, fmt.Errorf("failed scanning donut row: %w", scanErr)
		}
		rawName := strings.TrimSpace(rawCat)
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
		slice.Amount += float64(totalInt)
	}
	if rowsErr := donutRows.Err(); rowsErr != nil {
		return AnalyticsResponse{}, fmt.Errorf("failed iterating donut rows: %w", rowsErr)
	}

	// Carry Saldo -> Saldo Last Month chronologically across all recorded months.
	endWalkYear := year
	if selY, _, ok := parseYearMonth(selectedMonth); ok && selY > endWalkYear {
		endWalkYear = selY
	}
	openingByYM := make(map[string]float64)
	closingByYM := make(map[string]float64)

	if earliestYear <= endWalkYear {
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
	for _, slice := range expenseByCat {
		if currentMonthExpense > 0 {
			slice.Percentage = round2((slice.Amount / currentMonthExpense) * 100.0)
		}
		slice.Amount = round2(slice.Amount)
		donutItems = append(donutItems, *slice)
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
	}, nil
}
