package ocr

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/textproto"
	"strings"
	"testing"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/transaction"
)

type stubCategoryStore struct {
	categories []category.Category
	err        error
}

func (s *stubCategoryStore) ListForUser(_ context.Context, _ string, _ category.TransactionType) ([]category.Category, error) {
	if s.err != nil {
		return nil, s.err
	}
	return s.categories, nil
}

func (s *stubCategoryStore) Create(_ context.Context, _ string, _ category.CreateInput) (category.Category, error) {
	return category.Category{}, nil
}

func (s *stubCategoryStore) Update(_ context.Context, _, _ string, _ category.CreateInput) (category.Category, error) {
	return category.Category{}, nil
}

func (s *stubCategoryStore) Delete(_ context.Context, _, _ string) error {
	return nil
}

func (s *stubCategoryStore) ToggleDefault(_ context.Context, _, _ string, _ *bool) (category.Category, error) {
	return category.Category{}, nil
}

type stubTxStore struct {
	items []transaction.Transaction
	err   error
}

func (s *stubTxStore) List(_ context.Context, userID string, _ transaction.ListFilter) ([]transaction.Transaction, error) {
	if s.err != nil {
		return nil, s.err
	}
	out := make([]transaction.Transaction, 0)
	for _, tx := range s.items {
		if tx.UserID == userID {
			out = append(out, tx)
		}
	}
	return out, nil
}

func (s *stubTxStore) Create(_ context.Context, _ string, _ transaction.CreateInput) (transaction.Transaction, error) {
	return transaction.Transaction{}, nil
}

func (s *stubTxStore) Update(_ context.Context, _, _ string, _ transaction.CreateInput) (transaction.Transaction, error) {
	return transaction.Transaction{}, nil
}

func (s *stubTxStore) Delete(_ context.Context, _, _ string) error {
	return nil
}

func (s *stubTxStore) CreateReceiptSplit(_ context.Context, _, _ string, _ []transaction.CreateInput) error {
	panic("unexpected call")
}

func (s *stubTxStore) BulkDelete(_ context.Context, _ string, _ []string) (int, error) {
	return 0, nil
}

type memoryReceiptStore struct {
	seq   int
	items map[string]Receipt
}

func newMemoryReceiptStore() *memoryReceiptStore {
	return &memoryReceiptStore{
		items: make(map[string]Receipt),
	}
}

func (m *memoryReceiptStore) Save(_ context.Context, userID, filename, mimeType string, data []byte, meta ...ReceiptMetadata) (Receipt, error) {
	m.seq++
	id := fmt.Sprintf("rcpt-%d", m.seq)
	var md ReceiptMetadata
	if len(meta) > 0 {
		md = meta[0]
	}
	rec := Receipt{
		ID:           id,
		UserID:       userID,
		Filename:     sanitizeReceiptFilename(filename, mimeType),
		MimeType:     mimeType,
		SizeBytes:    len(data),
		Data:         append([]byte(nil), data...),
		MerchantName: md.MerchantName,
		OCRNominal:   md.Nominal,
		OCRTimestamp: md.Timestamp,
		OCRItems:     md.RawItems,
		OCRNotes:     md.Notes,
		CreatedAt:    time.Now().UTC(),
	}
	m.items[id] = rec
	return rec, nil
}

func (m *memoryReceiptStore) Get(_ context.Context, userID, id string) (Receipt, error) {
	rec, ok := m.items[id]
	if !ok {
		return Receipt{}, ErrReceiptNotFound
	}
	if rec.UserID != userID {
		return Receipt{}, ErrReceiptForbidden
	}
	return rec, nil
}

func (m *memoryReceiptStore) GetBatch(_ context.Context, userID string, ids []string) (map[string]Receipt, error) {
	out := make(map[string]Receipt)
	for _, id := range ids {
		rec, ok := m.items[id]
		if !ok {
			continue
		}
		if rec.UserID != userID {
			return nil, ErrReceiptForbidden
		}
		out[id] = rec
	}
	return out, nil
}

type stubAnalyzer struct {
	result     ReceiptScanResult
	err        error
	lastMIME   string
	lastBytes  []byte
	lastCats   []category.Category
	callCounts int
}

func (s *stubAnalyzer) Analyze(
	_ context.Context,
	imageBytes []byte,
	mimeType string,
	categories []category.Category,
) (ReceiptScanResult, error) {
	s.callCounts++
	s.lastBytes = imageBytes
	s.lastMIME = mimeType
	s.lastCats = categories
	if s.err != nil {
		return ReceiptScanResult{}, s.err
	}
	return s.result, nil
}

