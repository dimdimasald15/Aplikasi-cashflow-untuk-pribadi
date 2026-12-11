package httpx

import (
	"encoding/json"
	"net/http"
	"strings"
)

type ErrorResponse struct {
	Error string `json:"error"`
}

// WriteStoreError writes a standardized error response for repository/store failures.
func WriteStoreError(w http.ResponseWriter, _ error, fallbackStatus int, fallbackMessage string) {
	WriteError(w, fallbackStatus, fallbackMessage)
}

// WriteJSON serializes data as JSON and writes the HTTP status code.
func WriteJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

// WriteError writes a standardized JSON error payload.
func WriteError(w http.ResponseWriter, status int, message string) {
	WriteJSON(w, status, ErrorResponse{Error: message})
}

// CORS wraps an http.Handler to allow browser requests from one or more comma-separated origins.
func CORS(allowedOrigins string, next http.Handler) http.Handler {
	allowedSet := make(map[string]struct{})
	allowWildcard := false
	for _, raw := range strings.Split(allowedOrigins, ",") {
		origin := strings.TrimSpace(raw)
		if origin == "" {
			continue
		}
		if origin == "*" {
			allowWildcard = true
		}
		allowedSet[origin] = struct{}{}
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reqOrigin := strings.TrimSpace(r.Header.Get("Origin"))
		if allowWildcard {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		} else if reqOrigin != "" {
			if _, ok := allowedSet[reqOrigin]; ok {
				w.Header().Set("Access-Control-Allow-Origin", reqOrigin)
				w.Header().Add("Vary", "Origin")
			}
		} else if len(allowedSet) == 1 {
			for single := range allowedSet {
				w.Header().Set("Access-Control-Allow-Origin", single)
			}
		}

		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}
