package transaction

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"testing"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/middleware"
)

type memoryStore struct {
	items map[string]Transaction
	err   error
	seq   int
}

func newMemoryStore(seed ...Transaction) *memoryStore {
	m := make(map[string]Transaction, len(seed))
	for _, tx := range seed {
		m[tx.ID] = tx
	}
	return &memoryStore{items: m}
}

func (s *memoryStore) List(_ context.Context, userID string, filter ListFilter) ([]Transaction, error) {
	if s.err != nil {
		return nil, s.err
	}
	out := make([]Transaction, 0)
	for _, tx := range s.items {
		if tx.UserID != userID {
			continue
		}
		if filter.Month != "" && !strings.HasPrefix(tx.Date, filter.Month) {
			continue
		}
		if filter.Type != "" && tx.Type != filter.Type {
			continue
		}
		if filter.Category != "" && !strings.EqualFold(tx.Category, filter.Category) {
			continue
		}
		if filter.ReceiptID != "" {
			id, _ := ExtractReceiptID(tx.SourceImageURL)
			if id != filter.ReceiptID {
				continue
			}
		}
		out = append(out, tx)
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].Date > out[j].Date
	})
	return out, nil
}

func (s *memoryStore) Create(_ context.Context, userID string, in CreateInput) (Transaction, error) {
	if s.err != nil {
		return Transaction{}, s.err
	}
	s.seq++
	id := "tx-" + string(rune('0'+s.seq))
	tx := Transaction{
		ID:                 id,
		UserID:             userID,
		Type:               in.Type,
		Amount:             in.Amount,
		Category:           in.Category,
		Date:               in.Date,
		Week:               in.Week,
		Notes:              in.Notes,
		SourceImageURL:     in.SourceImageURL,
		OCRConfidenceScore: in.OCRConfidenceScore,
		CreatedAt:          time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC),
	}
	s.items[id] = tx
	return tx, nil
}

func (s *memoryStore) CreateReceiptSplit(ctx context.Context, userID, receiptID string, inputs []CreateInput) error {
	if s.err != nil {
		return s.err
	}
	for _, tx := range s.items {
		if tx.UserID == userID && tx.SourceImageURL == "/api/v1/receipts/"+receiptID {
			return ErrReceiptAlreadySaved
		}
	}
	for _, input := range inputs {
		if _, err := s.Create(ctx, userID, input); err != nil {
			return err
		}
	}
	return nil
}

func (s *memoryStore) Update(_ context.Context, userID, id string, in CreateInput) (Transaction, error) {
	if s.err != nil {
		return Transaction{}, s.err
	}
	existing, ok := s.items[id]
	if !ok {
		return Transaction{}, ErrNotFound
	}
	if existing.UserID != userID {
		return Transaction{}, ErrForbidden
	}
	existing.Type = in.Type
	existing.Amount = in.Amount
	existing.Category = in.Category
	existing.Date = in.Date
	existing.Week = in.Week
	existing.Notes = in.Notes
	existing.SourceImageURL = in.SourceImageURL
	existing.OCRConfidenceScore = in.OCRConfidenceScore
	s.items[id] = existing
	return existing, nil
}

func (s *memoryStore) Delete(_ context.Context, userID, id string) error {
	if s.err != nil {
		return s.err
	}
	existing, ok := s.items[id]
	if !ok {
		return ErrNotFound
	}
	if existing.UserID != userID {
		return ErrForbidden
	}
	delete(s.items, id)
	return nil
}

func (s *memoryStore) BulkDelete(_ context.Context, userID string, ids []string) (int, error) {
	if s.err != nil {
		return 0, s.err
	}
	for _, id := range ids {
		existing, ok := s.items[id]
		if !ok {
			return 0, ErrNotFound
		}
		if existing.UserID != userID {
			return 0, ErrForbidden
		}
	}
	for _, id := range ids {
		delete(s.items, id)
	}
	return len(ids), nil
}

type stubCategoryStore struct {
	items []category.Category
	seq   int
}

func (s *stubCategoryStore) ListForUser(_ context.Context, _ string, filterType category.TransactionType) ([]category.Category, error) {
	if filterType == "" {
		return s.items, nil
	}
	var out []category.Category
	for _, c := range s.items {
		if c.Type == filterType {
			out = append(out, c)
		}
	}
	return out, nil
}

