package category

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"

	"cloud.google.com/go/firestore"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// TransactionType defines the 5 cashflow classification types.
type TransactionType string

const (
	TypeIncome     TransactionType = "INCOME"
	TypeExpense    TransactionType = "EXPENSE"
	TypeInvestment TransactionType = "INVESTMENT"
	TypeDebtIn     TransactionType = "DEBT_IN"
	TypeDebtOut    TransactionType = "DEBT_OUT"
)

var ValidTransactionTypes = []TransactionType{
	TypeIncome,
	TypeExpense,
	TypeInvestment,
	TypeDebtIn,
	TypeDebtOut,
}

var (
	ErrNotFound  = errors.New("category not found")
	ErrForbidden = errors.New("forbidden access to category")
	ErrLocked    = errors.New("category is locked (is_default is false); enable it before editing or deleting")
	ErrDuplicate = errors.New("category with the same name and type already exists")
)

var hexColorRegex = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

// ValidationError marks client-side input validation mistakes for HTTP 400.
type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string {
	return e.Message
}

// ParseTransactionType validates and normalizes a string into TransactionType.
func ParseTransactionType(raw string) (TransactionType, bool) {
	t := TransactionType(strings.ToUpper(strings.TrimSpace(raw)))
	for _, valid := range ValidTransactionTypes {
		if t == valid {
			return t, true
		}
	}
	return "", false
}

// Category represents a user-owned transaction category (seeded default or custom).
// When IsDefault is true, the category is active and can be edited/deleted.
// When IsDefault is false, the category is locked and CRUD edits/deletes are rejected.
type Category struct {
	ID        string          `json:"id" firestore:"id"`
	UserID    string          `json:"user_id" firestore:"user_id"`
	Name      string          `json:"name" firestore:"name"`
	Type      TransactionType `json:"type" firestore:"type"`
	ColorCode string          `json:"color_code" firestore:"color_code"`
	IsDefault bool            `json:"is_default" firestore:"is_default"`
	CreatedAt time.Time       `json:"created_at,omitempty" firestore:"created_at,omitempty"`
}

// CreateInput holds validated fields for creating or updating a category.
type CreateInput struct {
	Name      string          `json:"name"`
	Type      TransactionType `json:"type"`
	ColorCode string          `json:"color_code"`
}

// ToggleDefaultInput holds an optional desired boolean state for is_default.
type ToggleDefaultInput struct {
	IsDefault *bool `json:"is_default"`
}

// DefaultCategories defines the initial 7 starter categories seeded per user.
var DefaultCategories = []Category{
	// INCOME
	{ID: "income-salary", Name: "Salary", Type: TypeIncome, ColorCode: "#16a34a", IsDefault: true},

	// EXPENSE
	{ID: "expense-jatah-ortu", Name: "Jatah Ortu", Type: TypeExpense, ColorCode: "#e11d48", IsDefault: true},
	{ID: "expense-bensin", Name: "Bensin", Type: TypeExpense, ColorCode: "#e11d48", IsDefault: true},
	{ID: "expense-pulsa-kuota", Name: "Pulsa & Kuota", Type: TypeExpense, ColorCode: "#e11d48", IsDefault: true},

	// INVESTMENT
	{ID: "investment-cicil-emas", Name: "Cicil Emas", Type: TypeInvestment, ColorCode: "#eab308", IsDefault: true},

	// DEBT_IN (Hutang)
	{ID: "debt-in-hutang", Name: "Hutang", Type: TypeDebtIn, ColorCode: "#0284c7", IsDefault: true},

	// DEBT_OUT (Piutang)
	{ID: "debt-out-piutang", Name: "Piutang", Type: TypeDebtOut, ColorCode: "#9333ea", IsDefault: true},
}

// ValidateInput checks category create/update payload boundaries.
func ValidateInput(in CreateInput) (CreateInput, error) {
	name := strings.TrimSpace(in.Name)
	if name == "" {
		return CreateInput{}, &ValidationError{Message: "category name is required"}
	}
	if len(name) > 64 {
		return CreateInput{}, &ValidationError{Message: "category name must not exceed 64 characters"}
	}

	txType, ok := ParseTransactionType(string(in.Type))
	if !ok {
		return CreateInput{}, &ValidationError{Message: "type must be one of INCOME, EXPENSE, INVESTMENT, DEBT_IN, DEBT_OUT"}
	}

	color := strings.TrimSpace(in.ColorCode)
	if color == "" {
		color = "#64748b"
	}
	if !hexColorRegex.MatchString(color) {
		return CreateInput{}, &ValidationError{Message: "color_code must be a 6-digit hex color (e.g. #3b82f6)"}
	}

	return CreateInput{
		Name:      name,
		Type:      txType,
		ColorCode: strings.ToLower(color),
	}, nil
}

