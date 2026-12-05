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

type mockTx struct {
	id       string
	userID   string
	txType   TransactionType
	category string
}

type memoryStore struct {
	items  map[string]Category
	txs    []mockTx
	seeded map[string]bool
	err    error
	seq    int
}

func newMemoryStore(seed ...Category) *memoryStore {
	m := make(map[string]Category, len(seed))
	for _, c := range seed {
		m[c.ID] = c
	}
	return &memoryStore{
		items:  m,
		seeded: make(map[string]bool),
	}
}

func (s *memoryStore) ListForUser(_ context.Context, userID string, filterType TransactionType) ([]Category, error) {
	if s.err != nil {
		return nil, s.err
	}
	if !s.seeded[userID] {
		now := time.Date(2026, 12, 2, 0, 0, 0, 0, time.UTC)
		for _, def := range DefaultCategories {
			id := userID + "_" + def.ID
			if _, exists := s.items[id]; !exists {
				s.items[id] = Category{
					ID:        id,
					UserID:    userID,
					Name:      def.Name,
					Type:      def.Type,
					ColorCode: def.ColorCode,
					IsDefault: true,
					CreatedAt: now,
				}
			}
		}
		s.seeded[userID] = true
	}

	out := make([]Category, 0, len(s.items))
	for _, c := range s.items {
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
		IsDefault: true,
		CreatedAt: time.Date(2026, 12, 2, 0, 0, 0, 0, time.UTC),
	}
	s.items[id] = cat
	return cat, nil
}

func (s *memoryStore) Update(_ context.Context, userID, id string, in CreateInput) (Category, error) {
	cur, ok := s.items[id]
	if !ok {
		return Category{}, ErrNotFound
	}
	if cur.UserID != userID {
		return Category{}, ErrForbidden
	}
	if !cur.IsDefault {
		return Category{}, ErrLocked
	}
	old := cur
	cur.Name = in.Name
	cur.Type = in.Type
	cur.ColorCode = in.ColorCode
	s.items[id] = cur

	for i := range s.txs {
		if s.txs[i].userID != userID {
			continue
		}
		if ShouldSyncTransactionCategory(old, cur, s.txs[i].txType, s.txs[i].category) {
			s.txs[i].category = cur.Name
			s.txs[i].txType = cur.Type
		}
	}
	return cur, nil
}

func (s *memoryStore) Delete(_ context.Context, userID, id string) error {
	cur, ok := s.items[id]
	if !ok {
		return ErrNotFound
	}
	if cur.UserID != userID {
		return ErrForbidden
	}
	if !cur.IsDefault {
		return ErrLocked
	}
	delete(s.items, id)
	return nil
}