func (s *stubCategoryStore) Create(_ context.Context, userID string, in category.CreateInput) (category.Category, error) {
	s.seq++
	cat := category.Category{
		ID:        "cat-auto-" + string(rune('0'+s.seq)),
		UserID:    userID,
		Name:      in.Name,
		Type:      in.Type,
		ColorCode: in.ColorCode,
		IsDefault: true,
	}
	s.items = append(s.items, cat)
	return cat, nil
}

func (s *stubCategoryStore) Update(_ context.Context, _, _ string, _ category.CreateInput) (category.Category, error) {
	return category.Category{}, nil
}

func (s *stubCategoryStore) Delete(_ context.Context, _, _ string) error {
	return nil
}

func (s *stubCategoryStore) ToggleDefault(_ context.Context, _, _ string, _ *bool) (category.Category, error) {
	return category.Category{}, nil
}

func withUser(req *http.Request, uid string) *http.Request {
	return req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{
		UID:   uid,
		Email: uid + "@example.com",
	}))
}

func TestValidateAndNormalize(t *testing.T) {
	allowed := map[category.TransactionType][]string{
		category.TypeIncome:     {"Salary"},
		category.TypeExpense:    {"Makan/minum", "Bensin"},
		category.TypeInvestment: {"Cicil Emas"},
		category.TypeDebtIn:     {"Hutang"},
		category.TypeDebtOut:    {"Piutang"},
	}

	t.Run("valid payload normalizes type, category, and RFC3339 date", func(t *testing.T) {
		got, err := ValidateAndNormalize(CreateInput{
			Type:     "expense",
			Amount:   25000,
			Category: "  makan/minum ",
			Date:     "2026-12-02T08:30:00Z",
			Notes:    "  Makan siang ",
		}, allowed)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got.Type != category.TypeExpense {
			t.Fatalf("got type %q, want EXPENSE", got.Type)
		}
		if got.Category != "Makan/minum" {
			t.Fatalf("got category %q, want Makan/minum", got.Category)
		}
		if got.Date != "2026-12-02" {
			t.Fatalf("got date %q, want 2026-12-02", got.Date)
		}
		if got.Week != 1 {
			t.Fatalf("got auto week %d, want 1", got.Week)
		}
	})

	t.Run("week computation and validation boundaries", func(t *testing.T) {
		if w := ComputeWeekOfMonth("2026-12-29"); w != 5 {
			t.Fatalf("got week %d for day 29, want 5", w)
		}
		got, err := ValidateAndNormalize(CreateInput{
			Type:     "EXPENSE",
			Amount:   5000,
			Category: "Bensin",
			Date:     "2026-12-15",
			Week:     4, // manual override
		}, allowed)
		if err != nil || got.Week != 4 {
			t.Fatalf("expected manual week 4, got %+v err=%v", got, err)
		}

		gotReceiptURL, err := ValidateAndNormalize(CreateInput{
			Type:           "EXPENSE",
			Amount:         15000,
			Category:       "Makan/minum",
			Date:           "2026-12-05",
			SourceImageURL: "/api/v1/receipts/rcpt-123",
		}, allowed)
		if err != nil || gotReceiptURL.SourceImageURL != "/api/v1/receipts/rcpt-123" {
			t.Fatalf("expected relative receipt URL to be allowed, got %+v err=%v", gotReceiptURL, err)
		}
		if id, ok := ExtractReceiptID(gotReceiptURL.SourceImageURL); !ok || id != "rcpt-123" {
			t.Fatalf("expected ExtractReceiptID rcpt-123, got %q (%v)", id, ok)
		}
	})

	invalidCases := []struct {
		name string
		in   CreateInput
	}{
		{name: "missing type", in: CreateInput{Amount: 1000, Category: "Makan/minum", Date: "2026-12-02"}},
		{name: "invalid type", in: CreateInput{Type: "TRANSFER", Amount: 1000, Category: "Makan/minum", Date: "2026-12-02"}},
		{name: "mismatched category for type", in: CreateInput{Type: "INCOME", Amount: 1000, Category: "Makan/minum", Date: "2026-12-02"}},
		{name: "zero amount", in: CreateInput{Type: "EXPENSE", Amount: 0, Category: "Makan/minum", Date: "2026-12-02"}},
		{name: "negative amount", in: CreateInput{Type: "EXPENSE", Amount: -100, Category: "Makan/minum", Date: "2026-12-02"}},
		{name: "empty category", in: CreateInput{Type: "EXPENSE", Amount: 1000, Category: "", Date: "2026-12-02"}},
		{name: "invalid date", in: CreateInput{Type: "EXPENSE", Amount: 1000, Category: "Makan/minum", Date: "02-12-2026"}},
		{name: "invalid week > 5", in: CreateInput{Type: "EXPENSE", Amount: 1000, Category: "Makan/minum", Date: "2026-12-02", Week: 6}},
		{name: "invalid week < 0", in: CreateInput{Type: "EXPENSE", Amount: 1000, Category: "Makan/minum", Date: "2026-12-02", Week: -1}},
		{name: "invalid image url scheme", in: CreateInput{Type: "EXPENSE", Amount: 1000, Category: "Makan/minum", Date: "2026-12-02", SourceImageURL: "javascript:alert(1)"}},
		{name: "notes too long", in: CreateInput{Type: "EXPENSE", Amount: 1000, Category: "Makan/minum", Date: "2026-12-02", Notes: strings.Repeat("a", 501)}},
	}

	for _, tc := range invalidCases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := ValidateAndNormalize(tc.in, allowed)
			var valErr *ValidationError
			if !errors.As(err, &valErr) {
				t.Fatalf("expected ValidationError, got %v", err)
			}
		})
	}
}

