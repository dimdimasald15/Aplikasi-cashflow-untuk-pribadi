package user

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"time"

	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ErrNotFound indicates the user profile does not exist in PostgreSQL.
var ErrNotFound = errors.New("user not found")

// User represents a registered application user stored in PostgreSQL.
type User struct {
	UID              string    `json:"uid"`
	Email            string    `json:"email"`
	InitialBalance   float64   `json:"initial_balance"`
	CategoriesSeeded bool      `json:"categories_seeded,omitempty"`
	CreatedAt        time.Time `json:"created_at"`
}

// Store persists and retrieves user profiles.
type Store interface {
	SyncUser(ctx context.Context, uid, email string) (User, bool, error)
	GetUser(ctx context.Context, uid string) (User, error)
	UpdateInitialBalance(ctx context.Context, uid, email string, initialBalance float64) (User, error)
}

// PostgresStore implements Store using PostgreSQL via pgxpool.
type PostgresStore struct {
	pool *pgxpool.Pool
}

// NewPostgresStore constructs a PostgreSQL-backed user store.
func NewPostgresStore(pool *pgxpool.Pool) *PostgresStore {
	return &PostgresStore{pool: pool}
}

// SyncUser creates the user row on first sign-in or updates email if needed.
func (s *PostgresStore) SyncUser(ctx context.Context, uid, email string) (User, bool, error) {
	if s == nil || s.pool == nil {
		return User{}, false, fmt.Errorf("postgresql pool is not initialized")
	}

	var u User
	var initBal int64
	err := s.pool.QueryRow(ctx, `
		SELECT uid, email, initial_balance, categories_seeded, created_at
		FROM users
		WHERE uid = $1
	`, uid).Scan(&u.UID, &u.Email, &initBal, &u.CategoriesSeeded, &u.CreatedAt)

	if err != nil {
		if !errors.Is(err, pgx.ErrNoRows) {
			return User{}, false, fmt.Errorf("failed to fetch user %s: %w", uid, err)
		}

		err = s.pool.QueryRow(ctx, `
			INSERT INTO users (uid, email, initial_balance, categories_seeded)
			VALUES ($1, $2, 0, FALSE)
			ON CONFLICT (uid) DO UPDATE SET email = EXCLUDED.email
			RETURNING uid, email, initial_balance, categories_seeded, created_at
		`, uid, email).Scan(&u.UID, &u.Email, &initBal, &u.CategoriesSeeded, &u.CreatedAt)
		if err != nil {
			return User{}, false, fmt.Errorf("failed to create user %s: %w", uid, err)
		}
		u.InitialBalance = float64(initBal)
		return u, true, nil
	}

	u.InitialBalance = float64(initBal)
	if u.Email != email {
		if _, updErr := s.pool.Exec(ctx, `UPDATE users SET email = $2 WHERE uid = $1`, uid, email); updErr != nil {
			return User{}, false, fmt.Errorf("failed to update user %s email: %w", uid, updErr)
		}
		u.Email = email
	}
	return u, false, nil
}

// GetUser retrieves a user profile by UID.
func (s *PostgresStore) GetUser(ctx context.Context, uid string) (User, error) {
	if s == nil || s.pool == nil {
		return User{}, fmt.Errorf("postgresql pool is not initialized")
	}

	var u User
	var initBal int64
	err := s.pool.QueryRow(ctx, `
		SELECT uid, email, initial_balance, categories_seeded, created_at
		FROM users
		WHERE uid = $1
	`, uid).Scan(&u.UID, &u.Email, &initBal, &u.CategoriesSeeded, &u.CreatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return User{}, ErrNotFound
		}
		return User{}, fmt.Errorf("failed to fetch user %s: %w", uid, err)
	}
	u.InitialBalance = float64(initBal)
	return u, nil
}

// UpdateInitialBalance sets initial_balance on the user's profile (creating the row if missing).
func (s *PostgresStore) UpdateInitialBalance(ctx context.Context, uid, email string, initialBalance float64) (User, error) {
	if s == nil || s.pool == nil {
		return User{}, fmt.Errorf("postgresql pool is not initialized")
	}

	balInt := int64(math.Round(initialBalance))
	var u User
	var storedBal int64
	err := s.pool.QueryRow(ctx, `
		INSERT INTO users (uid, email, initial_balance, categories_seeded)
		VALUES ($1, $2, $3, FALSE)
		ON CONFLICT (uid) DO UPDATE SET initial_balance = EXCLUDED.initial_balance
		RETURNING uid, email, initial_balance, categories_seeded, created_at
	`, uid, email, balInt).Scan(&u.UID, &u.Email, &storedBal, &u.CategoriesSeeded, &u.CreatedAt)
	if err != nil {
		return User{}, fmt.Errorf("failed to update initial_balance for user %s: %w", uid, err)
	}
	u.InitialBalance = float64(storedBal)
	return u, nil
}

type updateInitialBalanceRequest struct {
	InitialBalance *float64 `json:"initial_balance"`
}

// Handler exposes HTTP endpoints for user synchronization and settings.
type Handler struct {
	store Store
}

// NewHandler creates a user HTTP handler.
func NewHandler(store Store) *Handler {
	return &Handler{store: store}
}

// Sync ensures the authenticated user exists in PostgreSQL and returns their profile.
func (h *Handler) Sync(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "user store is not configured")
		return
	}

	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if authUser.Email == "" {
		httpx.WriteError(w, http.StatusBadRequest, "authenticated token missing email claim")
		return
	}

	u, created, err := h.store.SyncUser(r.Context(), authUser.UID, authUser.Email)
	if err != nil {
		log.Printf("user sync error (%s): %v", authUser.UID, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to sync user profile")
		return
	}

	code := http.StatusOK
	if created {
		code = http.StatusCreated
	}
	httpx.WriteJSON(w, code, u)
}

// UpdateInitialBalance updates the user's opening balance (initial_balance) for cashflow carry-over.
func (h *Handler) UpdateInitialBalance(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "user store is not configured")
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

	var raw updateInitialBalanceRequest
	if err := dec.Decode(&raw); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		httpx.WriteError(w, http.StatusBadRequest, "payload must contain a single JSON object")
		return
	}
	if raw.InitialBalance == nil {
		httpx.WriteError(w, http.StatusBadRequest, "initial_balance is required")
		return
	}
	val := *raw.InitialBalance
	if math.IsNaN(val) || math.IsInf(val, 0) || val < 0 {
		httpx.WriteError(w, http.StatusBadRequest, "initial_balance must be 0 or greater")
		return
	}

	u, err := h.store.UpdateInitialBalance(r.Context(), authUser.UID, authUser.Email, val)
	if err != nil {
		log.Printf("update initial balance error (%s): %v", authUser.UID, err)
		httpx.WriteStoreError(w, err, http.StatusInternalServerError, "failed to update initial balance")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, u)
}
