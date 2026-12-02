package category

import (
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
	ErrNotFound         = errors.New("category not found")
	ErrForbidden        = errors.New("forbidden access to category")
	ErrDefaultImmutable = errors.New("default categories cannot be modified or deleted")
	ErrDuplicate        = errors.New("category with the same name and type already exists")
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

// Category represents a default or user-defined transaction category.
type Category struct {
	ID        string          `json:"id" firestore:"id"`
	UserID    string          `json:"user_id,omitempty" firestore:"user_id"`
	Name      string          `json:"name" firestore:"name"`
	Type      TransactionType `json:"type" firestore:"type"`
	ColorCode string          `json:"color_code" firestore:"color_code"`
	IsDefault bool            `json:"is_default" firestore:"is_default"`
	CreatedAt time.Time       `json:"created_at,omitempty" firestore:"created_at,omitempty"`
}

// CreateInput holds validated fields for creating or updating a custom category.
type CreateInput struct {
	Name      string          `json:"name"`
	Type      TransactionType `json:"type"`
	ColorCode string          `json:"color_code"`
}

// DefaultCategories defines all built-in categories across the 5 transaction types.
var DefaultCategories = []Category{
	// INCOME
	{ID: "income-salary", Name: "Salary", Type: TypeIncome, ColorCode: "#16a34a", IsDefault: true},
	// {ID: "income-sell-data-token", Name: "Sell Data & Token Listrik", Type: TypeIncome, ColorCode: "#16a34a", IsDefault: true},

	// EXPENSE
	{ID: "expense-jatah-ortu", Name: "Jatah Ortu", Type: TypeExpense, ColorCode: "#e11d48", IsDefault: true},
	{ID: "expense-bensin", Name: "Bensin", Type: TypeExpense, ColorCode: "#e11d48", IsDefault: true},
	{ID: "expense-pulsa-kuota", Name: "Pulsa & Kuota", Type: TypeExpense, ColorCode: "#e11d48", IsDefault: true},
	// {ID: "expense-isi-saldo", Name: "Isi Saldo", Type: TypeExpense, ColorCode: "#6366f1", IsDefault: true},
	// {ID: "expense-education", Name: "Education", Type: TypeExpense, ColorCode: "#2563eb", IsDefault: true},
	// {ID: "expense-infaq", Name: "Infaq", Type: TypeExpense, ColorCode: "#14b8a6", IsDefault: true},
	// {ID: "expense-makan-minum", Name: "Makan/minum", Type: TypeExpense, ColorCode: "#ef4444", IsDefault: true},
	// {ID: "expense-nongkrong", Name: "Nongkrong", Type: TypeExpense, ColorCode: "#f59e0b", IsDefault: true},
	// {ID: "expense-medis", Name: "Medis", Type: TypeExpense, ColorCode: "#dc2626", IsDefault: true},
	// {ID: "expense-nonton", Name: "Nonton", Type: TypeExpense, ColorCode: "#ec4899", IsDefault: true},
	// {ID: "expense-wardrobe", Name: "Wardrobe", Type: TypeExpense, ColorCode: "#a855f7", IsDefault: true},
	// {ID: "expense-laundry", Name: "Laundry", Type: TypeExpense, ColorCode: "#06b6d4", IsDefault: true},
	// {ID: "expense-motor", Name: "Motor", Type: TypeExpense, ColorCode: "#ea580c", IsDefault: true},
	// {ID: "expense-perawatan", Name: "Perawatan", Type: TypeExpense, ColorCode: "#d946ef", IsDefault: true},
	// {ID: "expense-healing", Name: "Healing", Type: TypeExpense, ColorCode: "#8b5cf6", IsDefault: true},
	// {ID: "expense-beli-akun", Name: "Beli Akun", Type: TypeExpense, ColorCode: "#3b82f6", IsDefault: true},
	// {ID: "expense-snack", Name: "Snack", Type: TypeExpense, ColorCode: "#fb7185", IsDefault: true},
	// {ID: "expense-daily-stuff", Name: "Daily Stuff", Type: TypeExpense, ColorCode: "#84cc16", IsDefault: true},
	// {ID: "expense-parkir", Name: "Parkir", Type: TypeExpense, ColorCode: "#78716c", IsDefault: true},
	// {ID: "expense-device", Name: "Device", Type: TypeExpense, ColorCode: "#475569", IsDefault: true},
	// {ID: "expense-other", Name: "Other", Type: TypeExpense, ColorCode: "#64748b", IsDefault: true},

	// INVESTMENT
	{ID: "investment-cicil-emas", Name: "Cicil Emas", Type: TypeInvestment, ColorCode: "#eab308", IsDefault: true},

	// DEBT_IN (Hutang)
	{ID: "debt-in-hutang", Name: "Hutang", Type: TypeDebtIn, ColorCode: "#0284c7", IsDefault: true},

	// DEBT_OUT (Piutang)
	{ID: "debt-out-piutang", Name: "Piutang", Type: TypeDebtOut, ColorCode: "#9333ea", IsDefault: true},
}

// ValidateInput checks custom category create/update payload boundaries.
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

// Store retrieves default + user custom categories and manages user custom categories.
type Store interface {
	ListForUser(ctx context.Context, userID string, filterType TransactionType) ([]Category, error)
	Create(ctx context.Context, userID string, input CreateInput) (Category, error)
	Update(ctx context.Context, userID, id string, input CreateInput) (Category, error)
	Delete(ctx context.Context, userID, id string) error
}

// FirestoreStore implements Store against Cloud Firestore.
type FirestoreStore struct {
	client *firestore.Client
}

// NewFirestoreStore constructs a Firestore-backed category store.
func NewFirestoreStore(client *firestore.Client) *FirestoreStore {
	return &FirestoreStore{client: client}
}

// ListForUser ensures all DefaultCategories exist in Firestore and returns default + user custom categories.
func (s *FirestoreStore) ListForUser(ctx context.Context, userID string, filterType TransactionType) ([]Category, error) {
	if s == nil || s.client == nil {
		return nil, fmt.Errorf("firestore client is not initialized")
	}

	col := s.client.Collection("categories")

	// Load system default categories and seed any missing ones.
	defaultIter := col.Where("is_default", "==", true).Documents(ctx)
	defer defaultIter.Stop()

	defaultsByID := make(map[string]Category)
	for {
		snap, err := defaultIter.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("failed to list default categories: %w", err)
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
		defaultsByID[c.ID] = c
	}

	// Seed any missing default categories from the canonical 26-category catalog.
	for _, def := range DefaultCategories {
		if _, exists := defaultsByID[def.ID]; !exists {
			if _, err := col.Doc(def.ID).Set(ctx, def); err != nil {
				return nil, fmt.Errorf("failed to seed category %s: %w", def.ID, err)
			}
			defaultsByID[def.ID] = def
		}
	}

	// Load custom categories belonging to this user.
	customIter := col.Where("user_id", "==", userID).Documents(ctx)
	defer customIter.Stop()

	items := make([]Category, 0, len(defaultsByID))
	for _, def := range DefaultCategories {
		if c, ok := defaultsByID[def.ID]; ok {
			if filterType == "" || c.Type == filterType {
				items = append(items, c)
			}
		}
	}

	for {
		snap, err := customIter.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("failed to list custom categories for user %s: %w", userID, err)
		}
		var c Category
		if decodeErr := snap.DataTo(&c); decodeErr != nil {
			return nil, fmt.Errorf("failed to decode custom category %s: %w", snap.Ref.ID, decodeErr)
		}
		if c.ID == "" {
			c.ID = snap.Ref.ID
		}
		if c.IsDefault {
			continue
		}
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

// Create inserts a new custom category owned by userID after checking duplicates.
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
		IsDefault: false,
		CreatedAt: time.Now().UTC(),
	}

	if _, setErr := docRef.Set(ctx, cat); setErr != nil {
		return Category{}, fmt.Errorf("failed to create custom category %s: %w", docRef.ID, setErr)
	}
	return cat, nil
}

