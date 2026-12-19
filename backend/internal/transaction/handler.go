package transaction

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
)

const maxRequestBodyBytes = 1 << 20 // 1 MB

type listResponse struct {
	Transactions []Transaction `json:"transactions"`
}

type deleteResponse struct {
	Deleted bool   `json:"deleted"`
	ID      string `json:"id"`
}

type bulkDeleteRequest struct {
	IDs []string `json:"ids"`
}

type bulkDeleteResponse struct {
	DeletedCount int      `json:"deleted_count"`
	IDs          []string `json:"ids"`
}

// Handler exposes HTTP endpoints for transaction CRUD.
type Handler struct {
	store         Store
	categoryStore category.Store
}

// NewHandler creates a transaction HTTP handler.
func NewHandler(store Store, categoryStore category.Store) *Handler {
	return &Handler{
		store:         store,
		categoryStore: categoryStore,
	}
}

// List returns authenticated user's transactions filtered by optional month, type, category, or receipt.
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	month, err := ValidateMonthFilter(r.URL.Query().Get("month"))
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	var filterType category.TransactionType
	if rawType := strings.TrimSpace(r.URL.Query().Get("type")); rawType != "" {
		parsed, valid := category.ParseTransactionType(rawType)
		if !valid {
			httpx.WriteError(w, http.StatusBadRequest, "type must be one of INCOME, EXPENSE, INVESTMENT, DEBT_IN, DEBT_OUT")
			return
		}
		filterType = parsed
	}

	receiptID := strings.TrimSpace(r.URL.Query().Get("receipt_id"))
	if receiptID != "" {
		if id, ok := ExtractReceiptID("/api/v1/receipts/" + receiptID); !ok || id != receiptID {
			httpx.WriteError(w, http.StatusBadRequest, "invalid receipt_id")
			return
		}
	}

	filter := ListFilter{
		Month:     month,
		Type:      filterType,
		Category:  strings.TrimSpace(r.URL.Query().Get("category")),
		ReceiptID: receiptID,
	}

	items, err := h.store.List(r.Context(), authUser.UID, filter)
	if err != nil {
		log.Printf("list transactions error (%s): %v", authUser.UID, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to load transactions")
		return
	}

	if items == nil {
		items = []Transaction{}
	}
	httpx.WriteJSON(w, http.StatusOK, listResponse{Transactions: items})
}

// Create validates input and persists a new transaction for the authenticated user.
func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	input, err := h.decodeAndValidate(r.Context(), authUser.UID, w, r)
	if err != nil {
		var valErr *ValidationError
		if errors.As(err, &valErr) {
			httpx.WriteError(w, http.StatusBadRequest, valErr.Message)
			return
		}
		log.Printf("create transaction validation error: %v", err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to validate transaction")
		return
	}

	created, err := h.store.Create(r.Context(), authUser.UID, input)
	if err != nil {
		log.Printf("create transaction error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create transaction")
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, created)
}

// Update validates input and updates an existing transaction owned by the user.
func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "transaction id is required")
		return
	}

	input, err := h.decodeAndValidate(r.Context(), authUser.UID, w, r)
	if err != nil {
		var valErr *ValidationError
		if errors.As(err, &valErr) {
			httpx.WriteError(w, http.StatusBadRequest, valErr.Message)
			return
		}
		log.Printf("update transaction validation error: %v", err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to validate transaction")
		return
	}

	updated, err := h.store.Update(r.Context(), authUser.UID, id, input)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "transaction not found")
			return
		}
		if errors.Is(err, ErrForbidden) {
			httpx.WriteError(w, http.StatusForbidden, "forbidden")
			return
		}
		log.Printf("update transaction error (%s, %s): %v", authUser.UID, id, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to update transaction")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, updated)
}

// Delete removes an existing transaction owned by the user.
func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "transaction store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "transaction id is required")
		return
	}

	if err := h.store.Delete(r.Context(), authUser.UID, id); err != nil {
		if errors.Is(err, ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "transaction not found")
			return
		}
		if errors.Is(err, ErrForbidden) {
			httpx.WriteError(w, http.StatusForbidden, "forbidden")
			return
		}
		log.Printf("delete transaction error (%s, %s): %v", authUser.UID, id, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to delete transaction")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, deleteResponse{Deleted: true, ID: id})
}

// BulkDelete removes multiple transactions owned by the authenticated user using batch delete.
func (h *Handler) BulkDelete(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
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

	var raw bulkDeleteRequest
	if err := dec.Decode(&raw); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		httpx.WriteError(w, http.StatusBadRequest, "payload must contain a single JSON object")
		return
	}

	uniqueIDs, err := validateBulkDeleteIDs(raw.IDs)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	deletedCount, err := h.store.BulkDelete(r.Context(), authUser.UID, uniqueIDs)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "one or more transactions not found")
			return
		}
		if errors.Is(err, ErrForbidden) {
			httpx.WriteError(w, http.StatusForbidden, "forbidden")
			return
		}
		log.Printf("bulk delete transactions error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to bulk delete transactions")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, bulkDeleteResponse{
		DeletedCount: deletedCount,
		IDs:          uniqueIDs,
	})
}

func validateBulkDeleteIDs(rawIDs []string) ([]string, error) {
	if len(rawIDs) == 0 {
		return nil, errors.New("ids must contain at least one transaction id")
	}

	seen := make(map[string]struct{}, len(rawIDs))
	unique := make([]string, 0, len(rawIDs))
	for _, raw := range rawIDs {
		id := strings.TrimSpace(raw)
		if id == "" {
			return nil, errors.New("ids must not contain empty values")
		}
		if _, exists := seen[id]; exists {
			continue
		}
		seen[id] = struct{}{}
		unique = append(unique, id)
	}

	if len(unique) > maxBulkDeleteItems {
		return nil, fmt.Errorf("cannot bulk delete more than %d transactions at once", maxBulkDeleteItems)
	}
	return unique, nil
}

func (h *Handler) decodeAndValidate(ctx context.Context, userID string, w http.ResponseWriter, r *http.Request) (CreateInput, error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxRequestBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var raw CreateInput
	if err := dec.Decode(&raw); err != nil {
		return CreateInput{}, &ValidationError{Message: "invalid JSON payload"}
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return CreateInput{}, &ValidationError{Message: "payload must contain a single JSON object"}
	}

	allowed, err := h.allowedCategoriesByType(ctx, userID)
	if err != nil {
		return CreateInput{}, err
	}

	return ValidateAndNormalize(raw, allowed)
}

func (h *Handler) allowedCategoriesByType(ctx context.Context, userID string) (map[category.TransactionType][]string, error) {
	cats := category.DefaultCategories
	if h.categoryStore != nil {
		loaded, err := h.categoryStore.ListForUser(ctx, userID, "")
		if err != nil {
			return nil, err
		}
		cats = loaded
	}

	byType := make(map[category.TransactionType][]string)
	for _, c := range cats {
		if c.Name != "" && c.Type != "" {
			byType[c.Type] = append(byType[c.Type], c.Name)
		}
	}
	return byType, nil
}
