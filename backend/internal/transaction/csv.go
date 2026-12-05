package transaction

import (
	"bytes"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
)

const maxCSVUploadBytes = 5 << 20 // 5 MB

var csvHeaders = []string{"Timestamp", "Month", "Week", "Category Cashflow", "Nominal", "Notes"}

var multiDotNumberRegex = regexp.MustCompile(`^\d{1,3}(\.\d{3})+$`)
var multiCommaNumberRegex = regexp.MustCompile(`^\d{1,3}(,\d{3})+$`)
var currencyTokenRegex = regexp.MustCompile(`(?i)(idr\.?|rp\.?)`)

type importResponse struct {
	ImportedCount     int                 `json:"imported_count"`
	CreatedCategories []category.Category `json:"created_categories"`
	SkippedCount      int                 `json:"skipped_count"`
	Errors            []string            `json:"errors"`
}

type parsedCSVRow struct {
	rowNum       int
	date         string
	categoryName string
	amount       float64
	notes        string
}

// ExportCSV streams the authenticated user's transactions as a CSV file with exact column order:
// Timestamp,Month,Week,Category Cashflow,Nominal,Notes.
func (h *Handler) ExportCSV(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	month, err := ValidateMonthFilter(r.URL.Query().Get("month"))
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	year := strings.TrimSpace(r.URL.Query().Get("year"))
	if year != "" {
		if len(year) != 4 {
			httpx.WriteError(w, http.StatusBadRequest, "year must use YYYY format")
			return
		}
		if _, parseErr := strconv.Atoi(year); parseErr != nil {
			httpx.WriteError(w, http.StatusBadRequest, "year must use YYYY format")
			return
		}
	}

	var filterType category.TransactionType
	if rawType := strings.TrimSpace(r.URL.Query().Get("type")); rawType != "" {
		parsed, valid := category.ParseTransactionType(rawType)
		if !valid {
			httpx.WriteError(w, http.StatusBadRequest, "type must be one of INCOME, EXPENSE, INVESTMENT, DEBT_IN, DEBT_OUT")
			return
		}
		filterType = parsed
	}

	filter := ListFilter{
		Month:    month,
		Type:     filterType,
		Category: strings.TrimSpace(r.URL.Query().Get("category")),
	}

	items, err := h.store.List(r.Context(), authUser.UID, filter)
	if err != nil {
		log.Printf("export csv list error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load transactions for export")
		return
	}

	var buf bytes.Buffer
	writer := csv.NewWriter(&buf)
	if err := writer.Write(csvHeaders); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to encode csv headers")
		return
	}

	for _, tx := range items {
		if year != "" && !strings.HasPrefix(tx.Date, year+"-") {
			continue
		}
		monthLabel, weekLabel := deriveMonthAndWeek(tx.Date, tx.Week)
		record := []string{
			tx.Date,
			monthLabel,
			weekLabel,
			tx.Category,
			strconv.FormatFloat(tx.Amount, 'f', -1, 64),
			tx.Notes,
		}
		if err := writer.Write(record); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "failed to encode csv row")
			return
		}
	}
	writer.Flush()
	if err := writer.Error(); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "failed to finalize csv export")
		return
	}

	filename := fmt.Sprintf("cashflow-transactions-%s.csv", time.Now().UTC().Format("2006-01-02"))
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(buf.Bytes())
}

