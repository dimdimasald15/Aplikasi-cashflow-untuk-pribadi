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
	"strings"
	"sync"
	"time"

	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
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
	ErrNotFound       = errors.New("category not found")
	ErrForbidden      = errors.New("forbidden access to category")
	ErrLocked         = errors.New("category is locked (is_default is false); enable it before editing or deleting")
	ErrDuplicate      = errors.New("category with the same name and type already exists")
	ErrBudgetConflict = errors.New("Sudah ada anggaran dengan nama itu di bulan yang sama")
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
	ID        string          `json:"id"`
	UserID    string          `json:"user_id"`
	Name      string          `json:"name"`
	Type      TransactionType `json:"type"`
	ColorCode string          `json:"color_code"`
	IsDefault bool            `json:"is_default"`
	CreatedAt time.Time       `json:"created_at,omitempty"`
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

// PostgresStore implements Store against PostgreSQL via pgxpool.
type PostgresStore struct {
	pool        *pgxpool.Pool
	seededUsers sync.Map
}

// NewPostgresStore constructs a PostgreSQL-backed category store.
func NewPostgresStore(pool *pgxpool.Pool) *PostgresStore {
	return &PostgresStore{pool: pool}
}

// ListForUser seeds initial DefaultCategories for the user on first access and returns all user-owned categories.
func (s *PostgresStore) ListForUser(ctx context.Context, userID string, filterType TransactionType) ([]Category, error) {
	if s == nil || s.pool == nil {
		return nil, fmt.Errorf("postgresql pool is not initialized")
	}

	if err := s.ensureSeeded(ctx, userID); err != nil {
		return nil, err
	}

	query := `
		SELECT id, user_id, name, type, color_code, is_default, created_at
		FROM categories
		WHERE user_id = $1
	`
	args := []any{userID}
	if filterType != "" {
		query += ` AND type = $2`
		args = append(args, string(filterType))
	}
	query += ` ORDER BY type ASC, is_default DESC, name ASC`

	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list categories for user %s: %w", userID, err)
	}
	defer rows.Close()

	items := make([]Category, 0)
	for rows.Next() {
		var c Category
		var rawType string
		if scanErr := rows.Scan(&c.ID, &c.UserID, &c.Name, &rawType, &c.ColorCode, &c.IsDefault, &c.CreatedAt); scanErr != nil {
			return nil, fmt.Errorf("failed to scan category row: %w", scanErr)
		}
		c.Type = TransactionType(rawType)
		if c.Type == "" {
			c.Type = TypeExpense
		}
		items = append(items, c)
	}
	if rowsErr := rows.Err(); rowsErr != nil {
		return nil, fmt.Errorf("failed iterating categories for user %s: %w", userID, rowsErr)
	}

	return items, nil
}

func (s *PostgresStore) ensureSeeded(ctx context.Context, userID string) error {
	if _, ok := s.seededUsers.Load(userID); ok {
		return nil
	}

	var alreadySeeded bool
	userExists := false
	err := s.pool.QueryRow(ctx, `SELECT categories_seeded FROM users WHERE uid = $1`, userID).Scan(&alreadySeeded)
	if err == nil {
		userExists = true
		if alreadySeeded {
			s.seededUsers.Store(userID, true)
			return nil
		}
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return fmt.Errorf("failed to check user seeding flag for %s: %w", userID, err)
	}

	// If user row does not exist yet but categories already exist, avoid re-seeding deleted defaults.
	if !userExists {
		var count int
		if cntErr := s.pool.QueryRow(ctx, `SELECT COUNT(*) FROM categories WHERE user_id = $1`, userID).Scan(&count); cntErr != nil {
			return fmt.Errorf("failed to check existing categories for %s: %w", userID, cntErr)
		}
		if count > 0 {
			s.seededUsers.Store(userID, true)
			return nil
		}
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to start seeding transaction for %s: %w", userID, err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	for _, def := range DefaultCategories {
		docID := userID + "_" + def.ID
		if _, insErr := tx.Exec(ctx, `
			INSERT INTO categories (id, user_id, name, type, color_code, is_default)
			VALUES ($1, $2, $3, $4, $5, TRUE)
			ON CONFLICT (user_id, type, LOWER(name)) DO NOTHING
		`, docID, userID, def.Name, string(def.Type), def.ColorCode); insErr != nil {
			return fmt.Errorf("failed to seed category %s for user %s: %w", docID, userID, insErr)
		}
	}

	if userExists {
		if _, updErr := tx.Exec(ctx, `UPDATE users SET categories_seeded = TRUE WHERE uid = $1`, userID); updErr != nil {
			return fmt.Errorf("failed to mark categories_seeded for user %s: %w", userID, updErr)
		}
	}

	if commitErr := tx.Commit(ctx); commitErr != nil {
		return fmt.Errorf("failed to commit category seeding for %s: %w", userID, commitErr)
	}

	if userExists {
		s.seededUsers.Store(userID, true)
	}
	return nil
}

