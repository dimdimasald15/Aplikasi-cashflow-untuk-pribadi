package decision

import (
	"fmt"
	"math"
	"strings"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/transaction"
)

const (
	DecisionBuy  = "BELI"
	DecisionHold = "HOLD DULU"

	weightPriceVsFCF = 0.35
	weightInvestment = 0.25
	weightUrgency    = 0.20
	weightCashBuffer = 0.20

	buyThreshold = 70.0
)

// EvaluateInput represents the request payload for tertiary item purchase evaluation.
type EvaluateInput struct {
	ItemName     string  `json:"item_name"`
	ItemPrice    float64 `json:"item_price"`
	UrgencyLevel int     `json:"urgency_level"`
}

// ValidationError marks invalid client inputs so the handler returns HTTP 400.
type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string {
	return e.Message
}

// CashflowMetrics summarizes cumulative cash balance and current-month metrics.
type CashflowMetrics struct {
	Month             string  `json:"month"`
	CashBalance       float64 `json:"cash_balance"`
	MonthlyIncome     float64 `json:"monthly_income"`
	MonthlyExpenses   float64 `json:"monthly_expenses"`
	MonthlyInvestment float64 `json:"monthly_investment"`
	MonthlyDebtIn     float64 `json:"monthly_debt_in"`
	MonthlyDebtOut    float64 `json:"monthly_debt_out"`
	FreeCashflow      float64 `json:"free_cashflow"`
	DebtToIncomeRatio float64 `json:"debt_to_income_ratio"`
}

// IndicatorScore details one weighted criterion in the SPK evaluation.
type IndicatorScore struct {
	Key           string  `json:"key"`
	Label         string  `json:"label"`
	Weight        float64 `json:"weight"`
	RawScore      float64 `json:"raw_score"`
	WeightedScore float64 `json:"weighted_score"`
	Detail        string  `json:"detail"`
}

// EvaluateResult holds the full SPK recommendation, metrics, indicator scores, and reasons.
type EvaluateResult struct {
	ItemName         string           `json:"item_name"`
	ItemPrice        float64          `json:"item_price"`
	UrgencyLevel     int              `json:"urgency_level"`
	Decision         string           `json:"decision"`
	TotalScore       float64          `json:"total_score"`
	HardRulePassed   bool             `json:"hard_rule_passed"`
	HardRuleFailures []string         `json:"hard_rule_failures"`
	Indicators       []IndicatorScore `json:"indicators"`
	Metrics          CashflowMetrics  `json:"metrics"`
	Reasons          []string         `json:"reasons"`
}

// ValidateInput checks item_name, item_price, and urgency_level boundaries.
func ValidateInput(in EvaluateInput) (EvaluateInput, error) {
	name := strings.TrimSpace(in.ItemName)
	if name == "" {
		return EvaluateInput{}, &ValidationError{Message: "item_name is required"}
	}
	if len(name) > 120 {
		return EvaluateInput{}, &ValidationError{Message: "item_name must not exceed 120 characters"}
	}
	if math.IsNaN(in.ItemPrice) || math.IsInf(in.ItemPrice, 0) || in.ItemPrice <= 0 {
		return EvaluateInput{}, &ValidationError{Message: "item_price must be greater than 0"}
	}
	if in.UrgencyLevel < 1 || in.UrgencyLevel > 5 {
		return EvaluateInput{}, &ValidationError{Message: "urgency_level must be between 1 and 5"}
	}

	return EvaluateInput{
		ItemName:     name,
		ItemPrice:    in.ItemPrice,
		UrgencyLevel: in.UrgencyLevel,
	}, nil
}

// Evaluate runs Hard Rules and Weighted Scoring on user transactions for referenceMonth (YYYY-MM).
func Evaluate(in EvaluateInput, txs []transaction.Transaction, referenceMonth string) EvaluateResult {
	return EvaluateWithInitialBalance(in, txs, referenceMonth, 0)
}

