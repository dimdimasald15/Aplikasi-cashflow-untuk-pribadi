package transaction

import (
	"errors"
	"fmt"
	"math"
	"net/url"
	"regexp"
	"strings"
	"time"

	"cashflow-backend/internal/category"
)

var (
	ErrNotFound                 = errors.New("transaction not found")
	ErrForbidden                = errors.New("forbidden access to transaction")
	ErrReceiptAlreadySaved      = errors.New("receipt already has transactions")
	ErrReceiptCategoriesChanged = errors.New("receipt categories have changed")
)

// Transaction represents a cashflow transaction record stored in PostgreSQL.
type Transaction struct {
	ID                  string                   `json:"id"`
	UserID              string                   `json:"user_id"`
	Type                category.TransactionType `json:"type"`
	Amount              float64                  `json:"amount"`
	Category            string                   `json:"category"`
	Date                string                   `json:"date"`
	Week                int                      `json:"week"`
	Notes               string                   `json:"notes,omitempty"`
	SourceImageURL      string                   `json:"source_image_url,omitempty"`
	ReceiptMerchantName string                   `json:"receipt_merchant_name,omitempty"`
	ReceiptTimestamp    string                   `json:"receipt_timestamp,omitempty"`
	OCRConfidenceScore  *float64                 `json:"ocr_confidence_score,omitempty"`
	CreatedAt           time.Time                `json:"created_at"`
}

// CreateInput holds validated payload fields for creating or updating a transaction.
type CreateInput struct {
	Type               category.TransactionType `json:"type"`
	Amount             float64                  `json:"amount"`
	Category           string                   `json:"category"`
	Date               string                   `json:"date"`
	Week               int                      `json:"week"`
	Notes              string                   `json:"notes"`
	SourceImageURL     string                   `json:"source_image_url"`
	OCRConfidenceScore *float64                 `json:"ocr_confidence_score"`
}

// ListFilter defines optional query parameters when listing user transactions.
type ListFilter struct {
	Month     string
	Type      category.TransactionType
	Category  string
	ReceiptID string
}

// ValidationError marks client-side input mistakes so handlers return HTTP 400.
type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string {
	return e.Message
}

// ComputeWeekOfMonth calculates week index (1..5) using ceil(dayOfMonth / 7).
func ComputeWeekOfMonth(dateStr string) int {
	t, err := time.Parse("2006-01-02", dateStr)
	if err != nil {
		return 1
	}
	return int(math.Ceil(float64(t.Day()) / 7.0))
}

// ValidateAndNormalize checks all boundary constraints and normalizes type, category, date, week, and strings.
func ValidateAndNormalize(in CreateInput, allowedByType map[category.TransactionType][]string) (CreateInput, error) {
	txType, ok := category.ParseTransactionType(string(in.Type))
	if !ok {
		return CreateInput{}, &ValidationError{Message: "type must be one of INCOME, EXPENSE, INVESTMENT, DEBT_IN, DEBT_OUT"}
	}

	if math.IsNaN(in.Amount) || math.IsInf(in.Amount, 0) || in.Amount <= 0 {
		return CreateInput{}, &ValidationError{Message: "amount must be greater than 0"}
	}

	cat := strings.TrimSpace(in.Category)
	if cat == "" {
		return CreateInput{}, &ValidationError{Message: "category is required"}
	}
	if len(cat) > 64 {
		return CreateInput{}, &ValidationError{Message: "category must not exceed 64 characters"}
	}

	if allowedList, hasType := allowedByType[txType]; hasType && len(allowedList) > 0 {
		matched := ""
		for _, allowed := range allowedList {
			if strings.EqualFold(cat, allowed) {
				matched = allowed
				break
			}
		}
		if matched == "" {
			return CreateInput{}, &ValidationError{Message: fmt.Sprintf("category %q is not valid for type %s", cat, txType)}
		}
		cat = matched
	} else if len(allowedByType) > 0 {
		return CreateInput{}, &ValidationError{Message: fmt.Sprintf("no categories available for type %s", txType)}
	}

	normalizedDate, err := normalizeDate(in.Date)
	if err != nil {
		return CreateInput{}, &ValidationError{Message: err.Error()}
	}

	week := in.Week
	if week == 0 {
		week = ComputeWeekOfMonth(normalizedDate)
	} else if week < 1 || week > 5 {
		return CreateInput{}, &ValidationError{Message: "week must be between 1 and 5"}
	}

	notes := strings.TrimSpace(in.Notes)
	if len(notes) > 500 {
		return CreateInput{}, &ValidationError{Message: "notes must not exceed 500 characters"}
	}

	imgURL := strings.TrimSpace(in.SourceImageURL)
	if imgURL != "" {
		if len(imgURL) > 1024 {
			return CreateInput{}, &ValidationError{Message: "source_image_url must not exceed 1024 characters"}
		}
		if !isAllowedImageURL(imgURL) {
			return CreateInput{}, &ValidationError{Message: "source_image_url must use http://, https://, or gs://"}
		}
	}

	if in.OCRConfidenceScore != nil {
		score := *in.OCRConfidenceScore
		if math.IsNaN(score) || math.IsInf(score, 0) || score < 0 || score > 1 {
			return CreateInput{}, &ValidationError{Message: "ocr_confidence_score must be between 0 and 1"}
		}
	}

	return CreateInput{
		Type:               txType,
		Amount:             in.Amount,
		Category:           cat,
		Date:               normalizedDate,
		Week:               week,
		Notes:              notes,
		SourceImageURL:     imgURL,
		OCRConfidenceScore: in.OCRConfidenceScore,
	}, nil
}

// ValidateMonthFilter checks that an optional YYYY-MM month query param is valid.
func ValidateMonthFilter(month string) (string, error) {
	m := strings.TrimSpace(month)
	if m == "" {
		return "", nil
	}
	if _, err := time.Parse("2006-01", m); err != nil {
		return "", &ValidationError{Message: "month must use YYYY-MM format"}
	}
	return m, nil
}

func normalizeDate(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", errors.New("date is required")
	}
	if t, err := time.Parse("2006-01-02", trimmed); err == nil {
		return t.Format("2006-01-02"), nil
	}
	if t, err := time.Parse(time.RFC3339, trimmed); err == nil {
		return t.UTC().Format("2006-01-02"), nil
	}
	return "", errors.New("date must use YYYY-MM-DD or RFC3339 format")
}

var receiptPathRegex = regexp.MustCompile(`^/api/v1/receipts/([A-Za-z0-9_-]+)$`)

// ExtractReceiptID extracts the stored receipt ID from a transaction's source_image_url
// when it references /api/v1/receipts/{id} (either relative or full URL).
func ExtractReceiptID(raw string) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", false
	}
	if matches := receiptPathRegex.FindStringSubmatch(trimmed); len(matches) == 2 {
		return matches[1], true
	}
	u, err := url.Parse(trimmed)
	if err != nil {
		return "", false
	}
	if matches := receiptPathRegex.FindStringSubmatch(u.Path); len(matches) == 2 {
		return matches[1], true
	}
	return "", false
}

func isAllowedImageURL(raw string) bool {
	if _, ok := ExtractReceiptID(raw); ok && strings.HasPrefix(raw, "/api/v1/receipts/") {
		return true
	}
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	return (u.Scheme == "http" || u.Scheme == "https" || u.Scheme == "gs") && u.Host != ""
}