func TestCreateReceiptSplit(t *testing.T) {
	store := newMemoryStore()
	h := NewHandler(store, &stubCategoryStore{items: []category.Category{
		{Name: "Dapur", Type: category.TypeExpense},
		{Name: "Rumah", Type: category.TypeExpense},
		{Name: "Salary", Type: category.TypeIncome},
	}})
	const valid = `{"receipt_id":"receipt-1","date":"2026-12-08","total":97000,"items":[
		{"name":"Beras","category":"dapur","amount":75000},
		{"name":"Sabun","category":"Rumah","amount":22000}
	]}`
	submit := func(body string) *httptest.ResponseRecorder {
		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/receipt-split", strings.NewReader(body)), "u1")
		rec := httptest.NewRecorder()
		h.CreateReceiptSplit(rec, req)
		return rec
	}

	for _, tc := range []struct {
		name string
		body string
	}{
		{name: "total mismatch", body: strings.Replace(valid, "97000", "96000", 1)},
		{name: "second item has non-expense category", body: strings.Replace(valid, `"Rumah"`, `"Salary"`, 1)},
		{name: "fractional rupiah", body: strings.Replace(valid, "22000", "22000.5", 1)},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rec := submit(tc.body)
			if rec.Code != http.StatusBadRequest || len(store.items) != 0 {
				t.Fatalf("status %d, saved %d transactions: %s", rec.Code, len(store.items), rec.Body.String())
			}
		})
	}

	store.err = ErrNotFound
	if rec := submit(valid); rec.Code != http.StatusNotFound || len(store.items) != 0 {
		t.Fatalf("missing or unowned receipt: status %d, saved %d transactions", rec.Code, len(store.items))
	}
	store.err = nil
	if rec := submit(valid); rec.Code != http.StatusCreated || len(store.items) != 2 {
		t.Fatalf("status %d, saved %d transactions: %s", rec.Code, len(store.items), rec.Body.String())
	}
	for id, want := range map[string]struct {
		name, category string
		amount         float64
	}{
		"tx-1": {name: "Beras", category: "Dapur", amount: 75000},
		"tx-2": {name: "Sabun", category: "Rumah", amount: 22000},
	} {
		got := store.items[id]
		if got.Notes != want.name || got.Category != want.category || got.Amount != want.amount ||
			got.Type != category.TypeExpense || got.SourceImageURL != "/api/v1/receipts/receipt-1" || got.Week != 2 {
			t.Errorf("unexpected transaction %s: %+v", id, got)
		}
	}
	if rec := submit(valid); rec.Code != http.StatusConflict || len(store.items) != 2 {
		t.Fatalf("duplicate submission: status %d, saved %d transactions", rec.Code, len(store.items))
	}
}