func sampleJPEGBytes(extraPadding int) []byte {
	base := []byte{0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 'J', 'F', 'I', 'F', 0x00, 0x01, 0xFF, 0xD9}
	if extraPadding <= 0 {
		return base
	}
	out := make([]byte, len(base)+extraPadding)
	copy(out, base)
	return out
}

func samplePNGBytes() []byte {
	return []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0x00, 0x00, 0x00, 0x0D, 'I', 'H', 'D', 'R'}
}

func sampleWebPBytes() []byte {
	return []byte{'R', 'I', 'F', 'F', 0x24, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '}
}

func buildMultipartReceiptRequest(t *testing.T, fieldName, filename, partContentType string, payload []byte) *http.Request {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)

	if fieldName != "" {
		header := make(textproto.MIMEHeader)
		header.Set("Content-Disposition", `form-data; name="`+fieldName+`"; filename="`+filename+`"`)
		if partContentType != "" {
			header.Set("Content-Type", partContentType)
		}
		part, err := writer.CreatePart(header)
		if err != nil {
			t.Fatalf("CreatePart error: %v", err)
		}
		if _, err := part.Write(payload); err != nil {
			t.Fatalf("part.Write error: %v", err)
		}
	}

	if err := writer.Close(); err != nil {
		t.Fatalf("writer.Close error: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/ocr/receipt", &body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	ctx := middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: "user-123", Email: "u@example.com"})
	return req.WithContext(ctx)
}

func withAuthUser(req *http.Request, uid string) *http.Request {
	ctx := middleware.ContextWithUser(req.Context(), middleware.AuthUser{UID: uid, Email: uid + "@example.com"})
	return req.WithContext(ctx)
}

func TestScanReceiptValidation(t *testing.T) {
	catStore := &stubCategoryStore{
		categories: []category.Category{
			{ID: "cat-food", Name: "Makan/minum", Type: category.TypeExpense},
		},
	}

	t.Run("rejects missing receipt field", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, nil, nil, analyzer)

		req := buildMultipartReceiptRequest(t, "other_field", "struk.jpg", "image/jpeg", sampleJPEGBytes(0))
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d (%s)", rec.Code, rec.Body.String())
		}
		if analyzer.callCounts != 0 {
			t.Fatalf("analyzer should not be called on invalid upload")
		}
	})

	t.Run("rejects disallowed extension like .gif or .pdf", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, nil, nil, analyzer)

		req := buildMultipartReceiptRequest(t, "receipt", "struk.pdf", "application/pdf", []byte("%PDF-1.4 sample"))
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d (%s)", rec.Code, rec.Body.String())
		}
	})

	t.Run("rejects spoofed .jpg file with non-image magic bytes", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, nil, nil, analyzer)

		gifBytes := []byte("GIF89a\x01\x00\x01\x00\x00\x00\x00;")
		req := buildMultipartReceiptRequest(t, "receipt", "fake-struk.jpg", "image/jpeg", gifBytes)
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for spoofed magic bytes, got %d (%s)", rec.Code, rec.Body.String())
		}
		if analyzer.callCounts != 0 {
			t.Fatalf("analyzer must not run on spoofed file")
		}
	})

	t.Run("rejects empty file", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, nil, nil, analyzer)

		req := buildMultipartReceiptRequest(t, "receipt", "empty.png", "image/png", []byte{})
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d (%s)", rec.Code, rec.Body.String())
		}
	})

	t.Run("rejects file exceeding 2 MB", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, nil, nil, analyzer)

		oversized := sampleJPEGBytes(int(MaxReceiptBytes) + 1024)
		req := buildMultipartReceiptRequest(t, "receipt", "huge.jpg", "image/jpeg", oversized)
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusRequestEntityTooLarge {
			t.Fatalf("expected 413, got %d (%s)", rec.Code, rec.Body.String())
		}
		if analyzer.callCounts != 0 {
			t.Fatalf("analyzer must not run on oversized image")
		}
	})

	t.Run("returns 503 when GEMINI_API_KEY is missing", func(t *testing.T) {
		h := NewHandler(catStore, nil, nil, NewGeminiAnalyzer("", ""))
		req := buildMultipartReceiptRequest(t, "receipt", "struk.png", "image/png", samplePNGBytes())
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("expected 503, got %d (%s)", rec.Code, rec.Body.String())
		}
	})
}