// EvaluateWithInitialBalance runs Hard Rules and Weighted Scoring including user's initial_balance in CashBalance.
func EvaluateWithInitialBalance(in EvaluateInput, txs []transaction.Transaction, referenceMonth string, initialBalance float64) EvaluateResult {
	metrics := computeMetrics(txs, referenceMonth, initialBalance)

	hardFailures := make([]string, 0)
	if metrics.CashBalance < in.ItemPrice {
		hardFailures = append(hardFailures, fmt.Sprintf(
			"Saldo kas saat ini (%s) lebih kecil dari harga barang (%s).",
			formatIDR(metrics.CashBalance), formatIDR(in.ItemPrice),
		))
	}
	if metrics.FreeCashflow <= 0 {
		hardFailures = append(hardFailures, fmt.Sprintf(
			"Free cashflow bulan %s tidak positif (%s).",
			referenceMonth, formatIDR(metrics.FreeCashflow),
		))
	}

	debtExceeded := (metrics.MonthlyIncome == 0 && metrics.MonthlyDebtIn > 0) ||
		(metrics.MonthlyIncome > 0 && metrics.MonthlyDebtIn > 0.30*metrics.MonthlyIncome)
	if debtExceeded && in.UrgencyLevel <= 3 {
		hardFailures = append(hardFailures, fmt.Sprintf(
			"Hutang aktif bulan ini (%s) melebihi 30%% pemasukan (%s) dengan tingkat urgensi %d/5.",
			formatIDR(metrics.MonthlyDebtIn), formatIDR(metrics.MonthlyIncome), in.UrgencyLevel,
		))
	}

	// 1. Price vs Free Cashflow (35%)
	priceScore := 0.0
	priceDetail := "Free cashflow tidak mencukupi (<= 0)."
	if metrics.FreeCashflow > 0 {
		ratio := in.ItemPrice / metrics.FreeCashflow
		priceScore = clamp((1.0-ratio)*100.0, 0, 100)
		priceDetail = fmt.Sprintf("Harga barang setara %.1f%% dari free cashflow bulan ini.", ratio*100.0)
	}

	// 2. Savings / Investment Ratio (25%) — target >= 20% of monthly income gets 100
	investScore := 0.0
	investDetail := "Belum ada pemasukan atau alokasi investasi bulan ini."
	if metrics.MonthlyIncome > 0 {
		investRatio := metrics.MonthlyInvestment / metrics.MonthlyIncome
		investScore = clamp((investRatio/0.20)*100.0, 0, 100)
		investDetail = fmt.Sprintf("Rasio investasi bulan ini %.1f%% dari pemasukan (target sehat >= 20%%).", investRatio*100.0)
	}

	// 3. Urgency Level (20%)
	urgencyScore := clamp((float64(in.UrgencyLevel)/5.0)*100.0, 0, 100)
	urgencyDetail := fmt.Sprintf("Tingkat urgensi dipilih pada level %d dari 5.", in.UrgencyLevel)

	// 4. Remaining Cash Buffer after purchase (20%)
	bufferScore := 0.0
	bufferDetail := "Saldo kas akan habis atau minus setelah pembelian."
	if metrics.CashBalance > 0 && metrics.CashBalance >= in.ItemPrice {
		remaining := metrics.CashBalance - in.ItemPrice
		bufferRatio := remaining / metrics.CashBalance
		bufferScore = clamp(bufferRatio*100.0, 0, 100)
		bufferDetail = fmt.Sprintf("Sisa saldo kas setelah membeli: %s (%.1f%% dari saldo awal).", formatIDR(remaining), bufferRatio*100.0)
	}

	indicators := []IndicatorScore{
		{
			Key:           "price_vs_free_cashflow",
			Label:         "Rasio Harga vs Free Cashflow",
			Weight:        weightPriceVsFCF,
			RawScore:      round2(priceScore),
			WeightedScore: round2(priceScore * weightPriceVsFCF),
			Detail:        priceDetail,
		},
		{
			Key:           "investment_ratio",
			Label:         "Rasio Tabungan / Investasi",
			Weight:        weightInvestment,
			RawScore:      round2(investScore),
			WeightedScore: round2(investScore * weightInvestment),
			Detail:        investDetail,
		},
		{
			Key:           "urgency",
			Label:         "Tingkat Urgensi",
			Weight:        weightUrgency,
			RawScore:      round2(urgencyScore),
			WeightedScore: round2(urgencyScore * weightUrgency),
			Detail:        urgencyDetail,
		},
		{
			Key:           "cash_buffer",
			Label:         "Buffer Sisa Kas",
			Weight:        weightCashBuffer,
			RawScore:      round2(bufferScore),
			WeightedScore: round2(bufferScore * weightCashBuffer),
			Detail:        bufferDetail,
		},
	}

	totalScore := round2(
		priceScore*weightPriceVsFCF +
			investScore*weightInvestment +
			urgencyScore*weightUrgency +
			bufferScore*weightCashBuffer,
	)

	hardPassed := len(hardFailures) == 0
	decisionLabel := DecisionHold
	if hardPassed && totalScore >= buyThreshold {
		decisionLabel = DecisionBuy
	}

	reasons := buildReasons(in, decisionLabel, totalScore, hardFailures, indicators, metrics)

	return EvaluateResult{
		ItemName:         in.ItemName,
		ItemPrice:        in.ItemPrice,
		UrgencyLevel:     in.UrgencyLevel,
		Decision:         decisionLabel,
		TotalScore:       totalScore,
		HardRulePassed:   hardPassed,
		HardRuleFailures: hardFailures,
		Indicators:       indicators,
		Metrics:          metrics,
		Reasons:          reasons,
	}
}