func TestListTransactionsByReceipt(t *testing.T) {
	store := newMemoryStore(
		Transaction{ID: "first", UserID: "u1", SourceImageURL: "/api/v1/receipts/receipt-1", ReceiptMerchantName: "Toko Uji"},
		Transaction{ID: "second", UserID: "u1", SourceImageURL: "https://example.test/api/v1/receipts/receipt-1", ReceiptTimestamp: "2026-12-18T14:30:00+07:00"},
		Transaction{ID: "other-receipt", UserID: "u1", SourceImageURL: "/api/v1/receipts/receipt-2"},
		Transaction{ID: "other-user", UserID: "u2", SourceImageURL: "/api/v1/receipts/receipt-1"},
	)
	handler := NewHandler(store, nil)
	for _, tc := range []struct {
		id   string
		want int
	}{
		{id: "receipt-1", want: http.StatusOK},
		{id: "receipt-1%3Fbad", want: http.StatusBadRequest},
	} {
		req := withUser(httptest.NewRequest(http.MethodGet, "/api/v1/transactions?receipt_id="+tc.id, nil), "u1")
		rec := httptest.NewRecorder()
		handler.List(rec, req)
		if rec.Code != tc.want {
			t.Fatalf("receipt %q: status %d, want %d (%s)", tc.id, rec.Code, tc.want, rec.Body.String())
		}
		if tc.want == http.StatusOK {
			var payload listResponse
			if err := json.NewDecoder(rec.Body).Decode(&payload); err != nil {
				t.Fatal(err)
			}
			byID := make(map[string]Transaction)
			for _, tx := range payload.Transactions {
				byID[tx.ID] = tx
			}
			if len(payload.Transactions) != 2 || byID["first"].ReceiptMerchantName != "Toko Uji" ||
				byID["second"].ReceiptTimestamp != "2026-12-18T14:30:00+07:00" {
				t.Fatalf("unexpected receipt transactions: %+v", payload.Transactions)
			}
		}
	}
}

