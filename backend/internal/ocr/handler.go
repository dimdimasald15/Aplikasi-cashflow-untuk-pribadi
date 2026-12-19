package ocr

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/transaction"
)

const (
	// MaxReceiptBytes restricts uploaded receipt image size to 2 MB.
	MaxReceiptBytes int64 = 2 * 1024 * 1024

	multipartOverheadBytes int64 = 64 * 1024
	maxBulkDownloadIDs           = 500
	maxBulkJSONBodyBytes   int64 = 1 << 20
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

// Handler serves receipt OCR, receipt preview, and bulk download endpoints.
type Handler struct {
	categories   category.Store
	transactions transaction.Store
	receipts     ReceiptStore
	analyzer     ReceiptAnalyzer
	nowFn        func() time.Time
}

// NewHandler constructs a receipt OCR & archive HTTP handler.
func NewHandler(
	categories category.Store,
	transactions transaction.Store,
	receipts ReceiptStore,
	analyzer ReceiptAnalyzer,
) *Handler {
	return &Handler{
		categories:   categories,
		transactions: transactions,
		receipts:     receipts,
		analyzer:     analyzer,
		nowFn:        time.Now,
	}
}

type bulkDownloadRequest struct {
	TransactionIDs []string `json:"transaction_ids"`
}

// ScanReceipt handles POST /api/v1/ocr/receipt.
// It validates the uploaded receipt image (<= 2 MB, jpg/jpeg/png/webp via extension/MIME and magic bytes),
// fetches user categories as context, invokes Gemini Flash Vision, archives the image in ReceiptStore,
// and returns a draft transaction JSON without saving a transaction to Firestore.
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

	imageBytes, filename, mimeType, statusCode, validationMsg := readAndValidateReceipt(w, r)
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

	if h.receipts != nil {
		saved, saveErr := h.receipts.Save(r.Context(), authUser.UID, filename, mimeType, imageBytes, ReceiptMetadata{
			MerchantName: normalized.MerchantName,
			Nominal:      normalized.Nominal,
			Timestamp:    normalized.Timestamp,
			Notes:        normalized.Notes,
			RawItems:     normalized.RawItems,
		})
		if saveErr != nil {
			log.Printf("ocr save receipt error for user %s: %v", authUser.UID, saveErr)
			httpx.WriteError(w, http.StatusInternalServerError, "ekstraksi berhasil, tetapi gagal menyimpan arsip gambar nota")
			return
		}
		normalized.ReceiptID = saved.ID
		normalized.ReceiptURL = "/api/v1/receipts/" + saved.ID
	}

	httpx.WriteJSON(w, http.StatusOK, normalized)
}

// GetReceipt handles GET /api/v1/receipts/{id} and streams the owner's stored receipt image.
func (h *Handler) GetReceipt(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if h.receipts == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "receipt store is not configured")
		return
	}

	id := strings.TrimSpace(r.PathValue("id"))
	if id == "" {
		httpx.WriteError(w, http.StatusBadRequest, "receipt id wajib diisi")
		return
	}

	rec, err := h.receipts.Get(r.Context(), authUser.UID, id)
	if err != nil {
		if errors.Is(err, ErrReceiptNotFound) {
			httpx.WriteError(w, http.StatusNotFound, ErrReceiptNotFound.Error())
			return
		}
		if errors.Is(err, ErrReceiptForbidden) {
			httpx.WriteError(w, http.StatusForbidden, ErrReceiptForbidden.Error())
			return
		}
		log.Printf("get receipt error (%s, %s): %v", authUser.UID, id, err)
		httpx.WriteError(w, http.StatusInternalServerError, "gagal mengambil gambar nota")
		return
	}

	mimeType := rec.MimeType
	if !allowedMIMETypes[strings.ToLower(mimeType)] {
		mimeType = "image/jpeg"
	}

	dispositionType := "inline"
	if r.URL.Query().Get("download") == "1" {
		dispositionType = "attachment"
	}
	filename := sanitizeReceiptFilename(rec.Filename, mimeType)

	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("Content-Disposition", fmt.Sprintf("%s; filename=%q", dispositionType, filename))
	w.Header().Set("Cache-Control", "private, max-age=3600")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(rec.Data)
}

