package user

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"time"

	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"

	"cloud.google.com/go/firestore"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// User represents a registered application user stored in Firestore.
type User struct {
	UID       string    `json:"uid" firestore:"uid"`
	Email     string    `json:"email" firestore:"email"`
	CreatedAt time.Time `json:"created_at" firestore:"created_at"`
}

// Store persists and retrieves user profiles.
type Store interface {
	SyncUser(ctx context.Context, uid, email string) (User, bool, error)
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
			UID:       uid,
			Email:     email,
			CreatedAt: time.Now().UTC(),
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

// Handler exposes HTTP endpoints for user synchronization.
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
		httpx.WriteError(w, http.StatusInternalServerError, "failed to sync user profile")
		return
	}

	code := http.StatusOK
	if created {
		code = http.StatusCreated
	}
	httpx.WriteJSON(w, code, u)
}