// ImportCSV parses a CSV file matching Timestamp,Month,Week,Category Cashflow,Nominal,Notes,
// auto-creating missing categories as EXPENSE with is_default=true.
func (h *Handler) ImportCSV(w http.ResponseWriter, r *http.Request) {
	if h.store == nil || h.categoryStore == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction or category store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	rawCSV, err := readCSVPayload(w, r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	reader := csv.NewReader(bytes.NewReader(rawCSV))
	reader.Comma = detectCSVDelimiter(rawCSV)
	reader.FieldsPerRecord = -1
	reader.TrimLeadingSpace = true

	records, err := reader.ReadAll()
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "failed to parse CSV file: invalid CSV syntax")
		return
	}
	if len(records) == 0 {
		httpx.WriteError(w, http.StatusBadRequest, "CSV file is empty")
		return
	}

	header := records[0]
	if len(header) > 0 {
		header[0] = strings.TrimPrefix(header[0], "\uFEFF")
	}
	if !headersMatch(header) {
		httpx.WriteError(w, http.StatusBadRequest, "invalid CSV headers; expected exact columns: Timestamp,Month,Week,Category Cashflow,Nominal,Notes")
		return
	}

	rowsToImport, rowErrors := parseCSVRows(records[1:])
	if len(rowErrors) > 0 {
		httpx.WriteError(w, http.StatusBadRequest, strings.Join(rowErrors, "; "))
		return
	}
	if len(rowsToImport) == 0 {
		httpx.WriteError(w, http.StatusBadRequest, "CSV file has no transaction rows to import")
		return
	}

	existingCats, err := h.categoryStore.ListForUser(r.Context(), authUser.UID, "")
	if err != nil {
		log.Printf("import csv load categories error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load user categories")
		return
	}

	catByName := indexCategoriesByName(existingCats)
	createdCats := make([]category.Category, 0)
	importedCount := 0

	for _, row := range rowsToImport {
		key := strings.ToLower(row.categoryName)
		matched, exists := catByName[key]
		if !exists {
			created, createCatErr := h.categoryStore.Create(r.Context(), authUser.UID, category.CreateInput{
				Name:      row.categoryName,
				Type:      category.TypeExpense,
				ColorCode: "#64748b",
			})
			if createCatErr != nil {
				log.Printf("import csv auto-create category error (%s, %s): %v", authUser.UID, row.categoryName, createCatErr)
				httpx.WriteError(w, http.StatusInternalServerError, fmt.Sprintf("failed to create category %q", row.categoryName))
				return
			}
			matched = created
			catByName[key] = created
			createdCats = append(createdCats, created)
		}

		_, createTxErr := h.store.Create(r.Context(), authUser.UID, CreateInput{
			Type:     matched.Type,
			Amount:   row.amount,
			Category: matched.Name,
			Date:     row.date,
			Week:     ComputeWeekOfMonth(row.date),
			Notes:    row.notes,
		})
		if createTxErr != nil {
			log.Printf("import csv create tx error (%s, row %d): %v", authUser.UID, row.rowNum, createTxErr)
			httpx.WriteError(w, http.StatusInternalServerError, fmt.Sprintf("failed to save transaction at row %d", row.rowNum))
			return
		}
		importedCount++
	}

	httpx.WriteJSON(w, http.StatusOK, importResponse{
		ImportedCount:     importedCount,
		CreatedCategories: createdCats,
		SkippedCount:      0,
		Errors:            []string{},
	})
}

func readCSVPayload(w http.ResponseWriter, r *http.Request) ([]byte, error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxCSVUploadBytes)
	ct := strings.ToLower(r.Header.Get("Content-Type"))

	if strings.HasPrefix(ct, "multipart/form-data") {
		if err := r.ParseMultipartForm(maxCSVUploadBytes); err != nil {
			return nil, errors.New("failed to read multipart CSV upload (max 5 MB)")
		}
		file, _, err := r.FormFile("file")
		if err != nil {
			return nil, errors.New("multipart field 'file' is required")
		}
		defer func() { _ = file.Close() }()
		raw, readErr := io.ReadAll(file)
		if readErr != nil {
			return nil, errors.New("failed to read uploaded CSV file")
		}
		return raw, nil
	}

	raw, err := io.ReadAll(r.Body)
	if err != nil {
		return nil, errors.New("failed to read CSV request body")
	}
	return raw, nil
}

