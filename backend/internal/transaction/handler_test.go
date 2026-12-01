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
		Amount:             in.Amount,
		Category:           in.Category,
		Date:               in.Date,
		Notes:              in.Notes,
		SourceImageURL:     in.SourceImageURL,
		OCRConfidenceScore: in.OCRConfidenceScore,
		CreatedAt:          time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC),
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

func (s stubCategoryStore) ListOrSeed(_ context.Context) ([]category.Category, error) {
	return s.items, nil
}

func withUser(req *http.Request, uid string) *http.Request {
	return req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{
		UID:   uid,
		Email: uid + "@example.com",
	}))
}

func TestValidateAndNormalize(t *testing.T) {
	allowed := []string{"Makanan", "Transport", "Lainnya"}

	t.Run("valid payload normalizes category and RFC3339 date", func(t *testing.T) {
		got, err := ValidateAndNormalize(CreateInput{
			Amount:   25000,
			Category: "  makanan ",
			Date:     "2026-12-01T08:30:00Z",
			Notes:    "  Makan siang ",
		}, allowed)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got.Category != "Makanan" {
			t.Fatalf("got category %q, want Makanan", got.Category)
		}
		if got.Date != "2026-12-01" {
			t.Fatalf("got date %q, want 2026-12-01", got.Date)
		}
		if got.Notes != "Makan siang" {
			t.Fatalf("got notes %q", got.Notes)
		}
	})

	invalidCases := []struct {
		name string
		in   CreateInput
	}{
		{name: "zero amount", in: CreateInput{Amount: 0, Category: "Makanan", Date: "2026-12-01"}},
		{name: "negative amount", in: CreateInput{Amount: -100, Category: "Makanan", Date: "2026-12-01"}},
		{name: "empty category", in: CreateInput{Amount: 1000, Category: "", Date: "2026-12-01"}},
		{name: "unknown category", in: CreateInput{Amount: 1000, Category: "Crypto", Date: "2026-12-01"}},
		{name: "invalid date", in: CreateInput{Amount: 1000, Category: "Makanan", Date: "01-12-2026"}},
		{name: "invalid image url scheme", in: CreateInput{Amount: 1000, Category: "Makanan", Date: "2026-12-01", SourceImageURL: "javascript:alert(1)"}},
		{name: "notes too long", in: CreateInput{Amount: 1000, Category: "Makanan", Date: "2026-12-01", Notes: strings.Repeat("a", 501)}},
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
		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions", bytes.NewBufferString(`{"amount":1000,"category":"Makanan","date":"2026-12-01","user_id":"spoof"}`)), "u1")
		rec := httptest.NewRecorder()

		h.Create(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400 (%s)", rec.Code, rec.Body.String())
		}
	})

	t.Run("create succeeds and sets authenticated user_id", func(t *testing.T) {
		store := newMemoryStore()
		h := NewHandler(store, catStore)
		req := withUser(httptest.NewRequest(http.MethodPost, "/api/v1/transactions", bytes.NewBufferString(`{"amount":45000,"category":"Makanan","date":"2026-12-01","notes":"Kopi"}`)), "u1")
		rec := httptest.NewRecorder()

		h.Create(rec, req)
		if rec.Code != http.StatusCreated {
			t.Fatalf("got %d, want 201 (%s)", rec.Code, rec.Body.String())
		}

		var got Transaction
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if got.UserID != "u1" || got.Amount != 45000 || got.Category != "Makanan" {
			t.Fatalf("unexpected transaction: %+v", got)
		}
	})

	t.Run("list filters by user, month, and category", func(t *testing.T) {
		store := newMemoryStore(
			Transaction{ID: "1", UserID: "u1", Amount: 10000, Category: "Makanan", Date: "2026-12-01"},
			Transaction{ID: "2", UserID: "u1", Amount: 20000, Category: "Transport", Date: "2026-12-02"},
			Transaction{ID: "3", UserID: "u1", Amount: 30000, Category: "Makanan", Date: "2026-11-15"},
			Transaction{ID: "4", UserID: "u2", Amount: 50000, Category: "Makanan", Date: "2026-12-01"},
		)
		h := NewHandler(store, catStore)
		req := withUser(httptest.NewRequest(http.MethodGet, "/api/v1/transactions?month=2026-12&category=makanan", nil), "u1")
		rec := httptest.NewRecorder()

		h.List(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", rec.Code)
		}

		var got listResponse
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if len(got.Transactions) != 1 || got.Transactions[0].ID != "1" {
			t.Fatalf("unexpected list result: %+v", got.Transactions)
		}
	})

	t.Run("list rejects malformed month query with 400", func(t *testing.T) {
		h := NewHandler(newMemoryStore(), catStore)
		req := withUser(httptest.NewRequest(http.MethodGet, "/api/v1/transactions?month=12-2026", nil), "u1")
		rec := httptest.NewRecorder()

		h.List(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", rec.Code)
		}
	})

	t.Run("update enforces ownership and updates fields", func(t *testing.T) {
		store := newMemoryStore(
			Transaction{ID: "tx-1", UserID: "u1", Amount: 10000, Category: "Makanan", Date: "2026-12-01"},
			Transaction{ID: "tx-2", UserID: "u2", Amount: 10000, Category: "Makanan", Date: "2026-12-01"},
		)
		h := NewHandler(store, catStore)

		mux := http.NewServeMux()
		mux.HandleFunc("PUT /api/v1/transactions/{id}", h.Update)

		// Another user's transaction -> 403
		reqForbidden := withUser(httptest.NewRequest(http.MethodPut, "/api/v1/transactions/tx-2", bytes.NewBufferString(`{"amount":15000,"category":"Transport","date":"2026-12-02"}`)), "u1")
		recForbidden := httptest.NewRecorder()
		mux.ServeHTTP(recForbidden, reqForbidden)
		if recForbidden.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recForbidden.Code)
		}

		// Missing transaction -> 404
		reqMissing := withUser(httptest.NewRequest(http.MethodPut, "/api/v1/transactions/nope", bytes.NewBufferString(`{"amount":15000,"category":"Transport","date":"2026-12-02"}`)), "u1")
		recMissing := httptest.NewRecorder()
		mux.ServeHTTP(recMissing, reqMissing)
		if recMissing.Code != http.StatusNotFound {
			t.Fatalf("got %d, want 404", recMissing.Code)
		}

		// Own transaction -> 200
		reqOK := withUser(httptest.NewRequest(http.MethodPut, "/api/v1/transactions/tx-1", bytes.NewBufferString(`{"amount":15000,"category":"Transport","date":"2026-12-02","notes":"Ojek"}`)), "u1")
		recOK := httptest.NewRecorder()
		mux.ServeHTTP(recOK, reqOK)
		if recOK.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", recOK.Code, recOK.Body.String())
		}
	})

	t.Run("delete enforces ownership and deletes doc", func(t *testing.T) {
		store := newMemoryStore(
			Transaction{ID: "tx-1", UserID: "u1", Amount: 10000, Category: "Makanan", Date: "2026-12-01"},
			Transaction{ID: "tx-2", UserID: "u2", Amount: 10000, Category: "Makanan", Date: "2026-12-01"},
		)
		h := NewHandler(store, catStore)

		mux := http.NewServeMux()
		mux.HandleFunc("DELETE /api/v1/transactions/{id}", h.Delete)

		reqForbidden := withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/transactions/tx-2", nil), "u1")
		recForbidden := httptest.NewRecorder()
		mux.ServeHTTP(recForbidden, reqForbidden)
		if recForbidden.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recForbidden.Code)
		}

		reqOK := withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/transactions/tx-1", nil), "u1")
		recOK := httptest.NewRecorder()
		mux.ServeHTTP(recOK, reqOK)
		if recOK.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", recOK.Code)
		}
		if _, exists := store.items["tx-1"]; exists {
			t.Fatal("expected tx-1 to be deleted")
		}
	})
}
