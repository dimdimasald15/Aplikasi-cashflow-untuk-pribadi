package category

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

type stubStore struct {
	items []Category
	err   error
}

func (s stubStore) ListOrSeed(_ context.Context) ([]Category, error) {
	if s.err != nil {
		return nil, s.err
	}
	return s.items, nil
}

func TestHandlerList(t *testing.T) {
	t.Run("nil store returns 503", func(t *testing.T) {
		h := NewHandler(nil)
		req := httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil)
		rec := httptest.NewRecorder()

		h.List(rec, req)
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("got %d, want 503", rec.Code)
		}
	})

	t.Run("store error returns 500", func(t *testing.T) {
		h := NewHandler(stubStore{err: errors.New("db error")})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil)
		rec := httptest.NewRecorder()

		h.List(rec, req)
		if rec.Code != http.StatusInternalServerError {
			t.Fatalf("got %d, want 500", rec.Code)
		}
	})

	t.Run("returns categories list", func(t *testing.T) {
		h := NewHandler(stubStore{items: DefaultCategories})
		req := httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil)
		rec := httptest.NewRecorder()

		h.List(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", rec.Code)
		}

		var got listResponse
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if len(got.Categories) != len(DefaultCategories) {
			t.Fatalf("got %d categories, want %d", len(got.Categories), len(DefaultCategories))
		}
	})
}
