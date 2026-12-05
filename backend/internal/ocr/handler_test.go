package ocr

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/textproto"
	"strings"
	"testing"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/middleware"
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

func TestScanReceiptValidation(t *testing.T) {
	catStore := &stubCategoryStore{
		categories: []category.Category{
			{ID: "cat-food", Name: "Makan/minum", Type: category.TypeExpense},
		},
	}

	t.Run("rejects missing receipt field", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, analyzer)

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
		h := NewHandler(catStore, analyzer)

		req := buildMultipartReceiptRequest(t, "receipt", "struk.pdf", "application/pdf", []byte("%PDF-1.4 sample"))
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d (%s)", rec.Code, rec.Body.String())
		}
	})

	t.Run("rejects spoofed .jpg file with non-image magic bytes", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, analyzer)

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
		h := NewHandler(catStore, analyzer)

		req := buildMultipartReceiptRequest(t, "receipt", "empty.png", "image/png", []byte{})
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d (%s)", rec.Code, rec.Body.String())
		}
	})

	t.Run("rejects file exceeding 2 MB", func(t *testing.T) {
		analyzer := &stubAnalyzer{}
		h := NewHandler(catStore, analyzer)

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
		h := NewHandler(catStore, NewGeminiAnalyzer("", ""))
		req := buildMultipartReceiptRequest(t, "receipt", "struk.png", "image/png", samplePNGBytes())
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("expected 503, got %d (%s)", rec.Code, rec.Body.String())
		}
	})
}

func TestScanReceiptSuccessAndNormalization(t *testing.T) {
	catStore := &stubCategoryStore{
		categories: []category.Category{
			{ID: "income-salary", Name: "Salary", Type: category.TypeIncome},
			{ID: "cat-makan", Name: "Makan/minum", Type: category.TypeExpense},
			{ID: "cat-emas", Name: "Cicil Emas", Type: category.TypeInvestment},
		},
	}

	fixedNow := time.Date(2026, 12, 5, 10, 30, 0, 0, time.FixedZone("WIB", 7*3600))

	t.Run("accepts WebP magic bytes and normalizes missing timestamp and category metadata", func(t *testing.T) {
		analyzer := &stubAnalyzer{
			result: ReceiptScanResult{
				Nominal:             48500,
				Timestamp:           "",
				SuggestedCategoryID: "cat-makan",
				SuggestedType:       category.TypeIncome, // intentionally mismatched to verify handler aligns with user category
				Notes:               "Indomaret - Roti tawar, Kopi susu",
				RawItems: []RawItem{
					{Name: "Roti Tawar", Price: 18500},
					{Name: "Kopi Susu", Price: 30000},
				},
			},
		}
		h := NewHandler(catStore, analyzer)
		h.nowFn = func() time.Time { return fixedNow }

		req := buildMultipartReceiptRequest(t, "receipt", "struk.webp", "image/webp", sampleWebPBytes())
		rec := httptest.NewRecorder()
		h.ScanReceipt(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d (%s)", rec.Code, rec.Body.String())
		}
		if analyzer.lastMIME != "image/webp" {
			t.Fatalf("expected detected MIME image/webp, got %q", analyzer.lastMIME)
		}
		if len(analyzer.lastCats) != 3 {
			t.Fatalf("expected 3 categories passed to analyzer, got %d", len(analyzer.lastCats))
		}

		var resp ReceiptScanResult
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatalf("decode response error: %v", err)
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
		h := NewHandler(catStore, analyzer)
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
