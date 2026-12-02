package category

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"cashflow-backend/internal/middleware"
)

type memoryStore struct {
	custom map[string]Category
	err    error
	seq    int
}

func newMemoryStore(seed ...Category) *memoryStore {
	m := make(map[string]Category, len(seed))
	for _, c := range seed {
		m[c.ID] = c
	}
	return &memoryStore{custom: m}
}

func (s *memoryStore) ListForUser(_ context.Context, userID string, filterType TransactionType) ([]Category, error) {
	if s.err != nil {
		return nil, s.err
	}
	out := make([]Category, 0, len(DefaultCategories)+len(s.custom))
	for _, c := range DefaultCategories {
		if filterType == "" || c.Type == filterType {
			out = append(out, c)
		}
	}
	for _, c := range s.custom {
		if c.UserID != userID {
			continue
		}
		if filterType == "" || c.Type == filterType {
			out = append(out, c)
		}
	}
	return out, nil
}

func (s *memoryStore) Create(_ context.Context, userID string, in CreateInput) (Category, error) {
	if s.err != nil {
		return Category{}, s.err
	}
	existing, _ := s.ListForUser(context.Background(), userID, in.Type)
	for _, c := range existing {
		if strings.EqualFold(c.Name, in.Name) {
			return Category{}, ErrDuplicate
		}
	}
	s.seq++
	id := "custom-" + string(rune('0'+s.seq))
	cat := Category{
		ID:        id,
		UserID:    userID,
		Name:      in.Name,
		Type:      in.Type,
		ColorCode: in.ColorCode,
		IsDefault: false,
		CreatedAt: time.Date(2026, 12, 2, 0, 0, 0, 0, time.UTC),
	}
	s.custom[id] = cat
	return cat, nil
}

func (s *memoryStore) Update(_ context.Context, userID, id string, in CreateInput) (Category, error) {
	for _, d := range DefaultCategories {
		if d.ID == id {
			return Category{}, ErrDefaultImmutable
		}
	}
	cur, ok := s.custom[id]
	if !ok {
		return Category{}, ErrNotFound
	}
	if cur.UserID != userID {
		return Category{}, ErrForbidden
	}
	cur.Name = in.Name
	cur.Type = in.Type
	cur.ColorCode = in.ColorCode
	s.custom[id] = cur
	return cur, nil
}

func (s *memoryStore) Delete(_ context.Context, userID, id string) error {
	for _, d := range DefaultCategories {
		if d.ID == id {
			return ErrDefaultImmutable
		}
	}
	cur, ok := s.custom[id]
	if !ok {
		return ErrNotFound
	}
	if cur.UserID != userID {
		return ErrForbidden
	}
	delete(s.custom, id)
	return nil
}

func withUser(req *http.Request, uid string) *http.Request {
	return req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{
		UID:   uid,
		Email: uid + "@example.com",
	}))
}

func TestDefaultCategoriesCoverage(t *testing.T) {
	counts := map[TransactionType]int{}
	for _, c := range DefaultCategories {
		counts[c.Type]++
	}
	if counts[TypeIncome] != 2 {
		t.Fatalf("expected 2 INCOME defaults, got %d", counts[TypeIncome])
	}
	if counts[TypeExpense] != 21 {
		t.Fatalf("expected 21 EXPENSE defaults, got %d", counts[TypeExpense])
	}
	if counts[TypeInvestment] != 1 {
		t.Fatalf("expected 1 INVESTMENT default, got %d", counts[TypeInvestment])
	}
	if counts[TypeDebtIn] != 1 {
		t.Fatalf("expected 1 DEBT_IN default, got %d", counts[TypeDebtIn])
	}
	if counts[TypeDebtOut] != 1 {
		t.Fatalf("expected 1 DEBT_OUT default, got %d", counts[TypeDebtOut])
	}
}

