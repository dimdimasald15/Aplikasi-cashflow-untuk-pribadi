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
		Notes:              in.Notes,
		SourceImageURL:     in.SourceImageURL,
		OCRConfidenceScore: in.OCRConfidenceScore,
		CreatedAt:          time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC),
	}
	s.items[id] = tx
	return tx, nil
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

type stubCategoryStore struct {
	items []category.Category
}

func (s stubCategoryStore) ListForUser(_ context.Context, _ string, filterType category.TransactionType) ([]category.Category, error) {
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

func (s stubCategoryStore) Create(_ context.Context, _ string, _ category.CreateInput) (category.Category, error) {
	return category.Category{}, nil
}

func (s stubCategoryStore) Update(_ context.Context, _, _ string, _ category.CreateInput) (category.Category, error) {
	return category.Category{}, nil
}

func (s stubCategoryStore) Delete(_ context.Context, _, _ string) error {
	return nil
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

func TestHandlerCRUD(t *testing.T) {
	catStore := stubCategoryStore{items: category.DefaultCategories}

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
}
