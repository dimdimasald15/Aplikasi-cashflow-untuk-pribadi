package ocr

import (
	"errors"
	"io"
	"log"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
)

const (
	// MaxReceiptBytes restricts uploaded receipt image size to 2 MB.
	MaxReceiptBytes int64 = 2 * 1024 * 1024

	multipartOverheadBytes int64 = 64 * 1024
)

var allowedExtensions = map[string]bool{
	".jpg":  true,
	".jpeg": true,
	".png":  true,
	".webp": true,
}

var allowedMIMETypes = map[string]bool{
	"image/jpeg": true,
	"image/png":  true,
	"image/webp": true,
}

// Handler serves receipt OCR endpoints.
type Handler struct {
	categories category.Store
	analyzer   ReceiptAnalyzer
	nowFn      func() time.Time
}

// NewHandler constructs a receipt OCR HTTP handler.
func NewHandler(categories category.Store, analyzer ReceiptAnalyzer) *Handler {
	return &Handler{
		categories: categories,
		analyzer:   analyzer,
		nowFn:      time.Now,
	}
}

// ScanReceipt handles POST /api/v1/ocr/receipt.
// It validates the uploaded receipt image (<= 2 MB, jpg/jpeg/png/webp via extension/MIME and magic bytes),
// fetches user categories as context, invokes Gemini Flash Vision, and returns a draft transaction JSON
// without persisting to Firestore.
func (h *Handler) ScanReceipt(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if h.categories == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "category store is not configured")
		return
	}
	if h.analyzer == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "ocr analyzer is not configured")
		return
	}

	imageBytes, mimeType, statusCode, validationMsg := readAndValidateReceipt(w, r)
	if validationMsg != "" {
		httpx.WriteError(w, statusCode, validationMsg)
		return
	}

	userCategories, err := h.categories.ListForUser(r.Context(), authUser.UID, "")
	if err != nil {
		log.Printf("ocr list categories error for user %s: %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "gagal mengambil daftar kategori user")
		return
	}

	result, err := h.analyzer.Analyze(r.Context(), imageBytes, mimeType, userCategories)
	if err != nil {
		if errors.Is(err, ErrNotConfigured) {
			httpx.WriteError(w, http.StatusServiceUnavailable, ErrNotConfigured.Error())
			return
		}
		log.Printf("ocr analyze receipt error for user %s: %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusBadGateway, "gagal memproses gambar struk melalui layanan OCR AI")
		return
	}

	normalized := normalizeScanResult(result, userCategories, h.nowFn())
	httpx.WriteJSON(w, http.StatusOK, normalized)
}

func readAndValidateReceipt(w http.ResponseWriter, r *http.Request) ([]byte, string, int, string) {
	ct := strings.ToLower(strings.TrimSpace(r.Header.Get("Content-Type")))
	if !strings.HasPrefix(ct, "multipart/form-data") {
		return nil, "", http.StatusBadRequest, "content-type harus multipart/form-data"
	}

	r.Body = http.MaxBytesReader(w, r.Body, MaxReceiptBytes+multipartOverheadBytes)
	if err := r.ParseMultipartForm(MaxReceiptBytes); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return nil, "", http.StatusRequestEntityTooLarge, "ukuran file struk maksimal 2 MB"
		}
		return nil, "", http.StatusBadRequest, "gagal membaca data multipart upload struk"
	}
	if r.MultipartForm != nil {
		defer func() { _ = r.MultipartForm.RemoveAll() }()
	}

	file, header, err := r.FormFile("receipt")
	if err != nil {
		return nil, "", http.StatusBadRequest, "field multipart 'receipt' wajib diisi"
	}
	defer func() { _ = file.Close() }()

	if header != nil {
		if ext := strings.ToLower(strings.TrimSpace(filepath.Ext(header.Filename))); ext != "" && !allowedExtensions[ext] {
			return nil, "", http.StatusBadRequest, "format file tidak didukung; hanya JPG/JPEG, PNG, dan WebP yang diizinkan"
		}
		partType := strings.ToLower(strings.TrimSpace(strings.Split(header.Header.Get("Content-Type"), ";")[0]))
		if partType != "" && partType != "application/octet-stream" && !isAllowedMIME(partType) {
			return nil, "", http.StatusBadRequest, "tipe MIME file tidak didukung; hanya image/jpeg, image/png, dan image/webp yang diizinkan"
		}
	}

	imageBytes, err := io.ReadAll(io.LimitReader(file, MaxReceiptBytes+1))
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return nil, "", http.StatusRequestEntityTooLarge, "ukuran file struk maksimal 2 MB"
		}
		return nil, "", http.StatusBadRequest, "gagal membaca file struk"
	}

	if len(imageBytes) == 0 {
		return nil, "", http.StatusBadRequest, "file struk tidak boleh kosong"
	}
	if int64(len(imageBytes)) > MaxReceiptBytes {
		return nil, "", http.StatusRequestEntityTooLarge, "ukuran file struk melebihi batas maksimal 2 MB"
	}

	detectedMIME := strings.ToLower(strings.TrimSpace(strings.Split(http.DetectContentType(imageBytes), ";")[0]))
	if !allowedMIMETypes[detectedMIME] {
		return nil, "", http.StatusBadRequest, "isi file bukan gambar valid (hanya JPG/JPEG, PNG, atau WebP berdasarkan deteksi konten)"
	}

	return imageBytes, detectedMIME, http.StatusOK, ""
}

