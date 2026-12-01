package middleware

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"cashflow-backend/internal/httpx"
)

// AuthUser represents the authenticated Firebase user extracted from a verified ID token.
type AuthUser struct {
	UID   string
	Email string
}

// TokenVerifier validates a Firebase ID token and returns the authenticated user claims.
type TokenVerifier interface {
	VerifyIDToken(ctx context.Context, idToken string) (AuthUser, error)
}

// ErrAuthNotConfigured indicates Firebase Auth Admin SDK is not initialized on the server.
var ErrAuthNotConfigured = errors.New("firebase auth is not configured")

type contextKey string

const authUserContextKey contextKey = "authUser"

// UserFromContext retrieves the authenticated user attached by RequireAuth.
func UserFromContext(ctx context.Context) (AuthUser, bool) {
	user, ok := ctx.Value(authUserContextKey).(AuthUser)
	return user, ok
}

// ContextWithUser returns a copy of ctx with the given AuthUser attached (useful in tests).
func ContextWithUser(ctx context.Context, user AuthUser) context.Context {
	return context.WithValue(ctx, authUserContextKey, user)
}

// RequireAuth verifies the Bearer Firebase ID token and attaches AuthUser to the request context.
func RequireAuth(verifier TokenVerifier, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if verifier == nil {
			httpx.WriteError(w, http.StatusServiceUnavailable, "firebase auth is not configured on backend")
			return
		}

		token, ok := extractBearerToken(r.Header.Get("Authorization"))
		if !ok {
			httpx.WriteError(w, http.StatusUnauthorized, "missing or invalid authorization header")
			return
		}

		user, err := verifier.VerifyIDToken(r.Context(), token)
		if err != nil {
			if errors.Is(err, ErrAuthNotConfigured) {
				httpx.WriteError(w, http.StatusServiceUnavailable, "firebase auth is not configured on backend")
				return
			}
			httpx.WriteError(w, http.StatusUnauthorized, "invalid or expired token")
			return
		}

		if user.UID == "" {
			httpx.WriteError(w, http.StatusUnauthorized, "token missing subject uid")
			return
		}

		ctx := ContextWithUser(r.Context(), user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func extractBearerToken(header string) (string, bool) {
	if header == "" {
		return "", false
	}
	parts := strings.SplitN(header, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return "", false
	}
	token := strings.TrimSpace(parts[1])
	if token == "" {
		return "", false
	}
	return token, true
}