func computeMetrics(txs []transaction.Transaction, referenceMonth string, initialBalance float64) CashflowMetrics {
	m := CashflowMetrics{
		Month:       referenceMonth,
		CashBalance: initialBalance,
	}

	for _, tx := range txs {
		txType := tx.Type
		if txType == "" {
			txType = category.TypeExpense
		}

		switch txType {
		case category.TypeIncome, category.TypeDebtIn:
			m.CashBalance += tx.Amount
		case category.TypeExpense, category.TypeInvestment, category.TypeDebtOut:
			m.CashBalance -= tx.Amount
		}

		if !strings.HasPrefix(tx.Date, referenceMonth) {
			continue
		}

		switch txType {
		case category.TypeIncome:
			m.MonthlyIncome += tx.Amount
		case category.TypeExpense:
			m.MonthlyExpenses += tx.Amount
		case category.TypeInvestment:
			m.MonthlyInvestment += tx.Amount
		case category.TypeDebtIn:
			m.MonthlyDebtIn += tx.Amount
		case category.TypeDebtOut:
			m.MonthlyDebtOut += tx.Amount
		}
	}

	m.FreeCashflow = m.MonthlyIncome - m.MonthlyExpenses - m.MonthlyInvestment - m.MonthlyDebtOut
	if m.MonthlyIncome > 0 {
		m.DebtToIncomeRatio = round2((m.MonthlyDebtIn / m.MonthlyIncome) * 100.0)
	} else if m.MonthlyDebtIn > 0 {
		m.DebtToIncomeRatio = 100.0
	}
	return m
}

func buildReasons(
	in EvaluateInput,
	decisionLabel string,
	totalScore float64,
	hardFailures []string,
	indicators []IndicatorScore,
	metrics CashflowMetrics,
) []string {
	reasons := make([]string, 0, len(hardFailures)+3)

	if len(hardFailures) > 0 {
		reasons = append(reasons, fmt.Sprintf(
			"Pembelian %s ditahan otomatis karena melanggar aturan batas aman keuangan (Hard Rule):",
			in.ItemName,
		))
		reasons = append(reasons, hardFailures...)
		return reasons
	}

	if decisionLabel == DecisionBuy {
		reasons = append(reasons, fmt.Sprintf(
			"Skor kelayakan %.1f/100 (>= 70) dan seluruh batas aman terpenuhi, sehingga %s layak dibeli bulan ini.",
			totalScore, in.ItemName,
		))
	} else {
		reasons = append(reasons, fmt.Sprintf(
			"Meskipun lolos batas aman (Hard Rules), skor kelayakan %.1f/100 masih di bawah ambang 70 sehingga disarankan menunda pembelian %s.",
			totalScore, in.ItemName,
		))
	}

	if metrics.FreeCashflow > 0 && in.ItemPrice > 0.5*metrics.FreeCashflow {
		reasons = append(reasons, fmt.Sprintf(
			"Harga barang menyerap %.1f%% dari free cashflow bulan ini (%s).",
			(in.ItemPrice/metrics.FreeCashflow)*100.0, formatIDR(metrics.FreeCashflow),
		))
	}
	if metrics.MonthlyIncome > 0 && metrics.MonthlyInvestment/metrics.MonthlyIncome < 0.10 {
		reasons = append(reasons, "Alokasi investasi bulan ini masih di bawah 10% pemasukan; pertimbangkan memperkuat pos investasi sebelum belanja tersier.")
	}
	if len(indicators) >= 4 && indicators[3].RawScore >= 70 {
		reasons = append(reasons, indicators[3].Detail)
	}

	return reasons
}

func clamp(v, minVal, maxVal float64) float64 {
	if v < minVal {
		return minVal
	}
	if v > maxVal {
		return maxVal
	}
	return v
}

func round2(v float64) float64 {
	return math.Round(v*100.0) / 100.0
}

func formatIDR(amount float64) string {
	neg := amount < 0
	absVal := math.Round(math.Abs(amount))
	raw := fmt.Sprintf("%.0f", absVal)

	n := len(raw)
	if n <= 3 {
		if neg {
			return "-Rp" + raw
		}
		return "Rp" + raw
	}

	var b strings.Builder
	if neg {
		b.WriteString("-Rp")
	} else {
		b.WriteString("Rp")
	}
	rem := n % 3
	if rem == 0 {
		rem = 3
	}
	b.WriteString(raw[:rem])
	for i := rem; i < n; i += 3 {
		b.WriteByte('.')
		b.WriteString(raw[i : i+3])
	}
	return b.String()
}
