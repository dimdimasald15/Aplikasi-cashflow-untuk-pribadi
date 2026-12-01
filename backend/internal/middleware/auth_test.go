package middleware

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

type stubVerifier struct {
	user AuthUser
	err  error
}

func (s stubVerifier) VerifyIDToken(_ context.Context, _ string) (AuthUser, error) {
	return s.user, s.err
}

func TestRequireAuth(t *testing.T) {
	okHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, ok := UserFromContext(r.Context())
		if !ok {
			t.Fatal("expected user in context")
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(user.UID))
	})

	tests := []struct {
		name       string
		verifier   TokenVerifier
		authHeader string
		wantStatus int
		wantBody   string
	}{
		{
			name:       "nil verifier returns 503",
			verifier:   nil,
			authHeader: "Bearer abc",
			wantStatus: http.StatusServiceUnavailable,
		},
		{
			name:       "missing authorization header returns 401",
			verifier:   stubVerifier{user: AuthUser{UID: "u1"}},
			authHeader: "",
			wantStatus: http.StatusUnauthorized,
		},
		{
			name:       "non bearer header returns 401",
			verifier:   stubVerifier{user: AuthUser{UID: "u1"}},
			authHeader: "Basic abc",
			wantStatus: http.StatusUnauthorized,
		},
		{
			name:       "empty bearer token returns 401",
			verifier:   stubVerifier{user: AuthUser{UID: "u1"}},
			authHeader: "Bearer   ",
			wantStatus: http.StatusUnauthorized,
		},
		{
			name:       "invalid token returns 401",
			verifier:   stubVerifier{err: errors.New("expired")},
			authHeader: "Bearer bad-token",
			wantStatus: http.StatusUnauthorized,
		},
		{
			name:       "unconfigured verifier error returns 503",
			verifier:   stubVerifier{err: ErrAuthNotConfigured},
			authHeader: "Bearer some-token",
			wantStatus: http.StatusServiceUnavailable,
		},
		{
			name:       "valid token attaches user and passes",
			verifier:   stubVerifier{user: AuthUser{UID: "uid-123", Email: "user@example.com"}},
			authHeader: "Bearer valid-token",
			wantStatus: http.StatusOK,
			wantBody:   "uid-123",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/api/v1/categories", nil)
			if tc.authHeader != "" {
				req.Header.Set("Authorization", tc.authHeader)
			}
			rec := httptest.NewRecorder()

			RequireAuth(tc.verifier, okHandler).ServeHTTP(rec, req)

			if rec.Code != tc.wantStatus {
				t.Fatalf("got status %d, want %d (body: %s)", rec.Code, tc.wantStatus, rec.Body.String())
			}
			if tc.wantBody != "" && rec.Body.String() != tc.wantBody {
				t.Fatalf("got body %q, want %q", rec.Body.String(), tc.wantBody)
			}
		})
	}
}
