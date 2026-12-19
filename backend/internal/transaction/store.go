package transaction

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	"cashflow-backend/internal/category"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const maxBulkDeleteItems = 500

// Store defines persistence operations for user-scoped cashflow transactions.
type Store interface {
	List(ctx context.Context, userID string, filter ListFilter) ([]Transaction, error)
	Create(ctx context.Context, userID string, input CreateInput) (Transaction, error)
	CreateReceiptSplit(ctx context.Context, userID, receiptID string, inputs []CreateInput) error
	Update(ctx context.Context, userID, id string, input CreateInput) (Transaction, error)
	Delete(ctx context.Context, userID, id string) error
	BulkDelete(ctx context.Context, userID string, ids []string) (int, error)
}

// PostgresStore implements Store using PostgreSQL via pgxpool.
type PostgresStore struct {
	pool *pgxpool.Pool
}

// NewPostgresStore constructs a PostgreSQL-backed transaction store.
func NewPostgresStore(pool *pgxpool.Pool) *PostgresStore {
	return &PostgresStore{pool: pool}
}

// List returns transactions belonging to userID, filtered in SQL and sorted newest-first.
func (s *PostgresStore) List(ctx context.Context, userID string, filter ListFilter) ([]Transaction, error) {
	if s == nil || s.pool == nil {
		return nil, fmt.Errorf("postgresql pool is not initialized")
	}

	var b strings.Builder
	b.WriteString(`
		SELECT t.id, t.user_id, t.type, t.amount, t.category, t.transaction_date, t.week,
			t.notes, t.source_image_url, t.ocr_confidence_score, t.created_at,
			COALESCE(r.merchant_name, ''), COALESCE(r.ocr_timestamp, '')
		FROM transactions t
		LEFT JOIN receipts r ON r.user_id = t.user_id AND r.id = COALESCE(
			t.receipt_id,
			substring(trim(t.source_image_url) from '^(?:[A-Za-z][A-Za-z0-9+.-]*://[^/?#]+)?/api/v1/receipts/([A-Za-z0-9_-]+)(?:[?#].*)?$')
		)
		WHERE t.user_id = $1
	`)
	args := []any{userID}
	argIdx := 2

	if filter.Month != "" {
		monthStart := filter.Month + "-01"
		b.WriteString(fmt.Sprintf(" AND t.transaction_date >= $%d::date AND t.transaction_date < ($%d::date + INTERVAL '1 month')", argIdx, argIdx))
		args = append(args, monthStart)
		argIdx++
	}
	if filter.Type != "" {
		b.WriteString(fmt.Sprintf(" AND t.type = $%d", argIdx))
		args = append(args, string(filter.Type))
		argIdx++
	}
	if filter.Category != "" {
		b.WriteString(fmt.Sprintf(" AND LOWER(t.category) = LOWER($%d)", argIdx))
		args = append(args, filter.Category)
	}
	if filter.ReceiptID != "" {
		b.WriteString(fmt.Sprintf(" AND r.id = $%d", argIdx))
		args = append(args, filter.ReceiptID)
	}

	b.WriteString(" ORDER BY t.transaction_date DESC, t.created_at DESC")

	rows, err := s.pool.Query(ctx, b.String(), args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list transactions for user %s: %w", userID, err)
	}
	defer rows.Close()

	items := make([]Transaction, 0)
	for rows.Next() {
		var tx Transaction
		var rawType string
		var amountInt int64
		var txDate time.Time
		if scanErr := rows.Scan(
			&tx.ID,
			&tx.UserID,
			&rawType,
			&amountInt,
			&tx.Category,
			&txDate,
			&tx.Week,
			&tx.Notes,
			&tx.SourceImageURL,
			&tx.OCRConfidenceScore,
			&tx.CreatedAt,
			&tx.ReceiptMerchantName,
			&tx.ReceiptTimestamp,
		); scanErr != nil {
			return nil, fmt.Errorf("failed to scan transaction row: %w", scanErr)
		}
		tx.Type = category.TransactionType(rawType)
		if tx.Type == "" {
			tx.Type = category.TypeExpense
		}
		tx.Amount = float64(amountInt)
		tx.Date = txDate.Format("2006-01-02")
		if tx.Week < 1 || tx.Week > 5 {
			tx.Week = ComputeWeekOfMonth(tx.Date)
		}
		items = append(items, tx)
	}
	if rowsErr := rows.Err(); rowsErr != nil {
		return nil, fmt.Errorf("failed iterating transactions for user %s: %w", userID, rowsErr)
	}

	return items, nil
}