func TestHandlerCRUD(t *testing.T) {
	t.Run("nil store returns 503", func(t *testing.T) {
		h := NewHandler(nil)
		req := withUser(httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil), "u1")
		rec := httptest.NewRecorder()
		h.List(rec, req)
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("got %d, want 503", rec.Code)
		}
	})

	t.Run("list filters by type and returns 500 on store error", func(t *testing.T) {
		errStore := newMemoryStore()
		errStore.err = errors.New("db down")
		hErr := NewHandler(errStore)
		recErr := httptest.NewRecorder()
		hErr.List(recErr, withUser(httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil), "u1"))
		if recErr.Code != http.StatusInternalServerError {
			t.Fatalf("got %d, want 500", recErr.Code)
		}

		h := NewHandler(newMemoryStore())
		recBad := httptest.NewRecorder()
		h.List(recBad, withUser(httptest.NewRequest(http.MethodGet, "/api/v1/categories?type=INVALID", nil), "u1"))
		if recBad.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", recBad.Code)
		}

		recOK := httptest.NewRecorder()
		h.List(recOK, withUser(httptest.NewRequest(http.MethodGet, "/api/v1/categories?type=INVESTMENT", nil), "u1"))
		if recOK.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", recOK.Code)
		}
		var got listResponse
		if err := json.NewDecoder(recOK.Body).Decode(&got); err != nil {
			t.Fatalf("decode error: %v", err)
		}
		if len(got.Categories) != 1 || got.Categories[0].Name != "Cicil Emas" {
			t.Fatalf("unexpected investment categories: %+v", got.Categories)
		}
	})

	t.Run("create custom category validates input and rejects duplicates", func(t *testing.T) {
		h := NewHandler(newMemoryStore())

		// Invalid hex color -> 400
		recBad := httptest.NewRecorder()
		h.Create(recBad, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/categories", bytes.NewBufferString(`{"name":"Freelance","type":"INCOME","color_code":"red"}`)), "u1"))
		if recBad.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", recBad.Code)
		}

		// Duplicate default -> 409
		recDup := httptest.NewRecorder()
		h.Create(recDup, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/categories", bytes.NewBufferString(`{"name":"Salary","type":"INCOME","color_code":"#112233"}`)), "u1"))
		if recDup.Code != http.StatusConflict {
			t.Fatalf("got %d, want 409", recDup.Code)
		}

		// Valid custom -> 201
		recOK := httptest.NewRecorder()
		h.Create(recOK, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/categories", bytes.NewBufferString(`{"name":"Freelance","type":"INCOME","color_code":"#10B981"}`)), "u1"))
		if recOK.Code != http.StatusCreated {
			t.Fatalf("got %d, want 201 (%s)", recOK.Code, recOK.Body.String())
		}
	})

	t.Run("update and delete enforce ownership and block defaults", func(t *testing.T) {
		store := newMemoryStore(Category{
			ID: "c-u2", UserID: "u2", Name: "Saham", Type: TypeInvestment, ColorCode: "#111111",
		}, Category{
			ID: "c-u1", UserID: "u1", Name: "Saham", Type: TypeInvestment, ColorCode: "#222222",
		})
		h := NewHandler(store)

		mux := http.NewServeMux()
		mux.HandleFunc("PUT /api/v1/categories/{id}", h.Update)
		mux.HandleFunc("DELETE /api/v1/categories/{id}", h.Delete)

		// Default category cannot be edited -> 403
		recDef := httptest.NewRecorder()
		mux.ServeHTTP(recDef, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/categories/income-salary", bytes.NewBufferString(`{"name":"Gaji","type":"INCOME","color_code":"#111111"}`)), "u1"))
		if recDef.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recDef.Code)
		}

		// Another user's category cannot be deleted -> 403
		recOther := httptest.NewRecorder()
		mux.ServeHTTP(recOther, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/categories/c-u2", nil), "u1"))
		if recOther.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recOther.Code)
		}

		// Own custom category update -> 200
		recUpd := httptest.NewRecorder()
		mux.ServeHTTP(recUpd, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/categories/c-u1", bytes.NewBufferString(`{"name":"Reksadana","type":"INVESTMENT","color_code":"#0ea5e9"}`)), "u1"))
		if recUpd.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", recUpd.Code, recUpd.Body.String())
		}

		// Own custom category delete -> 200
		recDel := httptest.NewRecorder()
		mux.ServeHTTP(recDel, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/categories/c-u1", nil), "u1"))
		if recDel.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", recDel.Code)
		}
	})
}
