package user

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

type stubStore struct {
	user    User
	created bool
	err     error
}

func (s stubStore) SyncUser(_ context.Context, uid, email string) (User, bool, error) {
	if s.err != nil {
		return User{}, false, s.err
	}
	u := s.user
	if u.UID == "" {
		u.UID = uid
		u.Email = email
		u.CreatedAt = time.Date(2026, 11, 30, 0, 0, 0, 0, time.UTC)
	}
	return u, s.created, nil
}

func (s stubStore) GetUser(_ context.Context, uid string) (User, error) {
	if s.err != nil {
		return User{}, s.err
	}
	u := s.user
	if u.UID == "" {
		u.UID = uid
	}
	return u, nil
}

func (s stubStore) UpdateInitialBalance(_ context.Context, uid, email string, initialBalance float64) (User, error) {
	if s.err != nil {
		return User{}, s.err
	}
	u := s.user
	if u.UID == "" {
		u.UID = uid
		u.Email = email
		u.CreatedAt = time.Date(2026, 11, 30, 0, 0, 0, 0, time.UTC)
	}
	u.InitialBalance = initialBalance
	return u, nil
}

func (s stubStore) UpdateProfile(_ context.Context, uid, email string, p Profile) (User, error) {
	return User{UID: uid, Email: email, Profile: p}, s.err
}

func TestHandlerSync(t *testing.T) {
	t.Run("nil store returns 503", func(t *testing.T) {
		h := NewHandler(nil)
		req := httptest.NewRequest(http.MethodPost, "/api/v1/users/sync", nil)
		rec := httptest.NewRecorder()

		h.Sync(rec, req)
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("got %d, want 503", rec.Code)
		}
	})

	t.Run("missing auth context returns 401", func(t *testing.T) {
		h := NewHandler(stubStore{})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/users/sync", nil)
		rec := httptest.NewRecorder()

		h.Sync(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("got %d, want 401", rec.Code)
		}
	})

	t.Run("missing email claim returns 400", func(t *testing.T) {
		h := NewHandler(stubStore{})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/users/sync", nil)
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1"}))
		rec := httptest.NewRecorder()

		h.Sync(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", rec.Code)
		}
	})

	t.Run("store error returns 500", func(t *testing.T) {
		h := NewHandler(stubStore{err: errors.New("firestore down")})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/users/sync", nil)
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
		rec := httptest.NewRecorder()

		h.Sync(rec, req)
		if rec.Code != http.StatusInternalServerError {
			t.Fatalf("got %d, want 500", rec.Code)
		}
	})

	t.Run("new user returns 201", func(t *testing.T) {
		h := NewHandler(stubStore{created: true})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/users/sync", nil)
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
		rec := httptest.NewRecorder()

		h.Sync(rec, req)
		if rec.Code != http.StatusCreated {
			t.Fatalf("got %d, want 201", rec.Code)
		}

		var got User
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if got.UID != "u-1" || got.Email != "a@b.com" {
			t.Fatalf("unexpected user: %+v", got)
		}
	})

	t.Run("existing user returns 200", func(t *testing.T) {
		h := NewHandler(stubStore{created: false, user: User{UID: "u-1", Email: "a@b.com", InitialBalance: 1500000}})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/users/sync", nil)
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
		rec := httptest.NewRecorder()

		h.Sync(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", rec.Code)
		}

		var got User
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode failed: %v", err)
		}
		if got.InitialBalance != 1500000 {
			t.Fatalf("got initial_balance %.0f, want 1500000", got.InitialBalance)
		}
	})
}

func TestHandlerUpdateInitialBalance(t *testing.T) {
	t.Run("rejects missing initial_balance with 400", func(t *testing.T) {
		h := NewHandler(stubStore{})
		req := httptest.NewRequest(http.MethodPatch, "/api/v1/users/initial-balance", bytes.NewBufferString(`{}`))
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
		rec := httptest.NewRecorder()

		h.UpdateInitialBalance(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", rec.Code)
		}
	})

	t.Run("rejects negative initial_balance with 400", func(t *testing.T) {
		h := NewHandler(stubStore{})
		req := httptest.NewRequest(http.MethodPatch, "/api/v1/users/initial-balance", bytes.NewBufferString(`{"initial_balance":-500}`))
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
		rec := httptest.NewRecorder()

		h.UpdateInitialBalance(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", rec.Code)
		}
	})

	t.Run("allows zero and positive initial_balance", func(t *testing.T) {
		h := NewHandler(stubStore{})

		for _, payload := range []string{`{"initial_balance":0}`, `{"initial_balance":2500000}`} {
			req := httptest.NewRequest(http.MethodPatch, "/api/v1/users/initial-balance", bytes.NewBufferString(payload))
			req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
			rec := httptest.NewRecorder()

			h.UpdateInitialBalance(rec, req)
			if rec.Code != http.StatusOK {
				t.Fatalf("payload %s: got %d, want 200 (%s)", payload, rec.Code, rec.Body.String())
			}
		}
	})
}

func TestHandlerUpdateProfile(t *testing.T) {
	cases := []struct {
		name, body string
		want       int
	}{
		{"valid", `{"display_name":" Dimas ","bio":"","avatar":"data:image/png;base64,aGk="}`, http.StatusOK},
		{"missing field", `{"display_name":"Dimas"}`, http.StatusBadRequest},
		{"name too long", `{"display_name":"` + strings.Repeat("a", 51) + `","bio":"","avatar":""}`, http.StatusBadRequest},
		{"remote avatar", `{"display_name":"","bio":"","avatar":"https://example.com/a.png"}`, http.StatusBadRequest},
		{"svg avatar", `{"display_name":"","bio":"","avatar":"data:image/svg+xml;base64,aGk="}`, http.StatusBadRequest},
		{"broken base64", `{"display_name":"","bio":"","avatar":"data:image/png;base64,@@"}`, http.StatusBadRequest},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPatch, "/api/v1/users/profile", bytes.NewBufferString(tc.body))
			req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
			rec := httptest.NewRecorder()

			NewHandler(stubStore{}).UpdateProfile(rec, req)
			if rec.Code != tc.want {
				t.Fatalf("got %d, want %d (%s)", rec.Code, tc.want, rec.Body.String())
			}
		})
	}
}