// Store manages user-owned categories (both seeded defaults and custom categories).
type Store interface {
	ListForUser(ctx context.Context, userID string, filterType TransactionType) ([]Category, error)
	Create(ctx context.Context, userID string, input CreateInput) (Category, error)
	Update(ctx context.Context, userID, id string, input CreateInput) (Category, error)
	Delete(ctx context.Context, userID, id string) error
	ToggleDefault(ctx context.Context, userID, id string, desired *bool) (Category, error)
}

// FirestoreStore implements Store against Cloud Firestore.
type FirestoreStore struct {
	client      *firestore.Client
	seededUsers sync.Map
}

// NewFirestoreStore constructs a Firestore-backed category store.
func NewFirestoreStore(client *firestore.Client) *FirestoreStore {
	return &FirestoreStore{client: client}
}

// ListForUser seeds initial DefaultCategories for the user on first access and returns all user-owned categories.
func (s *FirestoreStore) ListForUser(ctx context.Context, userID string, filterType TransactionType) ([]Category, error) {
	if s == nil || s.client == nil {
		return nil, fmt.Errorf("firestore client is not initialized")
	}

	col := s.client.Collection("categories")
	userCats, err := s.fetchUserCategories(ctx, col, userID)
	if err != nil {
		return nil, err
	}

	// Check whether initial default categories have already been seeded for this user.
	// Skip extra user document read once confirmed seeded in memory for this server process.
	_, alreadySeeded := s.seededUsers.Load(userID)
	var userDocRef *firestore.DocumentRef
	userDocExists := false
	if !alreadySeeded {
		userDocRef = s.client.Collection("users").Doc(userID)
		userSnap, userErr := userDocRef.Get(ctx)
		if userErr == nil {
			userDocExists = true
			if val, fieldErr := userSnap.DataAt("categories_seeded"); fieldErr == nil {
				if seeded, ok := val.(bool); ok && seeded {
					alreadySeeded = true
					s.seededUsers.Store(userID, true)
				}
			}
		} else if status.Code(userErr) != codes.NotFound {
			return nil, fmt.Errorf("failed to check user seeding flag for %s: %w", userID, userErr)
		}
	}

	if !alreadySeeded {
		existingKeys := make(map[string]struct{}, len(userCats))
		for _, c := range userCats {
			existingKeys[categoryKey(c.Type, c.Name)] = struct{}{}
		}

		now := time.Now().UTC()
		for _, def := range DefaultCategories {
			if _, exists := existingKeys[categoryKey(def.Type, def.Name)]; exists {
				continue
			}
			docID := userID + "_" + def.ID
			cat := Category{
				ID:        docID,
				UserID:    userID,
				Name:      def.Name,
				Type:      def.Type,
				ColorCode: def.ColorCode,
				IsDefault: true,
				CreatedAt: now,
			}
			if _, setErr := col.Doc(docID).Set(ctx, cat); setErr != nil {
				return nil, fmt.Errorf("failed to seed category %s for user %s: %w", docID, userID, setErr)
			}
			userCats = append(userCats, cat)
		}

		if userDocExists && userDocRef != nil {
			if _, updErr := userDocRef.Update(ctx, []firestore.Update{{Path: "categories_seeded", Value: true}}); updErr != nil {
				return nil, fmt.Errorf("failed to mark categories_seeded for user %s: %w", userID, updErr)
			}
			s.seededUsers.Store(userID, true)
		}
	}

	items := make([]Category, 0, len(userCats))
	for _, c := range userCats {
		if filterType == "" || c.Type == filterType {
			items = append(items, c)
		}
	}

	sort.SliceStable(items, func(i, j int) bool {
		if items[i].Type != items[j].Type {
			return items[i].Type < items[j].Type
		}
		if items[i].IsDefault != items[j].IsDefault {
			return items[i].IsDefault
		}
		return items[i].Name < items[j].Name
	})

	return items, nil
}