// BulkDownloadReceipts handles POST /api/v1/receipts/bulk-download.
// It receives transaction IDs owned by the user and returns a ZIP archive containing all stored receipts.
func (h *Handler) BulkDownloadReceipts(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if h.transactions == nil || h.receipts == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "receipt archive store is not configured")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxBulkJSONBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var payload bulkDownloadRequest
	if err := dec.Decode(&payload); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "payload JSON tidak valid")
		return
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		httpx.WriteError(w, http.StatusBadRequest, "payload hanya boleh berisi satu objek JSON")
		return
	}

	requestedSet, err := validateBulkTransactionIDs(payload.TransactionIDs)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	userTxs, err := h.transactions.List(r.Context(), authUser.UID, transaction.ListFilter{})
	if err != nil {
		log.Printf("bulk download list transactions error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "gagal memuat data transaksi")
		return
	}

	type txReceiptPair struct {
		tx        transaction.Transaction
		receiptID string
	}

	pairs := make([]txReceiptPair, 0)
	receiptIDs := make([]string, 0)
	seenReceipts := make(map[string]struct{})
	for _, tx := range userTxs {
		if _, selected := requestedSet[tx.ID]; !selected {
			continue
		}
		receiptID, ok := transaction.ExtractReceiptID(tx.SourceImageURL)
		if !ok {
			continue
		}
		if _, seen := seenReceipts[receiptID]; seen {
			continue
		}
		seenReceipts[receiptID] = struct{}{}
		pairs = append(pairs, txReceiptPair{tx: tx, receiptID: receiptID})
		receiptIDs = append(receiptIDs, receiptID)
	}

	if len(pairs) == 0 {
		httpx.WriteError(w, http.StatusNotFound, "tidak ada nota tersimpan pada transaksi yang dipilih")
		return
	}

	receiptMap, err := h.receipts.GetBatch(r.Context(), authUser.UID, receiptIDs)
	if err != nil {
		if errors.Is(err, ErrReceiptForbidden) {
			httpx.WriteError(w, http.StatusForbidden, ErrReceiptForbidden.Error())
			return
		}
		log.Printf("bulk download get receipts error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "gagal mengambil file nota dari penyimpanan")
		return
	}

	var zipBuf bytes.Buffer
	zw := zip.NewWriter(&zipBuf)
	usedNames := make(map[string]int)
	addedCount := 0

	for _, pair := range pairs {
		rec, exists := receiptMap[pair.receiptID]
		if !exists || len(rec.Data) == 0 {
			continue
		}

		entryName := buildZipEntryName(pair.tx, rec, usedNames)
		fw, zipErr := zw.Create(entryName)
		if zipErr != nil {
			_ = zw.Close()
			httpx.WriteError(w, http.StatusInternalServerError, "gagal membuat arsip ZIP nota")
			return
		}
		if _, writeErr := fw.Write(rec.Data); writeErr != nil {
			_ = zw.Close()
			httpx.WriteError(w, http.StatusInternalServerError, "gagal menulis data nota ke arsip ZIP")
			return
		}
		addedCount++
	}

	if closeErr := zw.Close(); closeErr != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "gagal menyelesaikan arsip ZIP nota")
		return
	}

	if addedCount == 0 {
		httpx.WriteError(w, http.StatusNotFound, "file nota tidak ditemukan di penyimpanan")
		return
	}

	archiveName := fmt.Sprintf("nota-transaksi-%s.zip", h.nowFn().Format("20060102"))
	w.Header().Set("Content-Type", "application/zip")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", archiveName))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(zipBuf.Bytes())
}

func validateBulkTransactionIDs(rawIDs []string) (map[string]struct{}, error) {
	if len(rawIDs) == 0 {
		return nil, errors.New("transaction_ids minimal berisi satu ID transaksi")
	}

	set := make(map[string]struct{}, len(rawIDs))
	for _, raw := range rawIDs {
		id := strings.TrimSpace(raw)
		if id == "" {
			return nil, errors.New("transaction_ids tidak boleh berisi nilai kosong")
		}
		set[id] = struct{}{}
	}
	if len(set) > maxBulkDownloadIDs {
		return nil, fmt.Errorf("maksimal %d transaksi per bulk download", maxBulkDownloadIDs)
	}
	return set, nil
}

