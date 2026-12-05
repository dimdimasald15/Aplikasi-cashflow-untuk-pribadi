package transaction

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/middleware"
)

func TestExportAndImportCSV(t *testing.T) {
	t.Run("export writes exact CSV header order and transaction rows", func(t *testing.T) {
		store := newMemoryStore(
			Transaction{ID: "tx-1", UserID: "u1", Type: category.TypeIncome, Amount: 7500000, Category: "Salary", Date: "2026-12-01", Notes: "Gaji Desember"},
			Transaction{ID: "tx-2", UserID: "u1", Type: category.TypeExpense, Amount: 45000, Category: "Bensin", Date: "2026-12-08", Notes: "Pertamax"},
			Transaction{ID: "tx-3", UserID: "u2", Type: category.TypeExpense, Amount: 99999, Category: "Bensin", Date: "2026-12-09", Notes: "Other user"},
		)
		catStore := &stubCategoryStore{items: append([]category.Category(nil), category.DefaultCategories...)}
		h := NewHandler(store, catStore)

		req := withUser(httptest.NewRequest(http.MethodGet, "/api/v1/transactions/export?year=2026", nil), "u1")
		rec := httptest.NewRecorder()
		h.ExportCSV(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
		}
		if ct := rec.Header().Get("Content-Type"); !strings.Contains(ct, "text/csv") {
			t.Fatalf("unexpected content-type: %s", ct)
		}

		records, err := csv.NewReader(strings.NewReader(rec.Body.String())).ReadAll()
		if err != nil {
			t.Fatalf("failed to parse exported CSV: %v", err)
		}
		if len(records) != 3 {
			t.Fatalf("got %d CSV rows, want 3 (header + 2 u1 rows)", len(records))
		}
		expectedHeader := "Timestamp,Month,Week,Category Cashflow,Nominal,Notes"
		if strings.Join(records[0], ",") != expectedHeader {
			t.Fatalf("got header %q, want %q", strings.Join(records[0], ","), expectedHeader)
		}
		// Sorted newest-first: tx-2 (2026-12-08 -> Minggu ke-2), then tx-1 (2026-12-01 -> Minggu ke-1)
		if records[1][0] != "2026-12-08" || records[1][1] != "2026-12" || records[1][2] != "Minggu ke-2" || records[1][3] != "Bensin" || records[1][4] != "45000" {
			t.Fatalf("unexpected first row: %+v", records[1])
		}
	})

	t.Run("import rejects invalid header order with 400", func(t *testing.T) {
		h := NewHandler(newMemoryStore(), &stubCategoryStore{items: append([]category.Category(nil), category.DefaultCategories...)})
		csvBody := "Date,Category,Nominal\n2026-12-01,Bensin,20000\n"
		req := httptest.NewRequest(http.MethodPost, "/api/v1/transactions/import", strings.NewReader(csvBody))
		req.Header.Set("Content-Type", "text/csv")
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u1", Email: "u1@example.com"}))
		rec := httptest.NewRecorder()

		h.ImportCSV(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", rec.Code)
		}
	})

	t.Run("import matches existing category types and auto-creates missing categories as EXPENSE with is_default true", func(t *testing.T) {
		store := newMemoryStore()
		catStore := &stubCategoryStore{items: append([]category.Category(nil), category.DefaultCategories...)}
		h := NewHandler(store, catStore)

		csvContent := strings.Join([]string{
			"Timestamp,Month,Week,Category Cashflow,Nominal,Notes",
			"2026-12-01,2026-12,Week 1,Salary,8000000,Gaji pokok",
			"2026-12-03,2026-12,Week 1,Kopi Kekinian,Rp 28.000,Es kopi susu",
			"2026-12-04,2026-12,Week 1,kopi kekinian,32000,Kopi sore",
		}, "\n")

		var body bytes.Buffer
		mw := multipart.NewWriter(&body)
		fw, err := mw.CreateFormFile("file", "cashflow.csv")
		if err != nil {
			t.Fatalf("CreateFormFile error: %v", err)
		}
		if _, writeErr := fw.Write([]byte(csvContent)); writeErr != nil {
			t.Fatalf("write multipart error: %v", writeErr)
		}
		_ = mw.Close()

		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/import", &body), "u1")
		req.Header.Set("Content-Type", mw.FormDataContentType())
		rec := httptest.NewRecorder()

		h.ImportCSV(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
		}

		var resp importResponse
		if decErr := json.NewDecoder(rec.Body).Decode(&resp); decErr != nil {
			t.Fatalf("decode error: %v", decErr)
		}
		if resp.ImportedCount != 3 {
			t.Fatalf("got imported_count %d, want 3", resp.ImportedCount)
		}
		if len(resp.CreatedCategories) != 1 {
			t.Fatalf("got %d created categories, want 1 (%+v)", len(resp.CreatedCategories), resp.CreatedCategories)
		}
		createdCat := resp.CreatedCategories[0]
		if createdCat.Name != "Kopi Kekinian" || createdCat.Type != category.TypeExpense || !createdCat.IsDefault {
			t.Fatalf("unexpected auto-created category: %+v", createdCat)
		}

		// Verify persisted transactions have correct inferred types
		txs, _ := store.List(req.Context(), "u1", ListFilter{})
		if len(txs) != 3 {
			t.Fatalf("got %d stored txs, want 3", len(txs))
		}
		var sawIncome, sawNewExpense bool
		for _, tx := range txs {
			if tx.Category == "Salary" && tx.Type == category.TypeIncome && tx.Amount == 8000000 && tx.Week == 1 {
				sawIncome = true
			}
			if tx.Category == "Kopi Kekinian" && tx.Type == category.TypeExpense && tx.Amount == 28000 && tx.Week == 1 {
				sawNewExpense = true
			}
		}
		if !sawIncome || !sawNewExpense {
			t.Fatalf("unexpected imported transactions: %+v", txs)
		}
	})

	t.Run("parseNominal handles diverse Rupiah and Excel formats", func(t *testing.T) {
		validCases := []struct {
			raw  string
			want float64
		}{
			{"25000", 25000},
			{"Rp 25.000", 25000},
			{"Rp25.000", 25000},
			{"Rp. 25.000", 25000},
			{"Rp.25.000", 25000},
			{"RP 1.500.000", 1500000},
			{"rp. 50.000,-", 50000},
			{"Rp\u00a0750.000,00", 750000},
			{"IDR 1,500,000.50", 1500000.5},
			{"Rp 1.500.000,50", 1500000.5},
			{"Rp 25,000", 25000},
			{"100.50", 100.5},
			{"100,50", 100.5},
			{"50000.-", 50000},
		}
		for _, tc := range validCases {
			got, err := parseNominal(tc.raw)
			if err != nil {
				t.Fatalf("parseNominal(%q) returned unexpected error: %v", tc.raw, err)
			}
			if got != tc.want {
				t.Fatalf("parseNominal(%q) = %v, want %v", tc.raw, got, tc.want)
			}
		}

		invalidCases := []string{"", "Rp 0", "-Rp 25.000", "abc", "Rp -1000"}
		for _, raw := range invalidCases {
			if _, err := parseNominal(raw); err == nil {
				t.Fatalf("parseNominal(%q) expected error, got nil", raw)
			}
		}
	})

	t.Run("import supports Excel semicolon delimiter and diverse Rp formats", func(t *testing.T) {
		store := newMemoryStore()
		catStore := &stubCategoryStore{items: append([]category.Category(nil), category.DefaultCategories...)}
		h := NewHandler(store, catStore)

		csvBody := "\uFEFFTimestamp;Month;Week;Category Cashflow;Nominal;Notes\n" +
			"4/12/2026;Desember;Week 1;Bensin;\"Rp. 35.000,-\";Pertalite\n" +
			"05/12/2026;Desember;Week 1;Kopi Susu;\"RP\u00a028.500,50\";Es kopi\n"

		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/import", strings.NewReader(csvBody)), "u1")
		req.Header.Set("Content-Type", "text/csv")
		rec := httptest.NewRecorder()

		h.ImportCSV(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
		}

		txs, _ := store.List(req.Context(), "u1", ListFilter{})
		if len(txs) != 2 {
			t.Fatalf("got %d txs, want 2", len(txs))
		}
		var sawBensin, sawKopi bool
		for _, tx := range txs {
			if tx.Category == "Bensin" && tx.Amount == 35000 && tx.Date == "2026-12-04" {
				sawBensin = true
			}
			if tx.Category == "Kopi Susu" && tx.Amount == 28500.5 && tx.Date == "2026-12-05" {
				sawKopi = true
			}
		}
		if !sawBensin || !sawKopi {
			t.Fatalf("unexpected imported rows: %+v", txs)
		}
	})

	t.Run("import supports US/Google Forms M/D/YYYY timestamps and disambiguates mixed rows", func(t *testing.T) {
		store := newMemoryStore()
		catStore := &stubCategoryStore{items: append([]category.Category(nil), category.DefaultCategories...)}
		h := NewHandler(store, catStore)

		csvBody := strings.Join([]string{
			"Timestamp,Month,Week,Category Cashflow,Nominal,Notes",
			"6/14/2026 11:21:41,June,Week 2,Bensin,50000,Isi pertamax",
			"6/5/2026 9:05:01,June,Week 1,Makan/minum,25000,Sarapan",
			"6/14/2026 2:15:30 PM,June,Week 2,Snack,15000,Kopi",
		}, "\n")

		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/import", strings.NewReader(csvBody)), "u1")
		req.Header.Set("Content-Type", "text/csv")
		rec := httptest.NewRecorder()

		h.ImportCSV(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
		}

		txs, _ := store.List(req.Context(), "u1", ListFilter{})
		if len(txs) != 3 {
			t.Fatalf("got %d txs, want 3", len(txs))
		}
		dates := map[string]int{}
		for _, tx := range txs {
			dates[tx.Date] = tx.Week
		}
		if dates["2026-06-14"] != 2 || dates["2026-06-05"] != 1 {
			t.Fatalf("unexpected parsed US dates/weeks: %+v", dates)
		}
	})
}
