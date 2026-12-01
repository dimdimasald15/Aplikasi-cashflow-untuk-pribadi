package category

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"sort"

	"cashflow-backend/internal/httpx"

	"cloud.google.com/go/firestore"
	"google.golang.org/api/iterator"
)

// Category represents a transaction category defined in PRD.
type Category struct {
	ID        string `json:"id" firestore:"id"`
	Name      string `json:"name" firestore:"name"`
	ColorCode string `json:"color_code" firestore:"color_code"`
}

// DefaultCategories defines standard categories seeded when Firestore has none.
var DefaultCategories = []Category{
	{ID: "makanan", Name: "Makanan", ColorCode: "#ef4444"},
	{ID: "transport", Name: "Transport", ColorCode: "#3b82f6"},
	{ID: "belanja", Name: "Belanja", ColorCode: "#8b5cf6"},
	{ID: "tagihan", Name: "Tagihan", ColorCode: "#f59e0b"},
	{ID: "hiburan", Name: "Hiburan", ColorCode: "#ec4899"},
	{ID: "lainnya", Name: "Lainnya", ColorCode: "#64748b"},
}

// Store retrieves and initializes categories.
type Store interface {
	ListOrSeed(ctx context.Context) ([]Category, error)
}

// FirestoreStore implements Store against Cloud Firestore.
type FirestoreStore struct {
	client *firestore.Client
}

// NewFirestoreStore constructs a Firestore-backed category store.
func NewFirestoreStore(client *firestore.Client) *FirestoreStore {
	return &FirestoreStore{client: client}
}

// ListOrSeed loads all categories from Firestore, seeding DefaultCategories if empty.
func (s *FirestoreStore) ListOrSeed(ctx context.Context) ([]Category, error) {
	if s == nil || s.client == nil {
		return nil, fmt.Errorf("firestore client is not initialized")
	}

	col := s.client.Collection("categories")
	iter := col.Documents(ctx)
	defer iter.Stop()

	var categories []Category
	for {
		snap, err := iter.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("failed to list categories: %w", err)
		}

		var c Category
		if decodeErr := snap.DataTo(&c); decodeErr != nil {
			return nil, fmt.Errorf("failed to decode category %s: %w", snap.Ref.ID, decodeErr)
		}
		if c.ID == "" {
			c.ID = snap.Ref.ID
		}
		categories = append(categories, c)
	}

	if len(categories) == 0 {
		for _, def := range DefaultCategories {
			if _, err := col.Doc(def.ID).Set(ctx, def); err != nil {
				return nil, fmt.Errorf("failed to seed category %s: %w", def.ID, err)
			}
		}
		categories = append([]Category(nil), DefaultCategories...)
	}

	sort.Slice(categories, func(i, j int) bool {
		return categories[i].Name < categories[j].Name
	})
	return categories, nil
}

type listResponse struct {
	Categories []Category `json:"categories"`
}

// Handler exposes HTTP endpoints for categories.
type Handler struct {
	store Store
}

// NewHandler creates a category HTTP handler.
func NewHandler(store Store) *Handler {
	return &Handler{store: store}
}

// List returns available categories, seeding defaults if needed.
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	if h.store == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "category store is not configured")
		return
	}

	categories, err := h.store.ListOrSeed(r.Context())
	if err != nil {
		log.Printf("list categories error: %v", err)
		httpx.WriteError(w, http.StatusInternalServerError, "failed to load categories")
		return
	}

	httpx.WriteJSON(w, http.StatusOK, listResponse{Categories: categories})
}
