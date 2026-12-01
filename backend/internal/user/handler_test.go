package user

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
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
		h := NewHandler(stubStore{created: false})
		req := httptest.NewRequest(http.MethodPost, "/api/v1/users/sync", nil)
		req = req.WithContext(middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "u-1", Email: "a@b.com"}))
		rec := httptest.NewRecorder()

		h.Sync(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", rec.Code)
		}
	})
}