// Update modifies a custom category owned by userID. System default categories are immutable.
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
	if current.IsDefault || current.UserID == "" {
		return Category{}, ErrDefaultImmutable
	}
	if current.UserID != userID {
		return Category{}, ErrForbidden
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
		IsDefault: false,
		CreatedAt: current.CreatedAt,
	}

	if _, setErr := docRef.Set(ctx, updated); setErr != nil {
		return Category{}, fmt.Errorf("failed to update custom category %s: %w", id, setErr)
	}
	return updated, nil
}

// Delete removes a custom category owned by userID. System default categories cannot be deleted.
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
	if current.IsDefault || current.UserID == "" {
		return ErrDefaultImmutable
	}
	if current.UserID != userID {
		return ErrForbidden
	}

	if _, delErr := docRef.Delete(ctx); delErr != nil {
		return fmt.Errorf("failed to delete custom category %s: %w", id, delErr)
	}
	return nil
}

type listResponse struct {
	Categories []Category `json:"categories"`
}

type deleteResponse struct {
	Deleted bool   `json:"deleted"`
	ID      string `json:"id"`
}

// Handler exposes HTTP endpoints for default and custom categories.
type Handler struct {
	store Store
}

// NewHandler creates a category HTTP handler.
func NewHandler(store Store) *Handler {
	return &Handler{store: store}
}

// List returns default + user custom categories, optionally filtered by ?type=.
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
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load categories")
		return
	}

	if categories == nil {
		categories = []Category{}
	}
	httpx.WriteJSON(w, http.StatusOK, listResponse{Categories: categories})
}

// Create validates and inserts a new custom category for the authenticated user.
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

// Update modifies a custom category belonging to the authenticated user.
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
		case errors.Is(err, ErrForbidden), errors.Is(err, ErrDefaultImmutable):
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

// Delete removes a custom category belonging to the authenticated user.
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
		case errors.Is(err, ErrForbidden), errors.Is(err, ErrDefaultImmutable):
			httpx.WriteError(w, http.StatusForbidden, err.Error())
		default:
			log.Printf("delete category error (%s, %s): %v", authUser.UID, id, err)
			httpx.WriteError(w, http.StatusInternalServerError, "failed to delete category")
		}
		return
	}

	httpx.WriteJSON(w, http.StatusOK, deleteResponse{Deleted: true, ID: id})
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