func TestScanReceiptSuccessAndArchive(t *testing.T) {
	catStore := &stubCategoryStore{
		categories: []category.Category{
			{ID: "income-salary", Name: "Salary", Type: category.TypeIncome},
			{ID: "cat-makan", Name: "Makan/minum", Type: category.TypeExpense},
			{ID: "cat-emas", Name: "Cicil Emas", Type: category.TypeInvestment},
		},
	}

	fixedNow := time.Date(2026, 12, 5, 10, 30, 0, 0, time.FixedZone("WIB", 7*3600))

	t.Run("accepts WebP magic bytes, archives receipt, and normalizes metadata", func(t *testing.T) {
		receiptStore := newMemoryReceiptStore()
		analyzer := &stubAnalyzer{
			result: ReceiptScanResult{
				Nominal:             48500,
				Timestamp:           "",
				SuggestedCategoryID: "cat-makan",
				SuggestedType:       category.TypeIncome, // intentionally mismatched to verify alignment
				Notes:               "Indomaret - Roti tawar, Kopi susu",
				RawItems: []RawItem{
					{Name: "Roti Tawar", Price: 18500},
					{Name: "Kopi Susu", Price: 30000},
				},
			},
		}
		h := NewHandler(catStore, nil, receiptStore, analyzer)
		h.nowFn = func() time.Time { return fixedNow }

		req := buildMultipartReceiptRequest(t, "receipt", "struk.webp", "image/webp", sampleWebPBytes())
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", rec.Code, rec.Body.String())
		}

		var resp ReceiptScanResult
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatalf("decode response error: %v", err)
		}

		if resp.ReceiptID != "rcpt-1" || resp.ReceiptURL != "/api/v1/receipts/rcpt-1" {
			t.Fatalf("expected archived receipt metadata, got id=%q url=%q", resp.ReceiptID, resp.ReceiptURL)
		}
		if resp.Nominal != 48500 {
			t.Fatalf("expected nominal 48500, got %v", resp.Nominal)
		}
		if resp.Timestamp != fixedNow.Format(time.RFC3339) {
			t.Fatalf("expected fallback timestamp %q, got %q", fixedNow.Format(time.RFC3339), resp.Timestamp)
		}
		if resp.SuggestedCategoryID != "cat-makan" || resp.SuggestedCategoryName != "Makan/minum" {
			t.Fatalf("expected matched category cat-makan/Makan/minum, got %q/%q", resp.SuggestedCategoryID, resp.SuggestedCategoryName)
		}
		if resp.SuggestedType != category.TypeExpense {
			t.Fatalf("expected SuggestedType EXPENSE aligned with category, got %q", resp.SuggestedType)
		}
		if len(resp.RawItems) != 2 {
			t.Fatalf("expected 2 raw items, got %d", len(resp.RawItems))
		}
	})

	t.Run("accepts PNG at exact 2 MB boundary and preserves receipt date", func(t *testing.T) {
		analyzer := &stubAnalyzer{
			result: ReceiptScanResult{
				Nominal:             125000,
				Timestamp:           "2026-11-28",
				SuggestedCategoryID: "unknown-id",
				SuggestedType:       category.TypeInvestment,
				Notes:               "Pegadaian - Cicil emas 0.1g",
				RawItems:            nil,
			},
		}
		h := NewHandler(catStore, nil, nil, analyzer)
		h.nowFn = func() time.Time { return fixedNow }

		exactTwoMB := make([]byte, MaxReceiptBytes)
		copy(exactTwoMB, samplePNGBytes())

		req := buildMultipartReceiptRequest(t, "receipt", "receipt.png", "image/png", exactTwoMB)
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200 at exact 2 MB, got %d (%s)", rec.Code, rec.Body.String())
		}

		var resp ReceiptScanResult
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatalf("decode response error: %v", err)
		}

		if !strings.HasPrefix(resp.Timestamp, "2026-11-28T") {
			t.Fatalf("expected receipt date preserved in ISO 8601, got %q", resp.Timestamp)
		}
		if resp.SuggestedCategoryID != "cat-emas" || resp.SuggestedType != category.TypeInvestment {
			t.Fatalf("expected fallback to investment category cat-emas, got %q (%q)", resp.SuggestedCategoryID, resp.SuggestedType)
		}
		if resp.RawItems == nil {
			t.Fatalf("expected non-nil empty raw_items slice")
		}
	})
}