// Create inserts a new user-owned category with is_default=true (active/CRUD-able) after checking duplicates.
func (s *PostgresStore) Create(ctx context.Context, userID string, input CreateInput) (Category, error) {
	if s == nil || s.pool == nil {
		return Category{}, fmt.Errorf("postgresql pool is not initialized")
	}

	if err := s.ensureSeeded(ctx, userID); err != nil {
		return Category{}, err
	}

	cat := Category{
		ID:        uuid.NewString(),
		UserID:    userID,
		Name:      input.Name,
		Type:      input.Type,
		ColorCode: input.ColorCode,
		IsDefault: true,
	}

	err := s.pool.QueryRow(ctx, `
		INSERT INTO categories (id, user_id, name, type, color_code, is_default)
		VALUES ($1, $2, $3, $4, $5, TRUE)
		RETURNING created_at
	`, cat.ID, cat.UserID, cat.Name, string(cat.Type), cat.ColorCode).Scan(&cat.CreatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			return Category{}, ErrDuplicate
		}
		return Category{}, fmt.Errorf("failed to create category %s: %w", cat.ID, err)
	}
	return cat, nil
}

// Update modifies a category owned by userID only when is_default == true,
// atomically syncing matching transactions when name or type changes.
func (s *PostgresStore) Update(ctx context.Context, userID, id string, input CreateInput) (Category, error) {
	if s == nil || s.pool == nil {
		return Category{}, fmt.Errorf("postgresql pool is not initialized")
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return Category{}, fmt.Errorf("failed to begin update category tx %s: %w", id, err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var current Category
	var rawType string
	err = tx.QueryRow(ctx, `
		SELECT id, user_id, name, type, color_code, is_default, created_at
		FROM categories
		WHERE id = $1
		FOR UPDATE
	`, id).Scan(&current.ID, &current.UserID, &current.Name, &rawType, &current.ColorCode, &current.IsDefault, &current.CreatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Category{}, ErrNotFound
		}
		return Category{}, fmt.Errorf("failed to load category %s: %w", id, err)
	}
	current.Type = TransactionType(rawType)
	if current.Type == "" {
		current.Type = TypeExpense
	}
	if current.UserID != userID {
		return Category{}, ErrForbidden
	}
	if !current.IsDefault {
		return Category{}, ErrLocked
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

	if _, updErr := tx.Exec(ctx, `
		UPDATE categories
		SET name = $1, type = $2, color_code = $3
		WHERE id = $4 AND user_id = $5
	`, updated.Name, string(updated.Type), updated.ColorCode, id, userID); updErr != nil {
		if isUniqueViolation(updErr) {
			return Category{}, ErrDuplicate
		}
		return Category{}, fmt.Errorf("failed to update category %s: %w", id, updErr)
	}

	if current.Name != updated.Name || current.Type != updated.Type {
		if _, syncErr := tx.Exec(ctx, `
			UPDATE transactions
			SET category = $1, type = $2
			WHERE user_id = $3 AND type = $4 AND LOWER(TRIM(category)) = LOWER(TRIM($5))
		`, updated.Name, string(updated.Type), userID, string(current.Type), current.Name); syncErr != nil {
			return Category{}, fmt.Errorf("failed to sync transactions for category %s: %w", id, syncErr)
		}
	}

	// Rename kategori EXPENSE juga memperbarui budgets milik user yang sama
	// (semua bulan, case-insensitive). Budgets hanya melacak transaksi EXPENSE,
	// jadi rename kategori tipe lain tidak menyentuh budgets — nama kategori
	// hanya unik per (user, tipe, nama), bukan global. Kalau nama baru sudah
	// dipakai budget lain di bulan yang sama, batalkan seluruh rename.
	if current.Type == TypeExpense && current.Name != updated.Name {
		if _, budgetErr := tx.Exec(ctx, `
			UPDATE budgets
			SET category = $1
			WHERE user_id = $2 AND LOWER(category) = LOWER($3)
		`, updated.Name, userID, current.Name); budgetErr != nil {
			if isUniqueViolation(budgetErr) {
				return Category{}, ErrBudgetConflict
			}
			return Category{}, fmt.Errorf("failed to rename budgets for category %s: %w", id, budgetErr)
		}
	}

	if commitErr := tx.Commit(ctx); commitErr != nil {
		return Category{}, fmt.Errorf("failed to commit category update %s: %w", id, commitErr)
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

// Delete removes a category owned by userID only when is_default == true.
func (s *PostgresStore) Delete(ctx context.Context, userID, id string) error {
	if s == nil || s.pool == nil {
		return fmt.Errorf("postgresql pool is not initialized")
	}

	var ownerID string
	var isDefault bool
	err := s.pool.QueryRow(ctx, `
		SELECT user_id, is_default
		FROM categories
		WHERE id = $1
	`, id).Scan(&ownerID, &isDefault)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return fmt.Errorf("failed to load category %s: %w", id, err)
	}
	if ownerID != userID {
		return ErrForbidden
	}
	if !isDefault {
		return ErrLocked
	}

	if _, delErr := s.pool.Exec(ctx, `DELETE FROM categories WHERE id = $1 AND user_id = $2`, id, userID); delErr != nil {
		return fmt.Errorf("failed to delete category %s: %w", id, delErr)
	}
	return nil
}

// ToggleDefault updates the is_default flag of a user-owned category.
func (s *PostgresStore) ToggleDefault(ctx context.Context, userID, id string, desired *bool) (Category, error) {
	if s == nil || s.pool == nil {
		return Category{}, fmt.Errorf("postgresql pool is not initialized")
	}

	var current Category
	var rawType string
	err := s.pool.QueryRow(ctx, `
		SELECT id, user_id, name, type, color_code, is_default, created_at
		FROM categories
		WHERE id = $1
	`, id).Scan(&current.ID, &current.UserID, &current.Name, &rawType, &current.ColorCode, &current.IsDefault, &current.CreatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Category{}, ErrNotFound
		}
		return Category{}, fmt.Errorf("failed to load category %s: %w", id, err)
	}
	current.Type = TransactionType(rawType)
	if current.UserID != userID {
		return Category{}, ErrForbidden
	}

	next := !current.IsDefault
	if desired != nil {
		next = *desired
	}

	if _, updErr := s.pool.Exec(ctx, `
		UPDATE categories
		SET is_default = $1
		WHERE id = $2 AND user_id = $3
	`, next, id, userID); updErr != nil {
		return Category{}, fmt.Errorf("failed to toggle category %s: %w", id, updErr)
	}

	current.IsDefault = next
	return current, nil
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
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
		case errors.Is(err, ErrBudgetConflict):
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
