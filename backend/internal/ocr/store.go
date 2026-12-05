package ocr

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image"
	"image/draw"
	"image/jpeg"
	_ "image/png"
	"path/filepath"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

const maxFirestoreReceiptBytes = 900 * 1024 // keep comfortably below Firestore's 1 MiB document limit

var (
	ErrReceiptNotFound  = errors.New("nota tidak ditemukan")
	ErrReceiptForbidden = errors.New("akses ke nota ditolak")
)

// Receipt represents a stored receipt image owned by a user in Firestore.
type Receipt struct {
	ID        string    `json:"id" firestore:"id"`
	UserID    string    `json:"user_id" firestore:"user_id"`
	Filename  string    `json:"filename" firestore:"filename"`
	MimeType  string    `json:"mime_type" firestore:"mime_type"`
	SizeBytes int       `json:"size_bytes" firestore:"size_bytes"`
	Data      []byte    `json:"-" firestore:"data"`
	CreatedAt time.Time `json:"created_at" firestore:"created_at"`
}

// ReceiptStore defines persistence operations for receipt images.
type ReceiptStore interface {
	Save(ctx context.Context, userID, filename, mimeType string, data []byte) (Receipt, error)
	Get(ctx context.Context, userID, id string) (Receipt, error)
	GetBatch(ctx context.Context, userID string, ids []string) (map[string]Receipt, error)
}

// FirestoreReceiptStore implements ReceiptStore backed by Cloud Firestore.
type FirestoreReceiptStore struct {
	client *firestore.Client
}

// NewFirestoreReceiptStore creates a Firestore-backed receipt store.
func NewFirestoreReceiptStore(client *firestore.Client) *FirestoreReceiptStore {
	return &FirestoreReceiptStore{client: client}
}

// Save stores a validated receipt image under the receipts collection for userID.
func (s *FirestoreReceiptStore) Save(ctx context.Context, userID, filename, mimeType string, data []byte) (Receipt, error) {
	if s == nil || s.client == nil {
		return Receipt{}, fmt.Errorf("firestore client is not initialized")
	}

	fittedData, fittedMIME, err := fitReceiptForStorage(data, mimeType)
	if err != nil {
		return Receipt{}, err
	}

	docRef := s.client.Collection("receipts").NewDoc()
	cleanName := sanitizeReceiptFilename(filename, fittedMIME)
	rec := Receipt{
		ID:        docRef.ID,
		UserID:    userID,
		Filename:  cleanName,
		MimeType:  fittedMIME,
		SizeBytes: len(fittedData),
		Data:      fittedData,
		CreatedAt: time.Now().UTC(),
	}

	if _, err := docRef.Set(ctx, rec); err != nil {
		return Receipt{}, fmt.Errorf("failed to save receipt %s: %w", docRef.ID, err)
	}
	return rec, nil
}

// Get fetches a single receipt image after checking ownership.
func (s *FirestoreReceiptStore) Get(ctx context.Context, userID, id string) (Receipt, error) {
	if s == nil || s.client == nil {
		return Receipt{}, fmt.Errorf("firestore client is not initialized")
	}

	snap, err := s.client.Collection("receipts").Doc(id).Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return Receipt{}, ErrReceiptNotFound
		}
		return Receipt{}, fmt.Errorf("failed to load receipt %s: %w", id, err)
	}

	var rec Receipt
	if decodeErr := snap.DataTo(&rec); decodeErr != nil {
		return Receipt{}, fmt.Errorf("failed to decode receipt %s: %w", id, decodeErr)
	}
	if rec.ID == "" {
		rec.ID = snap.Ref.ID
	}
	if rec.UserID != userID {
		return Receipt{}, ErrReceiptForbidden
	}
	return rec, nil
}

// GetBatch loads multiple receipts by ID, filtering to documents owned by userID.
func (s *FirestoreReceiptStore) GetBatch(ctx context.Context, userID string, ids []string) (map[string]Receipt, error) {
	if s == nil || s.client == nil {
		return nil, fmt.Errorf("firestore client is not initialized")
	}

	result := make(map[string]Receipt, len(ids))
	if len(ids) == 0 {
		return result, nil
	}

	col := s.client.Collection("receipts")
	refs := make([]*firestore.DocumentRef, 0, len(ids))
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
		refs = append(refs, col.Doc(id))
	}

	if len(refs) == 0 {
		return result, nil
	}

	snaps, err := s.client.GetAll(ctx, refs)
	if err != nil {
		return nil, fmt.Errorf("failed to batch load receipts: %w", err)
	}

	for _, snap := range snaps {
		if !snap.Exists() {
			continue
		}
		var rec Receipt
		if decodeErr := snap.DataTo(&rec); decodeErr != nil {
			return nil, fmt.Errorf("failed to decode receipt %s: %w", snap.Ref.ID, decodeErr)
		}
		if rec.ID == "" {
			rec.ID = snap.Ref.ID
		}
		if rec.UserID != userID {
			return nil, ErrReceiptForbidden
		}
		result[rec.ID] = rec
	}

	return result, nil
}

func fitReceiptForStorage(data []byte, mimeType string) ([]byte, string, error) {
	if len(data) <= maxFirestoreReceiptBytes {
		return data, mimeType, nil
	}

	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, "", fmt.Errorf("ukuran gambar (%d bytes) terlalu besar untuk disimpan langsung dan tidak dapat dikompresi ulang (%w)", len(data), err)
	}

	// Draw onto white background to avoid black artifacts on PNG transparency.
	bounds := img.Bounds()
	rgba := image.NewRGBA(image.Rect(0, 0, bounds.Dx(), bounds.Dy()))
	draw.Draw(rgba, rgba.Bounds(), image.White, image.Point{}, draw.Src)
	draw.Draw(rgba, rgba.Bounds(), img, bounds.Min, draw.Over)

	for _, quality := range []int{78, 65, 52} {
		var buf bytes.Buffer
		if encErr := jpeg.Encode(&buf, rgba, &jpeg.Options{Quality: quality}); encErr != nil {
			return nil, "", fmt.Errorf("failed to compress receipt image: %w", encErr)
		}
		if buf.Len() <= maxFirestoreReceiptBytes {
			return buf.Bytes(), "image/jpeg", nil
		}
	}

	return nil, "", fmt.Errorf("ukuran nota melebihi kapasitas penyimpanan dokumen (%d bytes)", maxFirestoreReceiptBytes)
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