func (s *FirestoreStore) fetchUserCategories(ctx context.Context, col *firestore.CollectionRef, userID string) ([]Category, error) {
	iter := col.Where("user_id", "==", userID).Documents(ctx)
	defer iter.Stop()

	items := make([]Category, 0)
	for {
		snap, err := iter.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("failed to list categories for user %s: %w", userID, err)
		}
		var c Category
		if decodeErr := snap.DataTo(&c); decodeErr != nil {
			return nil, fmt.Errorf("failed to decode category %s: %w", snap.Ref.ID, decodeErr)
		}
		if c.ID == "" {
			c.ID = snap.Ref.ID
		}
		if c.Type == "" {
			c.Type = TypeExpense
		}
		items = append(items, c)
	}
	return items, nil
}

func categoryKey(t TransactionType, name string) string {
	return string(t) + "::" + strings.ToLower(strings.TrimSpace(name))
}

// Create inserts a new user-owned category with is_default=true (active/CRUD-able) after checking duplicates.
func (s *FirestoreStore) Create(ctx context.Context, userID string, input CreateInput) (Category, error) {
	if s == nil || s.client == nil {
		return Category{}, fmt.Errorf("firestore client is not initialized")
	}

	existing, err := s.ListForUser(ctx, userID, input.Type)
	if err != nil {
		return Category{}, err
	}
	for _, c := range existing {
		if strings.EqualFold(c.Name, input.Name) {
			return Category{}, ErrDuplicate
		}
	}

	docRef := s.client.Collection("categories").NewDoc()
	cat := Category{
		ID:        docRef.ID,
		UserID:    userID,
		Name:      input.Name,
		Type:      input.Type,
		ColorCode: input.ColorCode,
		IsDefault: true,
		CreatedAt: time.Now().UTC(),
	}

	if _, setErr := docRef.Set(ctx, cat); setErr != nil {
		return Category{}, fmt.Errorf("failed to create category %s: %w", docRef.ID, setErr)
	}
	return cat, nil
}

// Update modifies a category owned by userID only when is_default == true.
func (s *FirestoreStore) Update(ctx context.Context, userID, id string, input CreateInput) (Category, error) {
	if s == nil || s.client == nil {
		return Category{}, fmt.Errorf("firestore client is not initialized")
	}

	docRef := s.client.Collection("categories").Doc(id)
	snap, err := docRef.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return Category{}, ErrNotFound
		}
		return Category{}, fmt.Errorf("failed to load category %s: %w", id, err)
	}

	var current Category
	if decodeErr := snap.DataTo(&current); decodeErr != nil {
		return Category{}, fmt.Errorf("failed to decode category %s: %w", id, decodeErr)
	}
	if current.Type == "" {
		current.Type = TypeExpense
	}
	if current.UserID != userID {
		return Category{}, ErrForbidden
	}
	if !current.IsDefault {
		return Category{}, ErrLocked
	}

	existing, listErr := s.ListForUser(ctx, userID, input.Type)
	if listErr != nil {
		return Category{}, listErr
	}
	for _, c := range existing {
		if c.ID != id && strings.EqualFold(c.Name, input.Name) {
			return Category{}, ErrDuplicate
		}
	}

	updated := Category{
		ID:        id,
		UserID:    current.UserID,
		Name:      input.Name,
		Type:      input.Type,
		ColorCode: input.ColorCode,
		IsDefault: current.IsDefault,
		CreatedAt: current.CreatedAt,
	}

	var refsToSync []*firestore.DocumentRef
	if current.Name != updated.Name || current.Type != updated.Type {
		txIter := s.client.Collection("transactions").Where("user_id", "==", userID).Documents(ctx)
		defer txIter.Stop()

		for {
			txSnap, iterErr := txIter.Next()
			if iterErr == iterator.Done {
				break
			}
			if iterErr != nil {
				return Category{}, fmt.Errorf("failed to scan transactions for category sync %s: %w", id, iterErr)
			}

			var txData struct {
				Type     TransactionType `firestore:"type"`
				Category string          `firestore:"category"`
			}
			if decErr := txSnap.DataTo(&txData); decErr != nil {
				return Category{}, fmt.Errorf("failed to decode transaction %s during category sync: %w", txSnap.Ref.ID, decErr)
			}
			if ShouldSyncTransactionCategory(current, updated, txData.Type, txData.Category) {
				refsToSync = append(refsToSync, txSnap.Ref)
			}
		}
	}

	if err := s.commitCategoryAndSyncedTransactions(ctx, docRef, updated, refsToSync); err != nil {
		return Category{}, err
	}
	return updated, nil
}

