package budget

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"cashflow-backend/internal/middleware"
)

type memoryStore struct {
	items map[string]Budget
	seq   int
}

func newMemoryStore() *memoryStore {
	return &memoryStore{items: make(map[string]Budget)}
}

func (s *memoryStore) List(_ context.Context, userID, month string) ([]Budget, error) {
	var out []Budget
	for _, b := range s.items {
		if b.UserID != userID {
			continue
		}
		if month != "" && b.Month != month {
			continue
		}
		out = append(out, b)
	}
	return out, nil
}

func (s *memoryStore) Upsert(_ context.Context, userID string, in UpsertInput) (Budget, error) {
	s.seq++
	id := "bdg-1"
	b := Budget{
		ID:        id,
		UserID:    userID,
		Category:  in.Category,
		Month:     in.Month,
		Amount:    in.Amount,
		Remaining: in.Amount,
		CreatedAt: time.Now().UTC(),
		UpdatedAt: time.Now().UTC(),
	}
	s.items[id] = b
	return b, nil
}

func (s *memoryStore) Delete(_ context.Context, userID, id string) error {
	b, ok := s.items[id]
	if !ok {
		return ErrNotFound
	}
	if b.UserID != userID {
		return ErrForbidden
	}
	delete(s.items, id)
	return nil
}

func withUser(req *http.Request, uid string) *http.Request {
	return req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{
		UID:   uid,
		Email: uid + "@example.com",
	}))
}

func TestBudgetHandlerCRUD(t *testing.T) {
	h := NewHandler(newMemoryStore())

	// Invalid month format -> 400
	recBad := httptest.NewRecorder()
	h.Upsert(recBad, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/budgets", bytes.NewBufferString(`{"category":"Bensin","month":"12-2026","amount":500000}`)), "u1"))
	if recBad.Code != http.StatusBadRequest {
		t.Fatalf("got %d, want 400", recBad.Code)
	}

	// Valid upsert -> 200
	recOK := httptest.NewRecorder()
	h.Upsert(recOK, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/budgets", bytes.NewBufferString(`{"category":"Bensin","month":"2026-12","amount":500000}`)), "u1"))
	if recOK.Code != http.StatusOK {
		t.Fatalf("got %d, want 200 (%s)", recOK.Code, recOK.Body.String())
	}

	// List -> 200
	recList := httptest.NewRecorder()
	h.List(recList, withUser(httptest.NewRequest(http.MethodGet, "/api/v1/budgets?month=2026-12", nil), "u1"))
	if recList.Code != http.StatusOK {
		t.Fatalf("got %d, want 200", recList.Code)
	}
	var got listResponse
	if err := json.NewDecoder(recList.Body).Decode(&got); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if len(got.Budgets) != 1 || got.Budgets[0].Amount != 500000 {
		t.Fatalf("unexpected budgets: %+v", got.Budgets)
	}

	// Another user cannot delete -> 403
	mux := http.NewServeMux()
	mux.HandleFunc("DELETE /api/v1/budgets/{id}", h.Delete)
	recForb := httptest.NewRecorder()
	mux.ServeHTTP(recForb, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/budgets/bdg-1", nil), "u2"))
	if recForb.Code != http.StatusForbidden {
		t.Fatalf("got %d, want 403", recForb.Code)
	}

	// Owner delete -> 200
	recDel := httptest.NewRecorder()
	mux.ServeHTTP(recDel, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/budgets/bdg-1", nil), "u1"))
	if recDel.Code != http.StatusOK {
		t.Fatalf("got %d, want 200", recDel.Code)
	}
}