func TestGetReceiptAndBulkDownload(t *testing.T) {
	receiptStore := newMemoryReceiptStore()
	r1, _ := receiptStore.Save(context.Background(), "user-123", "indomaret.jpg", "image/jpeg", sampleJPEGBytes(0))
	r2, _ := receiptStore.Save(context.Background(), "user-123", "pegadaian.png", "image/png", samplePNGBytes())
	rOther, _ := receiptStore.Save(context.Background(), "other-user", "secret.jpg", "image/jpeg", sampleJPEGBytes(0))

	txStore := &stubTxStore{
		items: []transaction.Transaction{
			{
				ID:             "tx-101",
				UserID:         "user-123",
				Type:           category.TypeExpense,
				Amount:         48500,
				Category:       "Makan/minum",
				Date:           "2026-12-05",
				SourceImageURL: "/api/v1/receipts/" + r1.ID,
			},
			{
				ID:             "tx-102",
				UserID:         "user-123",
				Type:           category.TypeInvestment,
				Amount:         125000,
				Category:       "Cicil Emas",
				Date:           "2026-12-04",
				SourceImageURL: "http://localhost:8080/api/v1/receipts/" + r2.ID,
			},
			{
				ID:       "tx-103",
				UserID:   "user-123",
				Type:     category.TypeIncome,
				Amount:   5000000,
				Category: "Salary",
				Date:     "2026-12-01",
			},
			{
				ID:             "tx-104",
				UserID:         "user-123",
				Type:           category.TypeExpense,
				Amount:         22000,
				Category:       "Kebutuhan Rumah",
				Date:           "2026-12-05",
				SourceImageURL: "/api/v1/receipts/" + r1.ID,
			},
		},
	}

	h := NewHandler(&stubCategoryStore{}, txStore, receiptStore, &stubAnalyzer{})
	h.nowFn = func() time.Time { return time.Date(2026, 12, 5, 11, 0, 0, 0, time.UTC) }

	t.Run("GetReceipt serves owner receipt and denies non-owner", func(t *testing.T) {
		req := withAuthUser(httptest.NewRequest(http.MethodGet, "/api/v1/receipts/"+r1.ID, nil), "user-123")
		req.SetPathValue("id", r1.ID)
		rec := httptest.NewRecorder()
		h.GetReceipt(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", rec.Code, rec.Body.String())
		}
		if rec.Header().Get("Content-Type") != "image/jpeg" {
			t.Fatalf("expected image/jpeg content-type, got %q", rec.Header().Get("Content-Type"))
		}
		if !bytes.Equal(rec.Body.Bytes(), sampleJPEGBytes(0)) {
			t.Fatalf("returned receipt bytes mismatch")
		}

		reqForbidden := withAuthUser(httptest.NewRequest(http.MethodGet, "/api/v1/receipts/"+rOther.ID, nil), "user-123")
		reqForbidden.SetPathValue("id", rOther.ID)
		recForbidden := httptest.NewRecorder()
		h.GetReceipt(recForbidden, reqForbidden)
		if recForbidden.Code != http.StatusForbidden {
			t.Fatalf("expected 403 for non-owner receipt, got %d", recForbidden.Code)
		}

		reqMissing := withAuthUser(httptest.NewRequest(http.MethodGet, "/api/v1/receipts/does-not-exist", nil), "user-123")
		reqMissing.SetPathValue("id", "does-not-exist")
		recMissing := httptest.NewRecorder()
		h.GetReceipt(recMissing, reqMissing)
		if recMissing.Code != http.StatusNotFound {
			t.Fatalf("expected 404, got %d", recMissing.Code)
		}
	})

	t.Run("BulkDownloadReceipts returns 400 on empty ids and 404 when no receipts attached", func(t *testing.T) {
		reqEmpty := withAuthUser(
			httptest.NewRequest(http.MethodPost, "/api/v1/receipts/bulk-download", strings.NewReader(`{"transaction_ids":[]}`)),
			"user-123",
		)
		recEmpty := httptest.NewRecorder()
		h.BulkDownloadReceipts(recEmpty, reqEmpty)
		if recEmpty.Code != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d", recEmpty.Code)
		}

		reqNoImg := withAuthUser(
			httptest.NewRequest(http.MethodPost, "/api/v1/receipts/bulk-download", strings.NewReader(`{"transaction_ids":["tx-103"]}`)),
			"user-123",
		)
		recNoImg := httptest.NewRecorder()
		h.BulkDownloadReceipts(recNoImg, reqNoImg)
		if recNoImg.Code != http.StatusNotFound {
			t.Fatalf("expected 404 when no saved receipts exist, got %d", recNoImg.Code)
		}
	})

	t.Run("BulkDownloadReceipts returns one ZIP entry per distinct receipt", func(t *testing.T) {
		reqZip := withAuthUser(
			httptest.NewRequest(http.MethodPost, "/api/v1/receipts/bulk-download", strings.NewReader(`{"transaction_ids":["tx-101","tx-102","tx-103","tx-104"]}`)),
			"user-123",
		)
		recZip := httptest.NewRecorder()
		h.BulkDownloadReceipts(recZip, reqZip)

		if recZip.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", recZip.Code, recZip.Body.String())
		}
		if recZip.Header().Get("Content-Type") != "application/zip" {
			t.Fatalf("expected application/zip, got %q", recZip.Header().Get("Content-Type"))
		}

		zipBytes := recZip.Body.Bytes()
		zr, err := zip.NewReader(bytes.NewReader(zipBytes), int64(len(zipBytes)))
		if err != nil {
			t.Fatalf("invalid zip returned: %v", err)
		}
		if len(zr.File) != 2 {
			t.Fatalf("expected 2 files in zip archive, got %d", len(zr.File))
		}

		gotFiles := make(map[string][]byte)
		for _, f := range zr.File {
			rc, openErr := f.Open()
			if openErr != nil {
				t.Fatalf("zip open %s error: %v", f.Name, openErr)
			}
			content, readErr := io.ReadAll(rc)
			_ = rc.Close()
			if readErr != nil {
				t.Fatalf("zip read %s error: %v", f.Name, readErr)
			}
			gotFiles[f.Name] = content
		}

		expected1 := "2026-12-05_EXPENSE_Makan_minum_48500_tx-101.jpg"
		expected2 := "2026-12-04_INVESTMENT_Cicil_Emas_125000_tx-102.png"
		if !bytes.Equal(gotFiles[expected1], sampleJPEGBytes(0)) {
			t.Fatalf("missing or corrupted %s in zip (keys: %v)", expected1, keysOf(gotFiles))
		}
		if !bytes.Equal(gotFiles[expected2], samplePNGBytes()) {
			t.Fatalf("missing or corrupted %s in zip (keys: %v)", expected2, keysOf(gotFiles))
		}
	})
}