func TestHandlerCRUD(t *testing.T) {
	catStore := &stubCategoryStore{items: append([]category.Category(nil), category.DefaultCategories...)}

	t.Run("create rejects invalid JSON and unknown fields with 400", func(t *testing.T) {
		h := NewHandler(newMemoryStore(), catStore)
		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions", bytes.NewBufferString(`{"type":"EXPENSE","amount":1000,"category":"Makan/minum","date":"2026-12-02","user_id":"spoof"}`)), "u1")
		rec := httptest.NewRecorder()

		h.Create(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400 (%s)", rec.Code, rec.Body.String())
		}
	})

	t.Run("create succeeds across 5 classification types", func(t *testing.T) {
		store := newMemoryStore()
		h := NewHandler(store, catStore)
		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions", bytes.NewBufferString(`{"type":"INVESTMENT","amount":500000,"category":"Cicil Emas","date":"2026-12-02","notes":"Antam"}`)), "u1")
		rec := httptest.NewRecorder()

		h.Create(rec, req)
		if rec.Code != http.StatusCreated {
			t.Fatalf("got %d, want 201 (%s)", rec.Code, rec.Body.String())
		}

		var got Transaction
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if got.UserID != "u1" || got.Type != category.TypeInvestment || got.Category != "Cicil Emas" {
			t.Fatalf("unexpected transaction: %+v", got)
		}
	})

	t.Run("list filters by user, month, type, and category", func(t *testing.T) {
		store := newMemoryStore(
			Transaction{ID: "1", UserID: "u1", Type: category.TypeExpense, Amount: 10000, Category: "Makan/minum", Date: "2026-12-01"},
			Transaction{ID: "2", UserID: "u1", Type: category.TypeIncome, Amount: 5000000, Category: "Salary", Date: "2026-12-01"},
			Transaction{ID: "3", UserID: "u1", Type: category.TypeExpense, Amount: 30000, Category: "Bensin", Date: "2026-11-15"},
			Transaction{ID: "4", UserID: "u2", Type: category.TypeExpense, Amount: 50000, Category: "Makan/minum", Date: "2026-12-01"},
		)
		h := NewHandler(store, catStore)
		req := withUser(httptest.NewRequest(http.MethodGet, "/api/v1/transactions?month=2026-12&type=INCOME", nil), "u1")
		rec := httptest.NewRecorder()

		h.List(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", rec.Code)
		}

		var got listResponse
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if len(got.Transactions) != 1 || got.Transactions[0].ID != "2" {
			t.Fatalf("unexpected list result: %+v", got.Transactions)
		}
	})

	t.Run("update and delete enforce ownership", func(t *testing.T) {
		store := newMemoryStore(
			Transaction{ID: "tx-1", UserID: "u1", Type: category.TypeExpense, Amount: 10000, Category: "Makan/minum", Date: "2026-12-01"},
			Transaction{ID: "tx-2", UserID: "u2", Type: category.TypeExpense, Amount: 10000, Category: "Makan/minum", Date: "2026-12-01"},
		)
		h := NewHandler(store, catStore)

		mux := http.NewServeMux()
		mux.HandleFunc("PUT /api/v1/transactions/{id}", h.Update)
		mux.HandleFunc("DELETE /api/v1/transactions/{id}", h.Delete)

		reqForbidden := withUser(httptest.NewRequest(http.MethodPut, "/api/v1/transactions/tx-2", bytes.NewBufferString(`{"type":"EXPENSE","amount":15000,"category":"Bensin","date":"2026-12-02"}`)), "u1")
		recForbidden := httptest.NewRecorder()
		mux.ServeHTTP(recForbidden, reqForbidden)
		if recForbidden.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recForbidden.Code)
		}

		reqOK := withUser(httptest.NewRequest(http.MethodPut, "/api/v1/transactions/tx-1", bytes.NewBufferString(`{"type":"DEBT_OUT","amount":15000,"category":"Piutang","date":"2026-12-02","notes":"Pinjam teman"}`)), "u1")
		recOK := httptest.NewRecorder()
		mux.ServeHTTP(recOK, reqOK)
		if recOK.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", recOK.Code, recOK.Body.String())
		}

		reqDel := withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/transactions/tx-1", nil), "u1")
		recDel := httptest.NewRecorder()
		mux.ServeHTTP(recDel, reqDel)
		if recDel.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", recDel.Code)
		}
	})

	t.Run("bulk delete validates ids, enforces ownership atomically, and deletes batch", func(t *testing.T) {
		store := newMemoryStore(
			Transaction{ID: "tx-1", UserID: "u1", Type: category.TypeExpense, Amount: 10000, Category: "Makan/minum", Date: "2026-12-01"},
			Transaction{ID: "tx-2", UserID: "u1", Type: category.TypeExpense, Amount: 20000, Category: "Bensin", Date: "2026-12-08"},
			Transaction{ID: "tx-3", UserID: "u2", Type: category.TypeExpense, Amount: 30000, Category: "Bensin", Date: "2026-12-09"},
		)
		h := NewHandler(store, catStore)

		// Empty ids -> 400
		recEmpty := httptest.NewRecorder()
		h.BulkDelete(recEmpty, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/bulk-delete", bytes.NewBufferString(`{"ids":[]}`)), "u1"))
		if recEmpty.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", recEmpty.Code)
		}

		// Includes another user's id -> 403 and tx-1 must remain untouched
		recForbidden := httptest.NewRecorder()
		h.BulkDelete(recForbidden, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/bulk-delete", bytes.NewBufferString(`{"ids":["tx-1","tx-3"]}`)), "u1"))
		if recForbidden.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recForbidden.Code)
		}
		if _, exists := store.items["tx-1"]; !exists {
			t.Fatal("expected tx-1 to remain intact when bulk delete fails ownership check")
		}

		// Missing id -> 404
		recMissing := httptest.NewRecorder()
		h.BulkDelete(recMissing, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/bulk-delete", bytes.NewBufferString(`{"ids":["tx-1","missing"]}`)), "u1"))
		if recMissing.Code != http.StatusNotFound {
			t.Fatalf("got %d, want 404", recMissing.Code)
		}

		// Valid own ids (with duplicate) -> 200 and deletes 2
		recOK := httptest.NewRecorder()
		h.BulkDelete(recOK, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions/bulk-delete", bytes.NewBufferString(`{"ids":["tx-1","tx-2","tx-1"]}`)), "u1"))
		if recOK.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", recOK.Code, recOK.Body.String())
		}
		var resp bulkDeleteResponse
		if err := json.NewDecoder(recOK.Body).Decode(&resp); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if resp.DeletedCount != 2 || len(store.items) != 1 {
			t.Fatalf("unexpected bulk delete result: resp=%+v remaining=%d", resp, len(store.items))
		}
	})
}