// ShouldSyncTransactionCategory checks whether a transaction should be overridden when oldCat is updated to newCat.
func ShouldSyncTransactionCategory(oldCat, newCat Category, txType TransactionType, txCategory string) bool {
	if oldCat.Name == newCat.Name && oldCat.Type == newCat.Type {
		return false
	}
	effectiveType := txType
	if effectiveType == "" {
		effectiveType = TypeExpense
	}
	return effectiveType == oldCat.Type &&
		strings.EqualFold(strings.TrimSpace(txCategory), strings.TrimSpace(oldCat.Name))
}

func (s *FirestoreStore) commitCategoryAndSyncedTransactions(
	ctx context.Context,
	catRef *firestore.DocumentRef,
	updated Category,
	txRefs []*firestore.DocumentRef,
) error {
	const maxBatchOps = 500

	batch := s.client.Batch()
	batch.Set(catRef, updated)
	ops := 1

	txUpdates := []firestore.Update{
		{Path: "category", Value: updated.Name},
		{Path: "type", Value: string(updated.Type)},
	}

	for _, ref := range txRefs {
		if ops >= maxBatchOps {
			if _, err := batch.Commit(ctx); err != nil {
				return fmt.Errorf("failed to commit category sync batch: %w", err)
			}
			batch = s.client.Batch()
			ops = 0
		}
		batch.Update(ref, txUpdates)
		ops++
	}

	if _, err := batch.Commit(ctx); err != nil {
		return fmt.Errorf("failed to update category %s: %w", updated.ID, err)
	}
	return nil
}

// Delete removes a category owned by userID only when is_default == true.
func (s *FirestoreStore) Delete(ctx context.Context, userID, id string) error {
	if s == nil || s.client == nil {
		return fmt.Errorf("firestore client is not initialized")
	}

	docRef := s.client.Collection("categories").Doc(id)
	snap, err := docRef.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return ErrNotFound
		}
		return fmt.Errorf("failed to load category %s: %w", id, err)
	}

	var current Category
	if decodeErr := snap.DataTo(&current); decodeErr != nil {
		return fmt.Errorf("failed to decode category %s: %w", id, decodeErr)
	}
	if current.UserID != userID {
		return ErrForbidden
	}
	if !current.IsDefault {
		return ErrLocked
	}

	if _, delErr := docRef.Delete(ctx); delErr != nil {
		return fmt.Errorf("failed to delete category %s: %w", id, delErr)
	}
	return nil
}

// ToggleDefault updates the is_default flag of a user-owned category.
func (s *FirestoreStore) ToggleDefault(ctx context.Context, userID, id string, desired *bool) (Category, error) {
	if s == nil || s.client == nil {
		return Category{}, fmt.Errorf("firestore client is not initialized")
	}

	docRef := s.client.Collection("categories").Doc(id)
	snap, err := docRef.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return Category{}, ErrNotFound
		}
		return Category{}, fmt.Errorf("failed to load category %s: %w", id, err)
	}

	var current Category
	if decodeErr := snap.DataTo(&current); decodeErr != nil {
		return Category{}, fmt.Errorf("failed to decode category %s: %w", id, decodeErr)
	}
	if current.UserID != userID {
		return Category{}, ErrForbidden
	}

	next := !current.IsDefault
	if desired != nil {
		next = *desired
	}

	if _, updErr := docRef.Update(ctx, []firestore.Update{{Path: "is_default", Value: next}}); updErr != nil {
		return Category{}, fmt.Errorf("failed to toggle category %s: %w", id, updErr)
	}

	if current.ID == "" {
		current.ID = snap.Ref.ID
	}
	current.IsDefault = next
	return current, nil
}

type listResponse struct {
	Categories []Category `json:"categories"`
}

type deleteResponse struct {
	Deleted bool   `json:"deleted"`
	ID      string `json:"id"`
}

// Handler exposes HTTP endpoints for user categories.
type Handler struct {
	store Store
}

// NewHandler creates a category HTTP handler.
func NewHandler(store Store) *Handler {
	return &Handler{store: store}
}

