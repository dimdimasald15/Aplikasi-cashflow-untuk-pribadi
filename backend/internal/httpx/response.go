package httpx

import (
	"encoding/json"
	"net/http"
	"strings"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type ErrorResponse struct {
	Error string `json:"error"`
}

// IsQuotaExceeded reports whether err represents a Firestore ResourceExhausted quota error.
func IsQuotaExceeded(err error) bool {
	if err == nil {
		return false
	}
	if st, ok := status.FromError(err); ok && st.Code() == codes.ResourceExhausted {
		return true
	}
	msg := err.Error()
	return strings.Contains(msg, "ResourceExhausted") || strings.Contains(msg, "Quota exceeded")
}

// WriteStoreError writes 429 when Firestore daily quota is exceeded, otherwise writes fallbackStatus + fallbackMessage.
func WriteStoreError(w http.ResponseWriter, err error, fallbackStatus int, fallbackMessage string) {
	if IsQuotaExceeded(err) {
		WriteError(
			w,
			http.StatusTooManyRequests,
			"Kuota harian Firestore terlampaui. Tunggu reset kuota harian Firebase (pukul 00:00 waktu Pasifik / ~15:00 WIB) atau upgrade project Firebase ke Blaze Plan.",
		)
		return
	}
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

// CORS wraps an http.Handler to allow browser requests from the configured frontend origin.
func CORS(allowedOrigin string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if allowedOrigin != "" {
			w.Header().Set("Access-Control-Allow-Origin", allowedOrigin)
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