// Create inserts a new transaction row for userID.
func (s *PostgresStore) Create(ctx context.Context, userID string, input CreateInput) (Transaction, error) {
	if s == nil || s.pool == nil {
		return Transaction{}, fmt.Errorf("postgresql pool is not initialized")
	}

	receiptID := s.resolveOwnedReceiptID(ctx, userID, input.SourceImageURL)
	return insertTransaction(ctx, s.pool, userID, input, receiptID)
}

// CreateReceiptSplit saves all item transactions for an owned receipt or none of them.
func (s *PostgresStore) CreateReceiptSplit(ctx context.Context, userID, receiptID string, inputs []CreateInput) error {
	if s == nil || s.pool == nil {
		return fmt.Errorf("postgresql pool is not initialized")
	}

	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		// Serialize submissions for the same receipt, including a retry after a lost response.
		var ownedID string
		err := tx.QueryRow(ctx, `SELECT id FROM receipts WHERE id = $1 AND user_id = $2 FOR NO KEY UPDATE`, receiptID, userID).Scan(&ownedID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("failed to lock receipt: %w", err)
		}

		var alreadySaved bool
		err = tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM transactions WHERE receipt_id = $1 AND user_id = $2)`, ownedID, userID).Scan(&alreadySaved)
		if err != nil {
			return fmt.Errorf("failed to check receipt transactions: %w", err)
		}
		if alreadySaved {
			return ErrReceiptAlreadySaved
		}

		names := make(map[string]struct{})
		for _, input := range inputs {
			names[input.Category] = struct{}{}
		}
		categories := make([]string, 0, len(names))
		for name := range names {
			categories = append(categories, name)
		}
		rows, err := tx.Query(ctx, `
			SELECT name FROM categories
			WHERE user_id = $1 AND type = $2 AND name = ANY($3::text[])
			ORDER BY name FOR SHARE
		`, userID, string(category.TypeExpense), categories)
		if err != nil {
			return fmt.Errorf("failed to verify receipt categories: %w", err)
		}
		locked, err := pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			return fmt.Errorf("failed to read receipt categories: %w", err)
		}
		if len(locked) != len(categories) {
			return ErrReceiptCategoriesChanged
		}

		for _, input := range inputs {
			if _, err := insertTransaction(ctx, tx, userID, input, &ownedID); err != nil {
				return err
			}
		}
		return nil
	})
}

type transactionInserter interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

func insertTransaction(ctx context.Context, db transactionInserter, userID string, input CreateInput, receiptID *string) (Transaction, error) {
	week := input.Week
	if week < 1 || week > 5 {
		week = ComputeWeekOfMonth(input.Date)
	}
	amountInt := int64(math.Round(input.Amount))
	if amountInt < 1 {
		amountInt = 1
	}

	tx := Transaction{
		ID:                 uuid.NewString(),
		UserID:             userID,
		Type:               input.Type,
		Amount:             float64(amountInt),
		Category:           input.Category,
		Date:               input.Date,
		Week:               week,
		Notes:              input.Notes,
		SourceImageURL:     input.SourceImageURL,
		OCRConfidenceScore: input.OCRConfidenceScore,
	}

	err := db.QueryRow(ctx, `
		INSERT INTO transactions (
			id, user_id, type, amount, category, transaction_date, week,
			notes, source_image_url, ocr_confidence_score, receipt_id
		)
		VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $10, $11)
		RETURNING created_at
	`,
		tx.ID,
		tx.UserID,
		string(tx.Type),
		amountInt,
		tx.Category,
		tx.Date,
		tx.Week,
		tx.Notes,
		tx.SourceImageURL,
		tx.OCRConfidenceScore,
		receiptID,
	).Scan(&tx.CreatedAt)
	if err != nil {
		return Transaction{}, fmt.Errorf("failed to create transaction %s: %w", tx.ID, err)
	}
	return tx, nil
}

// Update replaces mutable fields on an existing transaction after verifying ownership.
func (s *PostgresStore) Update(ctx context.Context, userID, id string, input CreateInput) (Transaction, error) {
	if s == nil || s.pool == nil {
		return Transaction{}, fmt.Errorf("postgresql pool is not initialized")
	}

	var ownerID string
	var createdAt time.Time
	err := s.pool.QueryRow(ctx, `
		SELECT user_id, created_at
		FROM transactions
		WHERE id = $1
	`, id).Scan(&ownerID, &createdAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Transaction{}, ErrNotFound
		}
		return Transaction{}, fmt.Errorf("failed to load transaction %s: %w", id, err)
	}
	if ownerID != userID {
		return Transaction{}, ErrForbidden
	}

	week := input.Week
	if week < 1 || week > 5 {
		week = ComputeWeekOfMonth(input.Date)
	}
	amountInt := int64(math.Round(input.Amount))
	if amountInt < 1 {
		amountInt = 1
	}

	receiptID := s.resolveOwnedReceiptID(ctx, userID, input.SourceImageURL)

	if _, updErr := s.pool.Exec(ctx, `
		UPDATE transactions
		SET type = $1,
			amount = $2,
			category = $3,
			transaction_date = $4::date,
			week = $5,
			notes = $6,
			source_image_url = $7,
			ocr_confidence_score = $8,
			receipt_id = $9
		WHERE id = $10 AND user_id = $11
	`,
		string(input.Type),
		amountInt,
		input.Category,
		input.Date,
		week,
		input.Notes,
		input.SourceImageURL,
		input.OCRConfidenceScore,
		receiptID,
		id,
		userID,
	); updErr != nil {
		return Transaction{}, fmt.Errorf("failed to update transaction %s: %w", id, updErr)
	}

	return Transaction{
		ID:                 id,
		UserID:             userID,
		Type:               input.Type,
		Amount:             float64(amountInt),
		Category:           input.Category,
		Date:               input.Date,
		Week:               week,
		Notes:              input.Notes,
		SourceImageURL:     input.SourceImageURL,
		OCRConfidenceScore: input.OCRConfidenceScore,
		CreatedAt:          createdAt,
	}, nil
}

// Delete removes a transaction row after verifying ownership.
func (s *PostgresStore) Delete(ctx context.Context, userID, id string) error {
	if s == nil || s.pool == nil {
		return fmt.Errorf("postgresql pool is not initialized")
	}

	var ownerID string
	err := s.pool.QueryRow(ctx, `SELECT user_id FROM transactions WHERE id = $1`, id).Scan(&ownerID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return fmt.Errorf("failed to load transaction %s: %w", id, err)
	}
	if ownerID != userID {
		return ErrForbidden
	}

	if _, delErr := s.pool.Exec(ctx, `DELETE FROM transactions WHERE id = $1 AND user_id = $2`, id, userID); delErr != nil {
		return fmt.Errorf("failed to delete transaction %s: %w", id, delErr)
	}
	return nil
}

// BulkDelete verifies ownership of every transaction ID and deletes all atomically in a SQL transaction.
func (s *PostgresStore) BulkDelete(ctx context.Context, userID string, ids []string) (int, error) {
	if s == nil || s.pool == nil {
		return 0, fmt.Errorf("postgresql pool is not initialized")
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return 0, fmt.Errorf("failed to begin bulk delete tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	rows, err := tx.Query(ctx, `SELECT id, user_id FROM transactions WHERE id = ANY($1)`, ids)
	if err != nil {
		return 0, fmt.Errorf("failed to load transactions for bulk delete: %w", err)
	}

	foundCount := 0
	for rows.Next() {
		var rowID, ownerID string
		if scanErr := rows.Scan(&rowID, &ownerID); scanErr != nil {
			rows.Close()
			return 0, fmt.Errorf("failed to scan transaction ownership: %w", scanErr)
		}
		if ownerID != userID {
			rows.Close()
			return 0, ErrForbidden
		}
		foundCount++
	}
	rowsErr := rows.Err()
	rows.Close()
	if rowsErr != nil {
		return 0, fmt.Errorf("failed iterating transactions for bulk delete: %w", rowsErr)
	}
	if foundCount != len(ids) {
		return 0, ErrNotFound
	}

	tag, delErr := tx.Exec(ctx, `DELETE FROM transactions WHERE user_id = $1 AND id = ANY($2)`, userID, ids)
	if delErr != nil {
		return 0, fmt.Errorf("failed to bulk delete transactions: %w", delErr)
	}

	if commitErr := tx.Commit(ctx); commitErr != nil {
		return 0, fmt.Errorf("failed to commit bulk delete transaction: %w", commitErr)
	}

	return int(tag.RowsAffected()), nil
}

func (s *PostgresStore) resolveOwnedReceiptID(ctx context.Context, userID, sourceImageURL string) *string {
	rid, ok := ExtractReceiptID(sourceImageURL)
	if !ok {
		return nil
	}
	var verified string
	err := s.pool.QueryRow(ctx, `SELECT id FROM receipts WHERE id = $1 AND user_id = $2`, rid, userID).Scan(&verified)
	if err != nil {
		return nil
	}
	return &verified
}