func detectCSVDelimiter(raw []byte) rune {
	firstLine := string(raw)
	if idx := strings.IndexAny(firstLine, "\r\n"); idx >= 0 {
		firstLine = firstLine[:idx]
	}
	firstLine = strings.TrimPrefix(firstLine, "\uFEFF")

	if strings.Count(firstLine, ";") >= 5 && strings.Count(firstLine, ",") == 0 {
		return ';'
	}
	if strings.Count(firstLine, "\t") >= 5 && strings.Count(firstLine, ",") == 0 {
		return '\t'
	}
	if strings.Count(firstLine, ";") > strings.Count(firstLine, ",") && strings.Count(firstLine, ";") >= 5 {
		return ';'
	}
	return ','
}

func headersMatch(actual []string) bool {
	if len(actual) != len(csvHeaders) {
		return false
	}
	for i, expected := range csvHeaders {
		if strings.TrimSpace(actual[i]) != expected {
			return false
		}
	}
	return true
}

var slashOrDashDateRegex = regexp.MustCompile(`^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s.*)?$`)
var singleDigitHourRegex = regexp.MustCompile(`(\s|T)(\d):(\d{2}(?::\d{2})?)`)

func parseCSVRows(records [][]string) ([]parsedCSVRow, []string) {
	rows := make([]parsedCSVRow, 0, len(records))
	var errs []string
	preferMMDD := detectMonthFirstPreference(records)

	for idx, rec := range records {
		rowNum := idx + 2 // 1-based line number including header
		if isBlankRecord(rec) {
			continue
		}
		if len(rec) < len(csvHeaders) {
			errs = append(errs, fmt.Sprintf("row %d: expected %d columns, got %d", rowNum, len(csvHeaders), len(rec)))
			continue
		}

		parsedDate, err := parseCSVDateWithHint(rec[0], rec[1], preferMMDD)
		if err != nil {
			errs = append(errs, fmt.Sprintf("row %d: %v", rowNum, err))
			continue
		}

		catName := strings.TrimSpace(rec[3])
		if catName == "" {
			errs = append(errs, fmt.Sprintf("row %d: Category Cashflow is required", rowNum))
			continue
		}
		if len(catName) > 64 {
			errs = append(errs, fmt.Sprintf("row %d: Category Cashflow must not exceed 64 characters", rowNum))
			continue
		}

		amount, err := parseNominal(rec[4])
		if err != nil {
			errs = append(errs, fmt.Sprintf("row %d: %v", rowNum, err))
			continue
		}

		notes := strings.TrimSpace(rec[5])
		if len(notes) > 500 {
			notes = notes[:500]
		}

		rows = append(rows, parsedCSVRow{
			rowNum:       rowNum,
			date:         parsedDate,
			categoryName: catName,
			amount:       amount,
			notes:        notes,
		})
	}

	return rows, errs
}

func isBlankRecord(rec []string) bool {
	for _, cell := range rec {
		if strings.TrimSpace(cell) != "" {
			return false
		}
	}
	return true
}

func parseCSVDate(raw string) (string, error) {
	return parseCSVDateWithHint(raw, "", false)
}

