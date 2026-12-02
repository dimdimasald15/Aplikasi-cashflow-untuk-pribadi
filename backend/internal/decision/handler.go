package decision

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"time"

	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/transaction"
)

const maxRequestBodyBytes = 64 << 10

// Handler exposes SPK purchase evaluation endpoints.
type Handler struct {
	txStore transaction.Store
	now     func() time.Time
}

// NewHandler creates a decision HTTP handler backed by transaction.Store.
func NewHandler(txStore transaction.Store) *Handler {
	return &Handler{
		txStore: txStore,
		now:     time.Now,
	}
}

// Evaluate computes whether an authenticated user should buy or hold a tertiary item.
func (h *Handler) Evaluate(w http.ResponseWriter, r *http.Request) {
	if h.txStore == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxRequestBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var raw EvaluateInput
	if err := dec.Decode(&raw); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		httpx.WriteError(w, http.StatusBadRequest, "payload must contain a single JSON object")
		return
	}

	input, err := ValidateInput(raw)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	txs, err := h.txStore.List(r.Context(), authUser.UID, transaction.ListFilter{})
	if err != nil {
		log.Printf("decision evaluate load transactions error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load transactions for evaluation")
		return
	}

	currentMonth := h.now().Format("2006-01")
	result := Evaluate(input, txs, currentMonth)
	httpx.WriteJSON(w, http.StatusOK, result)
}
