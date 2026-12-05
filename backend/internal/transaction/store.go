package transaction

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"cashflow-backend/internal/category"

	"cloud.google.com/go/firestore"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

const maxBulkDeleteItems = 500

// Store defines persistence operations for user-scoped cashflow transactions.
type Store interface {
	List(ctx context.Context, userID string, filter ListFilter) ([]Transaction, error)
	Create(ctx context.Context, userID string, input CreateInput) (Transaction, error)
	Update(ctx context.Context, userID, id string, input CreateInput) (Transaction, error)
	Delete(ctx context.Context, userID, id string) error
	BulkDelete(ctx context.Context, userID string, ids []string) (int, error)
}

// FirestoreStore implements Store using Cloud Firestore.
type FirestoreStore struct {
	client *firestore.Client
}

// NewFirestoreStore constructs a Firestore-backed transaction store.
func NewFirestoreStore(client *firestore.Client) *FirestoreStore {
	return &FirestoreStore{client: client}
}

// List returns transactions belonging to userID, filtered and sorted newest-first.
// Filtering and sorting happen in-memory after querying user_id so fresh Firestore
// databases work without requiring manual composite index configuration.
func (s *FirestoreStore) List(ctx context.Context, userID string, filter ListFilter) ([]Transaction, error) {
	if s == nil || s.client == nil {
		return nil, fmt.Errorf("firestore client is not initialized")
	}

	iter := s.client.Collection("transactions").Where("user_id", "==", userID).Documents(ctx)
	defer iter.Stop()

	items := make([]Transaction, 0)
	for {
		snap, err := iter.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("failed to list transactions for user %s: %w", userID, err)
		}

		var tx Transaction
		if decodeErr := snap.DataTo(&tx); decodeErr != nil {
			return nil, fmt.Errorf("failed to decode transaction %s: %w", snap.Ref.ID, decodeErr)
		}
		if tx.ID == "" {
			tx.ID = snap.Ref.ID
		}
		if tx.Type == "" {
			tx.Type = category.TypeExpense
		}
		if tx.Week < 1 || tx.Week > 5 {
			tx.Week = ComputeWeekOfMonth(tx.Date)
		}

		if filter.Month != "" && !strings.HasPrefix(tx.Date, filter.Month) {
			continue
		}
		if filter.Type != "" && tx.Type != filter.Type {
			continue
		}
		if filter.Category != "" && !strings.EqualFold(tx.Category, filter.Category) {
			continue
		}

		items = append(items, tx)
	}

	sort.Slice(items, func(i, j int) bool {
		if items[i].Date != items[j].Date {
			return items[i].Date > items[j].Date
		}
		return items[i].CreatedAt.After(items[j].CreatedAt)
	})

	return items, nil
}

// Create inserts a new transaction document for userID.
func (s *FirestoreStore) Create(ctx context.Context, userID string, input CreateInput) (Transaction, error) {
	if s == nil || s.client == nil {
		return Transaction{}, fmt.Errorf("firestore client is not initialized")
	}

	week := input.Week
	if week < 1 || week > 5 {
		week = ComputeWeekOfMonth(input.Date)
	}

	docRef := s.client.Collection("transactions").NewDoc()
	tx := Transaction{
		ID:                 docRef.ID,
		UserID:             userID,
		Type:               input.Type,
		Amount:             input.Amount,
		Category:           input.Category,
		Date:               input.Date,
		Week:               week,
		Notes:              input.Notes,
		SourceImageURL:     input.SourceImageURL,
		OCRConfidenceScore: input.OCRConfidenceScore,
		CreatedAt:          time.Now().UTC(),
	}

	if _, err := docRef.Set(ctx, tx); err != nil {
		return Transaction{}, fmt.Errorf("failed to create transaction %s: %w", docRef.ID, err)
	}
	return tx, nil
}

// Update replaces mutable fields on an existing transaction after verifying ownership.
func (s *FirestoreStore) Update(ctx context.Context, userID, id string, input CreateInput) (Transaction, error) {
	if s == nil || s.client == nil {
		return Transaction{}, fmt.Errorf("firestore client is not initialized")
	}

	docRef := s.client.Collection("transactions").Doc(id)
	snap, err := docRef.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return Transaction{}, ErrNotFound
		}
		return Transaction{}, fmt.Errorf("failed to load transaction %s: %w", id, err)
	}

	var existing Transaction
	if decodeErr := snap.DataTo(&existing); decodeErr != nil {
		return Transaction{}, fmt.Errorf("failed to decode transaction %s: %w", id, decodeErr)
	}
	if existing.UserID != userID {
		return Transaction{}, ErrForbidden
	}

	week := input.Week
	if week < 1 || week > 5 {
		week = ComputeWeekOfMonth(input.Date)
	}

	updated := Transaction{
		ID:                 id,
		UserID:             existing.UserID,
		Type:               input.Type,
		Amount:             input.Amount,
		Category:           input.Category,
		Date:               input.Date,
		Week:               week,
		Notes:              input.Notes,
		SourceImageURL:     input.SourceImageURL,
		OCRConfidenceScore: input.OCRConfidenceScore,
		CreatedAt:          existing.CreatedAt,
	}

	if _, setErr := docRef.Set(ctx, updated); setErr != nil {
		return Transaction{}, fmt.Errorf("failed to update transaction %s: %w", id, setErr)
	}
	return updated, nil
}

// Delete removes a transaction document after verifying ownership.
func (s *FirestoreStore) Delete(ctx context.Context, userID, id string) error {
	if s == nil || s.client == nil {
		return fmt.Errorf("firestore client is not initialized")
	}

	docRef := s.client.Collection("transactions").Doc(id)
	snap, err := docRef.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return ErrNotFound
		}
		return fmt.Errorf("failed to load transaction %s: %w", id, err)
	}

	var existing Transaction
	if decodeErr := snap.DataTo(&existing); decodeErr != nil {
		return fmt.Errorf("failed to decode transaction %s: %w", id, decodeErr)
	}
	if existing.UserID != userID {
		return ErrForbidden
	}

	if _, delErr := docRef.Delete(ctx); delErr != nil {
		return fmt.Errorf("failed to delete transaction %s: %w", id, delErr)
	}
	return nil
}

// BulkDelete verifies ownership of every transaction ID and deletes all atomically using Firestore Batch Delete.
func (s *FirestoreStore) BulkDelete(ctx context.Context, userID string, ids []string) (int, error) {
	if s == nil || s.client == nil {
		return 0, fmt.Errorf("firestore client is not initialized")
	}

	col := s.client.Collection("transactions")
	docRefs := make([]*firestore.DocumentRef, 0, len(ids))
	for _, id := range ids {
		docRefs = append(docRefs, col.Doc(id))
	}

	snaps, err := s.client.GetAll(ctx, docRefs)
	if err != nil {
		return 0, fmt.Errorf("failed to load transactions for bulk delete: %w", err)
	}

	for _, snap := range snaps {
		if !snap.Exists() {
			return 0, ErrNotFound
		}
		var existing Transaction
		if decodeErr := snap.DataTo(&existing); decodeErr != nil {
			return 0, fmt.Errorf("failed to decode transaction %s: %w", snap.Ref.ID, decodeErr)
		}
		if existing.UserID != userID {
			return 0, ErrForbidden
		}
	}

	batch := s.client.Batch()
	for _, ref := range docRefs {
		batch.Delete(ref)
	}
	if _, commitErr := batch.Commit(ctx); commitErr != nil {
		return 0, fmt.Errorf("failed to commit bulk delete batch: %w", commitErr)
	}

	return len(docRefs), nil
}