func parseCSVDateWithHint(raw, monthHint string, preferMMDD bool) (string, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return "", errors.New("Timestamp is required")
	}
	// Normalize single-digit hours like "6/14/2026 9:05:01" -> "6/14/2026 09:05:01"
	// unless AM/PM is present where Go's "3:04:05 PM" layout handles single digits.
	upper := strings.ToUpper(s)
	if !strings.Contains(upper, "AM") && !strings.Contains(upper, "PM") {
		s = singleDigitHourRegex.ReplaceAllString(s, "${1}0${2}:${3}")
	}

	isoAndNamedLayouts := []string{
		"2006-01-02",
		"2006-1-2",
		time.RFC3339,
		"2006-01-02 15:04:05",
		"2006-01-02 15:04",
		"2006-01-02T15:04:05",
		"2006/01/02",
		"2006/1/2",
		"2006/01/02 15:04:05",
		"2006/1/2 15:04:05",
		"02 Jan 2006",
		"2 Jan 2006",
		"Jan 2, 2006",
		"January 2, 2006",
	}
	for _, layout := range isoAndNamedLayouts {
		if t, err := time.Parse(layout, s); err == nil {
			return t.Format("2006-01-02"), nil
		}
	}

	dmyLayouts := []string{
		"02/01/2006",
		"2/1/2006",
		"02-01-2006",
		"2-1-2006",
		"02/01/2006 15:04:05",
		"2/1/2006 15:04:05",
		"02/01/2006 15:04",
		"2/1/2006 15:04",
		"02-01-2006 15:04:05",
		"2-1-2006 15:04:05",
		"2/1/2006 3:04:05 PM",
		"02/01/2006 3:04:05 PM",
		"2/1/2006 3:04 PM",
		"02/01/2006 3:04 PM",
	}
	mdyLayouts := []string{
		"01/02/2006",
		"1/2/2006",
		"01-02-2006",
		"1-2-2006",
		"01/02/2006 15:04:05",
		"1/2/2006 15:04:05",
		"01/02/2006 15:04",
		"1/2/2006 15:04",
		"01-02-2006 15:04:05",
		"1-2-2006 15:04:05",
		"1/2/2006 3:04:05 PM",
		"01/02/2006 3:04:05 PM",
		"1/2/2006 3:04 PM",
		"01/02/2006 3:04 PM",
	}

	dmyDate, dmyOK := parseFirstMatchingLayout(dmyLayouts, s)
	mdyDate, mdyOK := parseFirstMatchingLayout(mdyLayouts, s)

	if dmyOK && mdyOK {
		if hintedMonth := parseMonthHint(monthHint); hintedMonth > 0 {
			if int(dmyDate.Month()) == hintedMonth && int(mdyDate.Month()) != hintedMonth {
				return dmyDate.Format("2006-01-02"), nil
			}
			if int(mdyDate.Month()) == hintedMonth && int(dmyDate.Month()) != hintedMonth {
				return mdyDate.Format("2006-01-02"), nil
			}
		}
		if preferMMDD {
			return mdyDate.Format("2006-01-02"), nil
		}
		return dmyDate.Format("2006-01-02"), nil
	}
	if dmyOK {
		return dmyDate.Format("2006-01-02"), nil
	}
	if mdyOK {
		return mdyDate.Format("2006-01-02"), nil
	}

	return "", fmt.Errorf("invalid Timestamp %q (expected YYYY-MM-DD, RFC3339, DD/MM/YYYY, or MM/DD/YYYY)", s)
}

func parseFirstMatchingLayout(layouts []string, value string) (time.Time, bool) {
	for _, layout := range layouts {
		if t, err := time.Parse(layout, value); err == nil {
			return t, true
		}
	}
	return time.Time{}, false
}

func detectMonthFirstPreference(records [][]string) bool {
	sawFirstOver12 := false
	sawSecondOver12 := false
	for _, rec := range records {
		if len(rec) == 0 {
			continue
		}
		m := slashOrDashDateRegex.FindStringSubmatch(strings.TrimSpace(rec[0]))
		if len(m) != 4 {
			continue
		}
		first, err1 := strconv.Atoi(m[1])
		second, err2 := strconv.Atoi(m[2])
		if err1 != nil || err2 != nil {
			continue
		}
		if first > 12 {
			sawFirstOver12 = true
		}
		if second > 12 {
			sawSecondOver12 = true
		}
	}
	return sawSecondOver12 && !sawFirstOver12
}

