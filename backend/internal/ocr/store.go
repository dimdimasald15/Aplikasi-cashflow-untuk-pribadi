package ocr

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrReceiptNotFound  = errors.New("nota tidak ditemukan")
	ErrReceiptForbidden = errors.New("akses ke nota ditolak")
)

// ReceiptMetadata stores structured OCR extraction details alongside the receipt image in PostgreSQL.
type ReceiptMetadata struct {
	MerchantName string
	Nominal      float64
	Timestamp    string
	Notes        string
	RawItems     []RawItem
}

// Receipt represents a stored receipt image and OCR metadata owned by a user in PostgreSQL.
type Receipt struct {
	ID           string    `json:"id"`
	UserID       string    `json:"user_id"`
	Filename     string    `json:"filename"`
	MimeType     string    `json:"mime_type"`
	SizeBytes    int       `json:"size_bytes"`
	Data         []byte    `json:"-"`
	MerchantName string    `json:"merchant_name,omitempty"`
	OCRNominal   float64   `json:"ocr_nominal,omitempty"`
	OCRTimestamp string    `json:"ocr_timestamp,omitempty"`
	OCRItems     []RawItem `json:"ocr_items,omitempty"`
	OCRNotes     string    `json:"ocr_notes,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
}

// ReceiptStore defines persistence operations for receipt images and structured OCR data.
type ReceiptStore interface {
	Save(ctx context.Context, userID, filename, mimeType string, data []byte, meta ...ReceiptMetadata) (Receipt, error)
	Get(ctx context.Context, userID, id string) (Receipt, error)
	GetBatch(ctx context.Context, userID string, ids []string) (map[string]Receipt, error)
}

// PostgresReceiptStore implements ReceiptStore backed by PostgreSQL BYTEA + JSONB.
type PostgresReceiptStore struct {
	pool *pgxpool.Pool
}

// NewPostgresReceiptStore creates a PostgreSQL-backed receipt store.
func NewPostgresReceiptStore(pool *pgxpool.Pool) *PostgresReceiptStore {
	return &PostgresReceiptStore{pool: pool}
}

// Save stores a validated receipt image and structured OCR JSONB metadata in PostgreSQL.
func (s *PostgresReceiptStore) Save(
	ctx context.Context,
	userID, filename, mimeType string,
	data []byte,
	meta ...ReceiptMetadata,
) (Receipt, error) {
	if s == nil || s.pool == nil {
		return Receipt{}, fmt.Errorf("postgresql pool is not initialized")
	}

	var md ReceiptMetadata
	if len(meta) > 0 {
		md = meta[0]
	}
	items := md.RawItems
	if items == nil {
		items = []RawItem{}
	}
	itemsJSON, err := json.Marshal(items)
	if err != nil {
		return Receipt{}, fmt.Errorf("failed to marshal ocr_items jsonb: %w", err)
	}

	cleanName := sanitizeReceiptFilename(filename, mimeType)
	nominalInt := int64(math.Round(md.Nominal))
	if nominalInt < 0 {
		nominalInt = 0
	}

	rec := Receipt{
		ID:           uuid.NewString(),
		UserID:       userID,
		Filename:     cleanName,
		MimeType:     mimeType,
		SizeBytes:    len(data),
		Data:         append([]byte(nil), data...),
		MerchantName: strings.TrimSpace(md.MerchantName),
		OCRNominal:   float64(nominalInt),
		OCRTimestamp: strings.TrimSpace(md.Timestamp),
		OCRItems:     items,
		OCRNotes:     strings.TrimSpace(md.Notes),
	}

	err = s.pool.QueryRow(ctx, `
		INSERT INTO receipts (
			id, user_id, filename, mime_type, size_bytes, image_data,
			merchant_name, ocr_nominal, ocr_timestamp, ocr_items, ocr_notes
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
		RETURNING created_at
	`,
		rec.ID,
		rec.UserID,
		rec.Filename,
		rec.MimeType,
		rec.SizeBytes,
		rec.Data,
		rec.MerchantName,
		nominalInt,
		rec.OCRTimestamp,
		string(itemsJSON),
		rec.OCRNotes,
	).Scan(&rec.CreatedAt)
	if err != nil {
		return Receipt{}, fmt.Errorf("failed to save receipt %s: %w", rec.ID, err)
	}

	return rec, nil
}

// Get fetches a single receipt image after checking ownership.
func (s *PostgresReceiptStore) Get(ctx context.Context, userID, id string) (Receipt, error) {
	if s == nil || s.pool == nil {
		return Receipt{}, fmt.Errorf("postgresql pool is not initialized")
	}

	var rec Receipt
	var ocrNominal int64
	var itemsJSON []byte
	err := s.pool.QueryRow(ctx, `
		SELECT id, user_id, filename, mime_type, size_bytes, image_data,
			merchant_name, ocr_nominal, ocr_timestamp, ocr_items, ocr_notes, created_at
		FROM receipts
		WHERE id = $1
	`, id).Scan(
		&rec.ID,
		&rec.UserID,
		&rec.Filename,
		&rec.MimeType,
		&rec.SizeBytes,
		&rec.Data,
		&rec.MerchantName,
		&ocrNominal,
		&rec.OCRTimestamp,
		&itemsJSON,
		&rec.OCRNotes,
		&rec.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Receipt{}, ErrReceiptNotFound
		}
		return Receipt{}, fmt.Errorf("failed to load receipt %s: %w", id, err)
	}
	if rec.UserID != userID {
		return Receipt{}, ErrReceiptForbidden
	}
	rec.OCRNominal = float64(ocrNominal)
	if len(itemsJSON) > 0 {
		_ = json.Unmarshal(itemsJSON, &rec.OCRItems)
	}
	return rec, nil
}

// GetBatch loads multiple receipts by ID, verifying ownership by userID.
func (s *PostgresReceiptStore) GetBatch(ctx context.Context, userID string, ids []string) (map[string]Receipt, error) {
	if s == nil || s.pool == nil {
		return nil, fmt.Errorf("postgresql pool is not initialized")
	}

	result := make(map[string]Receipt, len(ids))
	cleanIDs := make([]string, 0, len(ids))
	seen := make(map[string]struct{}, len(ids))
	for _, rawID := range ids {
		id := strings.TrimSpace(rawID)
		if id == "" {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		cleanIDs = append(cleanIDs, id)
	}

	if len(cleanIDs) == 0 {
		return result, nil
	}

	rows, err := s.pool.Query(ctx, `
		SELECT id, user_id, filename, mime_type, size_bytes, image_data,
			merchant_name, ocr_nominal, ocr_timestamp, ocr_items, ocr_notes, created_at
		FROM receipts
		WHERE id = ANY($1)
	`, cleanIDs)
	if err != nil {
		return nil, fmt.Errorf("failed to batch load receipts: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var rec Receipt
		var ocrNominal int64
		var itemsJSON []byte
		if scanErr := rows.Scan(
			&rec.ID,
			&rec.UserID,
			&rec.Filename,
			&rec.MimeType,
			&rec.SizeBytes,
			&rec.Data,
			&rec.MerchantName,
			&ocrNominal,
			&rec.OCRTimestamp,
			&itemsJSON,
			&rec.OCRNotes,
			&rec.CreatedAt,
		); scanErr != nil {
			return nil, fmt.Errorf("failed to scan batch receipt: %w", scanErr)
		}
		if rec.UserID != userID {
			return nil, ErrReceiptForbidden
		}
		rec.OCRNominal = float64(ocrNominal)
		if len(itemsJSON) > 0 {
			_ = json.Unmarshal(itemsJSON, &rec.OCRItems)
		}
		result[rec.ID] = rec
	}
	if rowsErr := rows.Err(); rowsErr != nil {
		return nil, fmt.Errorf("failed iterating batch receipts: %w", rowsErr)
	}

	return result, nil
}

func sanitizeReceiptFilename(rawName, mimeType string) string {
	base := strings.TrimSpace(filepath.Base(rawName))
	ext := extForMIME(mimeType)
	if base == "" || base == "." || base == string(filepath.Separator) {
		return "receipt" + ext
	}
	stem := strings.TrimSuffix(base, filepath.Ext(base))
	stem = sanitizeSlug(stem)
	if stem == "" {
		stem = "receipt"
	}
	if len(stem) > 80 {
		stem = stem[:80]
	}
	return stem + ext
}

func extForMIME(mimeType string) string {
	switch strings.ToLower(strings.TrimSpace(mimeType)) {
	case "image/png":
		return ".png"
	case "image/webp":
		return ".webp"
	default:
		return ".jpg"
	}
}

func sanitizeSlug(raw string) string {
	var b strings.Builder
	lastUnderscore := false
	for _, r := range strings.TrimSpace(raw) {
		isAlnum := (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9')
		if isAlnum {
			b.WriteRune(r)
			lastUnderscore = false
			continue
		}
		if (r == '-' || r == '_' || r == ' ' || r == '/') && !lastUnderscore && b.Len() > 0 {
			b.WriteByte('_')
			lastUnderscore = true
		}
	}
	return strings.Trim(b.String(), "_-")
}