func buildZipEntryName(tx transaction.Transaction, rec Receipt, used map[string]int) string {
	ext := extForMIME(rec.MimeType)
	catSlug := sanitizeSlug(tx.Category)
	if catSlug == "" {
		catSlug = "nota"
	}
	shortID := tx.ID
	if len(shortID) > 8 {
		shortID = shortID[:8]
	}

	base := fmt.Sprintf("%s_%s_%s_%.0f_%s", tx.Date, tx.Type, catSlug, tx.Amount, shortID)
	count := used[base]
	used[base] = count + 1
	if count > 0 {
		base = fmt.Sprintf("%s_%d", base, count+1)
	}
	return base + ext
}

func readAndValidateReceipt(w http.ResponseWriter, r *http.Request) ([]byte, string, string, int, string) {
	ct := strings.ToLower(strings.TrimSpace(r.Header.Get("Content-Type")))
	if !strings.HasPrefix(ct, "multipart/form-data") {
		return nil, "", "", http.StatusBadRequest, "content-type harus multipart/form-data"
	}

	r.Body = http.MaxBytesReader(w, r.Body, MaxReceiptBytes+multipartOverheadBytes)
	if err := r.ParseMultipartForm(MaxReceiptBytes); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return nil, "", "", http.StatusRequestEntityTooLarge, "ukuran file struk maksimal 2 MB"
		}
		return nil, "", "", http.StatusBadRequest, "gagal membaca data multipart upload struk"
	}
	if r.MultipartForm != nil {
		defer func() { _ = r.MultipartForm.RemoveAll() }()
	}

	file, header, err := r.FormFile("receipt")
	if err != nil {
		return nil, "", "", http.StatusBadRequest, "field multipart 'receipt' wajib diisi"
	}
	defer func() { _ = file.Close() }()

	filename := "receipt"
	if header != nil {
		if header.Filename != "" {
			filename = header.Filename
		}
		if ext := strings.ToLower(strings.TrimSpace(filepath.Ext(header.Filename))); ext != "" && !allowedExtensions[ext] {
			return nil, "", "", http.StatusBadRequest, "format file tidak didukung; hanya JPG/JPEG, PNG, dan WebP yang diizinkan"
		}
		partType := strings.ToLower(strings.TrimSpace(strings.Split(header.Header.Get("Content-Type"), ";")[0]))
		if partType != "" && partType != "application/octet-stream" && !isAllowedMIME(partType) {
			return nil, "", "", http.StatusBadRequest, "tipe MIME file tidak didukung; hanya image/jpeg, image/png, dan image/webp yang diizinkan"
		}
	}

	imageBytes, err := io.ReadAll(io.LimitReader(file, MaxReceiptBytes+1))
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return nil, "", "", http.StatusRequestEntityTooLarge, "ukuran file struk maksimal 2 MB"
		}
		return nil, "", "", http.StatusBadRequest, "gagal membaca file struk"
	}

	if len(imageBytes) == 0 {
		return nil, "", "", http.StatusBadRequest, "file struk tidak boleh kosong"
	}
	if int64(len(imageBytes)) > MaxReceiptBytes {
		return nil, "", "", http.StatusRequestEntityTooLarge, "ukuran file struk melebihi batas maksimal 2 MB"
	}

	detectedMIME := strings.ToLower(strings.TrimSpace(strings.Split(http.DetectContentType(imageBytes), ";")[0]))
	if !allowedMIMETypes[detectedMIME] {
		return nil, "", "", http.StatusBadRequest, "isi file bukan gambar valid (hanya JPG/JPEG, PNG, atau WebP berdasarkan deteksi konten)"
	}

	return imageBytes, filename, detectedMIME, http.StatusOK, ""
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
	result.MerchantName = strings.TrimSpace(result.MerchantName)
	if result.MerchantName == "" {
		if idx := strings.Index(result.Notes, " - "); idx > 0 {
			result.MerchantName = strings.TrimSpace(result.Notes[:idx])
		}
	}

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