func parseMonthHint(raw string) int {
	s := strings.ToLower(strings.TrimSpace(raw))
	if s == "" {
		return 0
	}
	if len(s) >= 7 && s[4] == '-' {
		if m, err := strconv.Atoi(s[5:7]); err == nil && m >= 1 && m <= 12 {
			return m
		}
	}
	if m, err := strconv.Atoi(s); err == nil && m >= 1 && m <= 12 {
		return m
	}
	monthNames := map[string]int{
		"jan": 1, "januari": 1, "january": 1,
		"feb": 2, "februari": 2, "february": 2,
		"mar": 3, "maret": 3, "march": 3,
		"apr": 4, "april": 4,
		"mei": 5, "may": 5,
		"jun": 6, "juni": 6, "june": 6,
		"jul": 7, "juli": 7, "july": 7,
		"agu": 8, "agustus": 8, "aug": 8, "august": 8,
		"sep": 9, "sept": 9, "september": 9,
		"okt": 10, "oktober": 10, "oct": 10, "october": 10,
		"nov": 11, "november": 11,
		"des": 12, "desember": 12, "dec": 12, "december": 12,
	}
	return monthNames[s]
}

func parseNominal(raw string) (float64, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return 0, errors.New("Nominal is required")
	}

	// Remove currency prefixes/suffixes (Rp, Rp., RP, IDR, IDR.) and whitespace/NBSP/underscore.
	s = currencyTokenRegex.ReplaceAllString(s, "")
	s = strings.NewReplacer(
		" ", "",
		"\t", "",
		"\u00a0", "",
		"\u200b", "",
		"_", "",
	).Replace(s)

	// Support Indonesian trailing currency dash such as "50.000,-" or "50000.-".
	s = strings.TrimSuffix(s, ",-")
	s = strings.TrimSuffix(s, ".-")

	hasDot := strings.Contains(s, ".")
	hasComma := strings.Contains(s, ",")

	switch {
	case hasDot && hasComma:
		lastDot := strings.LastIndex(s, ".")
		lastComma := strings.LastIndex(s, ",")
		if lastComma > lastDot {
			// e.g. 1.500.000,50
			s = strings.ReplaceAll(s, ".", "")
			s = strings.ReplaceAll(s, ",", ".")
		} else {
			// e.g. 1,500,000.50
			s = strings.ReplaceAll(s, ",", "")
		}
	case hasComma:
		if multiCommaNumberRegex.MatchString(s) {
			s = strings.ReplaceAll(s, ",", "")
		} else {
			s = strings.ReplaceAll(s, ",", ".")
		}
	case hasDot:
		if multiDotNumberRegex.MatchString(s) {
			s = strings.ReplaceAll(s, ".", "")
		}
	}

	val, err := strconv.ParseFloat(s, 64)
	if err != nil || math.IsNaN(val) || math.IsInf(val, 0) || val <= 0 {
		return 0, fmt.Errorf("invalid Nominal %q (must be > 0)", raw)
	}
	return val, nil
}

func deriveMonthAndWeek(dateStr string, storedWeek int) (string, string) {
	t, err := time.Parse("2006-01-02", dateStr)
	if err != nil {
		if storedWeek >= 1 && storedWeek <= 5 {
			return "", fmt.Sprintf("Minggu ke-%d", storedWeek)
		}
		return "", ""
	}
	weekOfMonth := storedWeek
	if weekOfMonth < 1 || weekOfMonth > 5 {
		weekOfMonth = ComputeWeekOfMonth(dateStr)
	}
	return t.Format("2006-01"), fmt.Sprintf("Minggu ke-%d", weekOfMonth)
}

func indexCategoriesByName(cats []category.Category) map[string]category.Category {
	m := make(map[string]category.Category, len(cats))
	for _, c := range cats {
		key := strings.ToLower(strings.TrimSpace(c.Name))
		if key == "" {
			continue
		}
		if existing, exists := m[key]; !exists || (existing.Type != category.TypeExpense && c.Type == category.TypeExpense) {
			m[key] = c
		}
	}
	return m
}