func (s *memoryStore) ToggleDefault(_ context.Context, userID, id string, desired *bool) (Category, error) {
	cur, ok := s.items[id]
	if !ok {
		return Category{}, ErrNotFound
	}
	if cur.UserID != userID {
		return Category{}, ErrForbidden
	}
	if desired != nil {
		cur.IsDefault = *desired
	} else {
		cur.IsDefault = !cur.IsDefault
	}
	s.items[id] = cur
	return cur, nil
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
	if counts[TypeIncome] != 1 {
		t.Fatalf("expected 1 INCOME default, got %d", counts[TypeIncome])
	}
	if counts[TypeExpense] != 3 {
		t.Fatalf("expected 3 EXPENSE defaults, got %d", counts[TypeExpense])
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

func TestHandlerCRUDAndLockToggle(t *testing.T) {
	t.Run("nil store returns 503", func(t *testing.T) {
		h := NewHandler(nil)
		req := withUser(httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil), "u1")
		rec := httptest.NewRecorder()
		h.List(rec, req)
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("got %d, want 503", rec.Code)
		}
	})

	t.Run("list seeds per-user categories and filters by type", func(t *testing.T) {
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
		if len(got.Categories) != 1 || got.Categories[0].Name != "Cicil Emas" || got.Categories[0].UserID != "u1" || !got.Categories[0].IsDefault {
			t.Fatalf("unexpected investment categories: %+v", got.Categories)
		}
	})

	t.Run("create category sets is_default true and rejects duplicates", func(t *testing.T) {
		h := NewHandler(newMemoryStore())

		// Invalid hex color -> 400
		recBad := httptest.NewRecorder()
		h.Create(recBad, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/categories", bytes.NewBufferString(`{"name":"Freelance","type":"INCOME","color_code":"red"}`)), "u1"))
		if recBad.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", recBad.Code)
		}

		// Duplicate seeded default -> 409
		recDup := httptest.NewRecorder()
		h.Create(recDup, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/categories", bytes.NewBufferString(`{"name":"Salary","type":"INCOME","color_code":"#112233"}`)), "u1"))
		if recDup.Code != http.StatusConflict {
			t.Fatalf("got %d, want 409", recDup.Code)
		}

		// Valid custom -> 201 with is_default == true
		recOK := httptest.NewRecorder()
		h.Create(recOK, withUser(httptest.NewRequest(http.MethodPost, "/api/v1/categories", bytes.NewBufferString(`{"name":"Freelance","type":"INCOME","color_code":"#10B981"}`)), "u1"))
		if recOK.Code != http.StatusCreated {
			t.Fatalf("got %d, want 201 (%s)", recOK.Code, recOK.Body.String())
		}
		var created Category
		if err := json.NewDecoder(recOK.Body).Decode(&created); err != nil {
			t.Fatalf("decode error: %v", err)
		}
		if !created.IsDefault {
			t.Fatalf("expected newly created category to have is_default=true")
		}
	})

	t.Run("toggle is_default controls CRUD lock and ownership is enforced", func(t *testing.T) {
		store := newMemoryStore(
			Category{ID: "c-u2", UserID: "u2", Name: "Saham", Type: TypeInvestment, ColorCode: "#111111", IsDefault: true},
			Category{ID: "c-u1", UserID: "u1", Name: "Saham", Type: TypeInvestment, ColorCode: "#222222", IsDefault: true},
		)
		h := NewHandler(store)

		mux := http.NewServeMux()
		mux.HandleFunc("PUT /api/v1/categories/{id}", h.Update)
		mux.HandleFunc("DELETE /api/v1/categories/{id}", h.Delete)
		mux.HandleFunc("PATCH /api/v1/categories/{id}/toggle-default", h.ToggleDefault)

		// Another user's category cannot be toggled or deleted -> 403
		recOtherToggle := httptest.NewRecorder()
		mux.ServeHTTP(recOtherToggle, withUser(httptest.NewRequest(http.MethodPatch, "/api/v1/categories/c-u2/toggle-default", nil), "u1"))
		if recOtherToggle.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recOtherToggle.Code)
		}
		recOtherDel := httptest.NewRecorder()
		mux.ServeHTTP(recOtherDel, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/categories/c-u2", nil), "u1"))
		if recOtherDel.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recOtherDel.Code)
		}

		// When is_default == true, update succeeds -> 200
		recUpd := httptest.NewRecorder()
		mux.ServeHTTP(recUpd, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/categories/c-u1", bytes.NewBufferString(`{"name":"Reksadana","type":"INVESTMENT","color_code":"#0ea5e9"}`)), "u1"))
		if recUpd.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", recUpd.Code, recUpd.Body.String())
		}

		// Toggle off (is_default -> false)
		recToggleOff := httptest.NewRecorder()
		mux.ServeHTTP(recToggleOff, withUser(httptest.NewRequest(http.MethodPatch, "/api/v1/categories/c-u1/toggle-default", nil), "u1"))
		if recToggleOff.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", recToggleOff.Code, recToggleOff.Body.String())
		}
		var toggled Category
		if err := json.NewDecoder(recToggleOff.Body).Decode(&toggled); err != nil {
			t.Fatalf("decode error: %v", err)
		}
		if toggled.IsDefault {
			t.Fatalf("expected is_default=false after toggle")
		}

		// Locked category (is_default == false) blocks update & delete -> 403
		recLockedUpd := httptest.NewRecorder()
		mux.ServeHTTP(recLockedUpd, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/categories/c-u1", bytes.NewBufferString(`{"name":"Obligasi","type":"INVESTMENT","color_code":"#0ea5e9"}`)), "u1"))
		if recLockedUpd.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recLockedUpd.Code)
		}
		recLockedDel := httptest.NewRecorder()
		mux.ServeHTTP(recLockedDel, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/categories/c-u1", nil), "u1"))
		if recLockedDel.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", recLockedDel.Code)
		}

		// Toggle back on explicitly -> true, then delete succeeds -> 200
		recToggleOn := httptest.NewRecorder()
		mux.ServeHTTP(recToggleOn, withUser(httptest.NewRequest(http.MethodPatch, "/api/v1/categories/c-u1/toggle-default", bytes.NewBufferString(`{"is_default":true}`)), "u1"))
		if recToggleOn.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", recToggleOn.Code)
		}
		recDel := httptest.NewRecorder()
		mux.ServeHTTP(recDel, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/categories/c-u1", nil), "u1"))
		if recDel.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", recDel.Code)
		}
	})

	t.Run("seeded default category can be edited and deleted when is_default is true", func(t *testing.T) {
		store := newMemoryStore()
		h := NewHandler(store)
		mux := http.NewServeMux()
		mux.HandleFunc("GET /api/v1/categories", h.List)
		mux.HandleFunc("PUT /api/v1/categories/{id}", h.Update)
		mux.HandleFunc("DELETE /api/v1/categories/{id}", h.Delete)

		// Trigger seeding
		recList := httptest.NewRecorder()
		mux.ServeHTTP(recList, withUser(httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil), "u1"))
		if recList.Code != http.StatusOK {
			t.Fatalf("list failed: %d", recList.Code)
		}

		// Edit seeded Salary
		recEdit := httptest.NewRecorder()
		mux.ServeHTTP(recEdit, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/categories/u1_income-salary", bytes.NewBufferString(`{"name":"Gaji Bulanan","type":"INCOME","color_code":"#16a34a"}`)), "u1"))
		if recEdit.Code != http.StatusOK {
			t.Fatalf("edit seeded category failed: %d (%s)", recEdit.Code, recEdit.Body.String())
		}

		// Delete seeded Salary
		recDel := httptest.NewRecorder()
		mux.ServeHTTP(recDel, withUser(httptest.NewRequest(http.MethodDelete, "/api/v1/categories/u1_income-salary", nil), "u1"))
		if recDel.Code != http.StatusOK {
			t.Fatalf("delete seeded category failed: %d (%s)", recDel.Code, recDel.Body.String())
		}
	})

	t.Run("updating category overrides matching transactions and respects type/user isolation", func(t *testing.T) {
		store := newMemoryStore(
			Category{ID: "c1", UserID: "u1", Name: "Bensin", Type: TypeExpense, ColorCode: "#e11d48", IsDefault: true},
		)
		store.txs = []mockTx{
			{id: "t1", userID: "u1", txType: TypeExpense, category: "bensin"},
			{id: "t2", userID: "u1", txType: "", category: "Bensin"},        // legacy empty type -> EXPENSE
			{id: "t3", userID: "u1", txType: TypeIncome, category: "Bensin"}, // different type -> untouched
			{id: "t4", userID: "u2", txType: TypeExpense, category: "Bensin"}, // different user -> untouched
		}
		h := NewHandler(store)

		mux := http.NewServeMux()
		mux.HandleFunc("PUT /api/v1/categories/{id}", h.Update)

		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, withUser(httptest.NewRequest(http.MethodPut, "/api/v1/categories/c1", bytes.NewBufferString(`{"name":"Transportasi & BBM","type":"INVESTMENT","color_code":"#3b82f6"}`)), "u1"))
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200 (%s)", rec.Code, rec.Body.String())
		}

		if store.txs[0].category != "Transportasi & BBM" || store.txs[0].txType != TypeInvestment {
			t.Fatalf("expected t1 synced to new category & type, got %+v", store.txs[0])
		}
		if store.txs[1].category != "Transportasi & BBM" || store.txs[1].txType != TypeInvestment {
			t.Fatalf("expected legacy t2 synced to new category & type, got %+v", store.txs[1])
		}
		if store.txs[2].category != "Bensin" || store.txs[2].txType != TypeIncome {
			t.Fatalf("expected t3 (different type) untouched, got %+v", store.txs[2])
		}
		if store.txs[3].category != "Bensin" || store.txs[3].userID != "u2" {
			t.Fatalf("expected t4 (different user) untouched, got %+v", store.txs[3])
		}
	})
}