// List returns user-owned categories, optionally filtered by ?type=.
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "category store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	var filterType TransactionType
	if rawType := strings.TrimSpace(r.URL.Query().Get("type")); rawType != "" {
		parsed, valid := ParseTransactionType(rawType)
		if !valid {
			httpx.WriteError(w, http.StatusBadRequest, "type must be one of INCOME, EXPENSE, INVESTMENT, DEBT_IN, DEBT_OUT")
			return
		}
		filterType = parsed
	}

	categories, err := h.store.ListForUser(r.Context(), authUser.UID, filterType)
	if err != nil {
		log.Printf("list categories error (%s): %v", authUser.UID, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to load categories")
		return
	}

	if categories == nil {
		categories = []Category{}
	}
	httpx.WriteJSON(w, http.StatusOK, listResponse{Categories: categories})
}

// Create validates and inserts a new user category with is_default=true.
func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "category store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	input, err := decodeAndValidate(w, r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	created, err := h.store.Create(r.Context(), authUser.UID, input)
	if err != nil {
		if errors.Is(err, ErrDuplicate) {
			httpx.WriteError(w, http.StatusConflict, err.Error())
			return
		}
		log.Printf("create category error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to create category")
		return
	}

	httpx.WriteJSON(w, http.StatusCreated, created)
}

// Update modifies a category belonging to the authenticated user when is_default == true.
func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "category store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "category id is required")
		return
	}

	input, err := decodeAndValidate(w, r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	updated, err := h.store.Update(r.Context(), authUser.UID, id, input)
	if err != nil {
		switch {
		case errors.Is(err, ErrNotFound):
			httpx.WriteError(w, http.StatusNotFound, err.Error())
		case errors.Is(err, ErrForbidden), errors.Is(err, ErrLocked):
			httpx.WriteError(w, http.StatusForbidden, err.Error())
		case errors.Is(err, ErrDuplicate):
			httpx.WriteError(w, http.StatusConflict, err.Error())
		default:
			log.Printf("update category error (%s, %s): %v", authUser.UID, id, err)
			httpx.WriteError(w, http.StatusInternalServerError, "failed to update category")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusOK, updated)
}

// Delete removes a category belonging to the authenticated user when is_default == true.
func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "category store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "category id is required")
		return
	}

	if err := h.store.Delete(r.Context(), authUser.UID, id); err != nil {
		switch {
		case errors.Is(err, ErrNotFound):
			httpx.WriteError(w, http.StatusNotFound, err.Error())
		case errors.Is(err, ErrForbidden), errors.Is(err, ErrLocked):
			httpx.WriteError(w, http.StatusForbidden, err.Error())
		default:
			log.Printf("delete category error (%s, %s): %v", authUser.UID, id, err)
			httpx.WriteError(w, http.StatusInternalServerError, "failed to delete category")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusOK, deleteResponse{Deleted: true, ID: id})
}

// ToggleDefault handles PATCH /api/v1/categories/{id}/toggle-default.
func (h *Handler) ToggleDefault(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "category store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "category id is required")
		return
	}

	var desired *bool
	if r.Body != nil {
		r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
		rawBody, readErr := io.ReadAll(r.Body)
		if readErr != nil {
			httpx.WriteError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		trimmed := bytes.TrimSpace(rawBody)
		if len(trimmed) > 0 {
			dec := json.NewDecoder(bytes.NewReader(trimmed))
			dec.DisallowUnknownFields()
			var payload ToggleDefaultInput
			if err := dec.Decode(&payload); err != nil {
				httpx.WriteError(w, http.StatusBadRequest, "invalid JSON payload")
				return
			}
			if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
				httpx.WriteError(w, http.StatusBadRequest, "payload must contain a single JSON object")
				return
			}
			desired = payload.IsDefault
		}
	}

	updated, err := h.store.ToggleDefault(r.Context(), authUser.UID, id, desired)
	if err != nil {
		switch {
		case errors.Is(err, ErrNotFound):
			httpx.WriteError(w, http.StatusNotFound, err.Error())
		case errors.Is(err, ErrForbidden):
			httpx.WriteError(w, http.StatusForbidden, err.Error())
		default:
			log.Printf("toggle category default error (%s, %s): %v", authUser.UID, id, err)
			httpx.WriteError(w, http.StatusInternalServerError, "failed to toggle category status")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusOK, updated)
}

func decodeAndValidate(w http.ResponseWriter, r *http.Request) (CreateInput, error) {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var raw CreateInput
	if err := dec.Decode(&raw); err != nil {
		return CreateInput{}, &ValidationError{Message: "invalid JSON payload"}
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return CreateInput{}, &ValidationError{Message: "payload must contain a single JSON object"}
	}
	return ValidateInput(raw)
}