func isAllowedMIME(mime string) bool {
	return mime == "image/jpeg" || mime == "image/jpg" || mime == "image/png" || mime == "image/webp"
}

func normalizeScanResult(
	result ReceiptScanResult,
	categories []category.Category,
	now time.Time,
) ReceiptScanResult {
	if result.Nominal < 0 {
		result.Nominal = 0
	}

	result.Timestamp = normalizeTimestamp(result.Timestamp, now)
	result.Notes = strings.TrimSpace(result.Notes)

	if result.RawItems == nil {
		result.RawItems = []RawItem{}
	} else {
		cleanItems := make([]RawItem, 0, len(result.RawItems))
		for _, item := range result.RawItems {
			name := strings.TrimSpace(item.Name)
			if name == "" && item.Price == 0 {
				continue
			}
			price := item.Price
			if price < 0 {
				price = 0
			}
			cleanItems = append(cleanItems, RawItem{
				Name:  name,
				Price: price,
			})
		}
		result.RawItems = cleanItems
	}

	matched := matchUserCategory(result, categories)
	if matched != nil {
		result.SuggestedCategoryID = matched.ID
		result.SuggestedCategoryName = matched.Name
		result.SuggestedType = matched.Type
	} else {
		parsedType, ok := category.ParseTransactionType(string(result.SuggestedType))
		if !ok {
			parsedType = category.TypeExpense
		}
		result.SuggestedType = parsedType
		result.SuggestedCategoryID = ""
		result.SuggestedCategoryName = strings.TrimSpace(result.SuggestedCategoryName)
	}

	return result
}

func matchUserCategory(result ReceiptScanResult, categories []category.Category) *category.Category {
	if len(categories) == 0 {
		return nil
	}

	if id := strings.TrimSpace(result.SuggestedCategoryID); id != "" {
		for i := range categories {
			if categories[i].ID == id {
				return &categories[i]
			}
		}
	}

	if name := strings.TrimSpace(result.SuggestedCategoryName); name != "" {
		for i := range categories {
			if strings.EqualFold(categories[i].Name, name) {
				return &categories[i]
			}
		}
	}

	targetType, ok := category.ParseTransactionType(string(result.SuggestedType))
	if !ok {
		targetType = category.TypeExpense
	}

	var fallbackOfType *category.Category
	for i := range categories {
		if categories[i].Type == targetType {
			if strings.EqualFold(categories[i].Name, "Other") {
				return &categories[i]
			}
			if fallbackOfType == nil {
				fallbackOfType = &categories[i]
			}
		}
	}
	if fallbackOfType != nil {
		return fallbackOfType
	}

	return &categories[0]
}

func normalizeTimestamp(raw string, now time.Time) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return now.Format(time.RFC3339)
	}

	formats := []string{
		time.RFC3339Nano,
		time.RFC3339,
		"2006-01-02T15:04:05",
		"2006-01-02 15:04:05",
	}
	for _, layout := range formats {
		if parsed, err := time.Parse(layout, trimmed); err == nil {
			if layout == "2006-01-02T15:04:05" || layout == "2006-01-02 15:04:05" {
				return time.Date(parsed.Year(), parsed.Month(), parsed.Day(), parsed.Hour(), parsed.Minute(), parsed.Second(), 0, now.Location()).Format(time.RFC3339)
			}
			return parsed.Format(time.RFC3339)
		}
	}

	if dateOnly, err := time.Parse("2006-01-02", trimmed); err == nil {
		return time.Date(dateOnly.Year(), dateOnly.Month(), dateOnly.Day(), 12, 0, 0, 0, now.Location()).Format(time.RFC3339)
	}

	return now.Format(time.RFC3339)
}
