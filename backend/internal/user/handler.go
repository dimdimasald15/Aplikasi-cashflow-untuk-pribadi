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

	"cloud.google.com/go/firestore"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// ErrNotFound indicates the user profile document does not exist in Firestore.
var ErrNotFound = errors.New("user not found")

// User represents a registered application user stored in Firestore.
type User struct {
	UID              string    `json:"uid" firestore:"uid"`
	Email            string    `json:"email" firestore:"email"`
	InitialBalance   float64   `json:"initial_balance" firestore:"initial_balance"`
	CategoriesSeeded bool      `json:"categories_seeded,omitempty" firestore:"categories_seeded,omitempty"`
	CreatedAt        time.Time `json:"created_at" firestore:"created_at"`
}

// Store persists and retrieves user profiles.
type Store interface {
	SyncUser(ctx context.Context, uid, email string) (User, bool, error)
	GetUser(ctx context.Context, uid string) (User, error)
	UpdateInitialBalance(ctx context.Context, uid, email string, initialBalance float64) (User, error)
}

// FirestoreStore implements Store using Cloud Firestore.
type FirestoreStore struct {
	client *firestore.Client
}

// NewFirestoreStore constructs a Firestore-backed user store.
func NewFirestoreStore(client *firestore.Client) *FirestoreStore {
	return &FirestoreStore{client: client}
}

// SyncUser creates the user document on first sign-in or updates email if needed.
func (s *FirestoreStore) SyncUser(ctx context.Context, uid, email string) (User, bool, error) {
	if s == nil || s.client == nil {
		return User{}, false, fmt.Errorf("firestore client is not initialized")
	}

	docRef := s.client.Collection("users").Doc(uid)
	snap, err := docRef.Get(ctx)
	if err != nil {
		if status.Code(err) != codes.NotFound {
			return User{}, false, fmt.Errorf("failed to fetch user %s: %w", uid, err)
		}

		newUser := User{
			UID:            uid,
			Email:          email,
			InitialBalance: 0,
			CreatedAt:      time.Now().UTC(),
		}
		if _, setErr := docRef.Set(ctx, newUser); setErr != nil {
			return User{}, false, fmt.Errorf("failed to create user %s: %w", uid, setErr)
		}
		return newUser, true, nil
	}

	var existing User
	if decodeErr := snap.DataTo(&existing); decodeErr != nil {
		return User{}, false, fmt.Errorf("failed to decode user %s: %w", uid, decodeErr)
	}
	if existing.Email != email {
		if _, updErr := docRef.Update(ctx, []firestore.Update{{Path: "email", Value: email}}); updErr != nil {
			return User{}, false, fmt.Errorf("failed to update user %s email: %w", uid, updErr)
		}
		existing.Email = email
	}
	return existing, false, nil
}

// GetUser retrieves a user profile by UID.
func (s *FirestoreStore) GetUser(ctx context.Context, uid string) (User, error) {
	if s == nil || s.client == nil {
		return User{}, fmt.Errorf("firestore client is not initialized")
	}

	snap, err := s.client.Collection("users").Doc(uid).Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return User{}, ErrNotFound
		}
		return User{}, fmt.Errorf("failed to fetch user %s: %w", uid, err)
	}

	var existing User
	if decodeErr := snap.DataTo(&existing); decodeErr != nil {
		return User{}, fmt.Errorf("failed to decode user %s: %w", uid, decodeErr)
	}
	return existing, nil
}

// UpdateInitialBalance sets initial_balance on the user's profile (creating the doc if missing).
func (s *FirestoreStore) UpdateInitialBalance(ctx context.Context, uid, email string, initialBalance float64) (User, error) {
	if s == nil || s.client == nil {
		return User{}, fmt.Errorf("firestore client is not initialized")
	}

	docRef := s.client.Collection("users").Doc(uid)
	snap, err := docRef.Get(ctx)
	if err != nil {
		if status.Code(err) != codes.NotFound {
			return User{}, fmt.Errorf("failed to fetch user %s: %w", uid, err)
		}

		newUser := User{
			UID:            uid,
			Email:          email,
			InitialBalance: initialBalance,
			CreatedAt:      time.Now().UTC(),
		}
		if _, setErr := docRef.Set(ctx, newUser); setErr != nil {
			return User{}, fmt.Errorf("failed to create user %s with initial_balance: %w", uid, setErr)
		}
		return newUser, nil
	}

	var existing User
	if decodeErr := snap.DataTo(&existing); decodeErr != nil {
		return User{}, fmt.Errorf("failed to decode user %s: %w", uid, decodeErr)
	}

	if _, updErr := docRef.Update(ctx, []firestore.Update{{Path: "initial_balance", Value: initialBalance}}); updErr != nil {
		return User{}, fmt.Errorf("failed to update initial_balance for user %s: %w", uid, updErr)
	}
	existing.InitialBalance = initialBalance
	return existing, nil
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

// Sync ensures the authenticated user exists in Firestore and returns their profile.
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
