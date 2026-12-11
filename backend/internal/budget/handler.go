package budget

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"strings"
	"time"

	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrNotFound  = errors.New("budget not found")
	ErrForbidden = errors.New("forbidden access to budget")
)

// Budget represents a monthly category budget along with aggregated spending for that month.
type Budget struct {
	ID         string    `json:"id"`
	UserID     string    `json:"user_id"`
	Category   string    `json:"category"`
	Month      string    `json:"month"` // YYYY-MM
	Amount     float64   `json:"amount"`
	Spent      float64   `json:"spent"`
	Remaining  float64   `json:"remaining"`
	Percentage float64   `json:"percentage"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

// UpsertInput holds validated fields for creating or updating a monthly budget.
type UpsertInput struct {
	Category string  `json:"category"`
	Month    string  `json:"month"`
	Amount   float64 `json:"amount"`
}

// ValidationError marks invalid client input for HTTP 400.
type ValidationError struct {
	Message string
}

func (e *ValidationError) Error() string {
	return e.Message
}

// ValidateUpsertInput validates category, month (YYYY-MM), and non-negative budget amount.
func ValidateUpsertInput(in UpsertInput) (UpsertInput, error) {
	cat := strings.TrimSpace(in.Category)
	if cat == "" {
		return UpsertInput{}, &ValidationError{Message: "category is required"}
	}
	if len(cat) > 64 {
		return UpsertInput{}, &ValidationError{Message: "category must not exceed 64 characters"}
	}

	month := strings.TrimSpace(in.Month)
	if _, err := time.Parse("2006-01", month); err != nil {
		return UpsertInput{}, &ValidationError{Message: "month must use YYYY-MM format"}
	}

	if math.IsNaN(in.Amount) || math.IsInf(in.Amount, 0) || in.Amount < 0 {
		return UpsertInput{}, &ValidationError{Message: "amount must be 0 or greater"}
	}

	return UpsertInput{
		Category: cat,
		Month:    month,
		Amount:   in.Amount,
	}, nil
}

// Store defines persistence operations for monthly category budgets.
type Store interface {
	List(ctx context.Context, userID, month string) ([]Budget, error)
	Upsert(ctx context.Context, userID string, input UpsertInput) (Budget, error)
	Delete(ctx context.Context, userID, id string) error
}

// PostgresStore implements Store against PostgreSQL via pgxpool.
type PostgresStore struct {
	pool *pgxpool.Pool
}

// NewPostgresStore creates a PostgreSQL-backed budget store.
func NewPostgresStore(pool *pgxpool.Pool) *PostgresStore {
	return &PostgresStore{pool: pool}
}

// List returns budgets for userID (optionally filtered by month YYYY-MM),
// joined with SQL SUM + GROUP BY realized EXPENSE spending from transactions.
func (s *PostgresStore) List(ctx context.Context, userID, month string) ([]Budget, error) {
	if s == nil || s.pool == nil {
		return nil, fmt.Errorf("postgresql pool is not initialized")
	}

	query := `
		WITH spent_by_cat AS (
			SELECT TO_CHAR(transaction_date, 'YYYY-MM') AS tx_month,
			       LOWER(category) AS lower_cat,
			       COALESCE(SUM(amount), 0)::bigint AS total_spent
			FROM transactions
			WHERE user_id = $1
			  AND type = 'EXPENSE'
			GROUP BY 1, 2
		)
		SELECT b.id, b.user_id, b.category, b.month, b.amount,
		       COALESCE(s.total_spent, 0)::bigint AS spent,
		       b.created_at, b.updated_at
		FROM budgets b
		LEFT JOIN spent_by_cat s
		  ON s.tx_month = b.month AND s.lower_cat = LOWER(b.category)
		WHERE b.user_id = $1
	`
	args := []any{userID}
	if month != "" {
		query += ` AND b.month = $2`
		args = append(args, month)
	}
	query += ` ORDER BY b.month DESC, b.category ASC`

	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list budgets for user %s: %w", userID, err)
	}
	defer rows.Close()

	items := make([]Budget, 0)
	for rows.Next() {
		var b Budget
		var amountInt, spentInt int64
		if scanErr := rows.Scan(
			&b.ID,
			&b.UserID,
			&b.Category,
			&b.Month,
			&amountInt,
			&spentInt,
			&b.CreatedAt,
			&b.UpdatedAt,
		); scanErr != nil {
			return nil, fmt.Errorf("failed to scan budget row: %w", scanErr)
		}
		b.Amount = float64(amountInt)
		b.Spent = float64(spentInt)
		b.Remaining = b.Amount - b.Spent
		if b.Amount > 0 {
			b.Percentage = math.Round((b.Spent/b.Amount)*10000.0) / 100.0
		}
		items = append(items, b)
	}
	if rowsErr := rows.Err(); rowsErr != nil {
		return nil, fmt.Errorf("failed iterating budgets for user %s: %w", userID, rowsErr)
	}
	return items, nil
}

// Upsert creates or updates a monthly category budget and returns it with realized spending.
func (s *PostgresStore) Upsert(ctx context.Context, userID string, input UpsertInput) (Budget, error) {
	if s == nil || s.pool == nil {
		return Budget{}, fmt.Errorf("postgresql pool is not initialized")
	}

	amountInt := int64(math.Round(input.Amount))
	newID := uuid.NewString()

	var b Budget
	var storedAmount int64
	err := s.pool.QueryRow(ctx, `
		INSERT INTO budgets (id, user_id, category, month, amount)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (user_id, month, LOWER(category)) DO UPDATE
		SET category = EXCLUDED.category,
		    amount = EXCLUDED.amount,
		    updated_at = NOW()
		RETURNING id, user_id, category, month, amount, created_at, updated_at
	`, newID, userID, input.Category, input.Month, amountInt).Scan(
		&b.ID,
		&b.UserID,
		&b.Category,
		&b.Month,
		&storedAmount,
		&b.CreatedAt,
		&b.UpdatedAt,
	)
	if err != nil {
		return Budget{}, fmt.Errorf("failed to upsert budget for user %s: %w", userID, err)
	}
	b.Amount = float64(storedAmount)

	var spentInt int64
	monthStart := b.Month + "-01"
	if spentErr := s.pool.QueryRow(ctx, `
		SELECT COALESCE(SUM(amount), 0)::bigint
		FROM transactions
		WHERE user_id = $1
		  AND type = 'EXPENSE'
		  AND LOWER(category) = LOWER($2)
		  AND transaction_date >= $3::date
		  AND transaction_date < ($3::date + INTERVAL '1 month')
	`, userID, b.Category, monthStart).Scan(&spentInt); spentErr != nil {
		return Budget{}, fmt.Errorf("failed to compute realized spending for budget %s: %w", b.ID, spentErr)
	}

	b.Spent = float64(spentInt)
	b.Remaining = b.Amount - b.Spent
	if b.Amount > 0 {
		b.Percentage = math.Round((b.Spent/b.Amount)*10000.0) / 100.0
	}
	return b, nil
}

// Delete removes a budget owned by userID.
func (s *PostgresStore) Delete(ctx context.Context, userID, id string) error {
	if s == nil || s.pool == nil {
		return fmt.Errorf("postgresql pool is not initialized")
	}

	var ownerID string
	err := s.pool.QueryRow(ctx, `SELECT user_id FROM budgets WHERE id = $1`, id).Scan(&ownerID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return fmt.Errorf("failed to load budget %s: %w", id, err)
	}
	if ownerID != userID {
		return ErrForbidden
	}

	if _, delErr := s.pool.Exec(ctx, `DELETE FROM budgets WHERE id = $1 AND user_id = $2`, id, userID); delErr != nil {
		return fmt.Errorf("failed to delete budget %s: %w", id, delErr)
	}
	return nil
}

type listResponse struct {
	Budgets []Budget `json:"budgets"`
}

type deleteResponse struct {
	Deleted bool   `json:"deleted"`
	ID      string `json:"id"`
}

// Handler exposes HTTP endpoints for monthly category budgets.
type Handler struct {
	store Store
}

// NewHandler creates a budget HTTP handler.
func NewHandler(store Store) *Handler {
	return &Handler{store: store}
}

// List returns authenticated user's budgets optionally filtered by ?month=YYYY-MM.
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "budget store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	month := strings.TrimSpace(r.URL.Query().Get("month"))
	if month != "" {
		if _, err := time.Parse("2006-01", month); err != nil {
			httpx.WriteError(w, http.StatusBadRequest, "month must use YYYY-MM format")
			return
		}
	}

	items, err := h.store.List(r.Context(), authUser.UID, month)
	if err != nil {
		log.Printf("list budgets error (%s): %v", authUser.UID, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to load budgets")
		return
	}
	if items == nil {
		items = []Budget{}
	}
	httpx.WriteJSON(w, http.StatusOK, listResponse{Budgets: items})
}

// Upsert validates and stores a monthly category budget for the authenticated user.
func (h *Handler) Upsert(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "budget store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var raw UpsertInput
	if err := dec.Decode(&raw); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		httpx.WriteError(w, http.StatusBadRequest, "payload must contain a single JSON object")
		return
	}

	input, err := ValidateUpsertInput(raw)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	saved, err := h.store.Upsert(r.Context(), authUser.UID, input)
	if err != nil {
		log.Printf("upsert budget error (%s): %v", authUser.UID, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to save budget")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, saved)
}

// Delete removes a budget owned by the authenticated user.
func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "budget store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "budget id is required")
		return
	}

	if err := h.store.Delete(r.Context(), authUser.UID, id); err != nil {
		if errors.Is(err, ErrNotFound) {
			httpx.WriteError(w, http.StatusNotFound, err.Error())
			return
		}
		if errors.Is(err, ErrForbidden) {
			httpx.WriteError(w, http.StatusForbidden, err.Error())
			return
		}
		log.Printf("delete budget error (%s, %s): %v", authUser.UID, id, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to delete budget")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, deleteResponse{Deleted: true, ID: id})
}