func keysOf(m map[string][]byte) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	return keys
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestGeminiAnalyzerHTTPRoundTrip(t *testing.T) {
	analyzer := NewGeminiAnalyzer("test-key", "")
	analyzer.httpClient = &http.Client{
		Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			if r.Header.Get("x-goog-api-key") != "test-key" {
				t.Fatalf("missing x-goog-api-key header")
			}
			if !strings.Contains(r.URL.Path, "/v1beta/models/gemini-3.5-flash-lite:generateContent") {
				t.Fatalf("unexpected gemini path: %s", r.URL.Path)
			}

			rec := httptest.NewRecorder()
			rec.Header().Set("Content-Type", "application/json")
			rec.WriteHeader(http.StatusOK)
			_, _ = rec.WriteString(`{
				"candidates": [{
					"content": {
						"parts": [{
							"text": "{\"nominal\": 32000, \"timestamp\": \"2026-12-04T19:15:00+07:00\", \"suggested_category_id\": \"cat-makan\", \"suggested_category_name\": \"Makan/minum\", \"suggested_type\": \"EXPENSE\", \"notes\": \"Warung Mba - Nasi Goreng, Es Teh\", \"raw_items\": [{\"name\": \"Nasi Goreng\", \"price\": 25000}, {\"name\": \"Es Teh\", \"price\": 7000}]}"
						}]
					}
				}]
			}`)
			return rec.Result(), nil
		}),
	}

	res, err := analyzer.Analyze(
		context.Background(),
		sampleJPEGBytes(0),
		"image/jpeg",
		[]category.Category{{ID: "cat-makan", Name: "Makan/minum", Type: category.TypeExpense}},
	)
	if err != nil {
		t.Fatalf("Analyze error: %v", err)
	}
	if res.Nominal != 32000 || res.SuggestedCategoryID != "cat-makan" || len(res.RawItems) != 2 {
		t.Fatalf("unexpected parsed result: %+v", res)
	}
}
