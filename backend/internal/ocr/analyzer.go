package ocr

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"cashflow-backend/internal/category"
)

const (
	defaultGeminiModel   = "gemini-3.5-flash-lite"
	defaultGeminiBaseURL = "https://generativelanguage.googleapis.com"
)

// ErrNotConfigured indicates GEMINI_API_KEY is missing in environment configuration.
var ErrNotConfigured = errors.New("GEMINI_API_KEY belum dikonfigurasi pada server")

// RawItem represents a single extracted line item from a receipt image.
type RawItem struct {
	Name  string  `json:"name"`
	Price float64 `json:"price"`
}

// ReceiptScanResult is the structured JSON returned by POST /api/v1/ocr/receipt.
type ReceiptScanResult struct {
	ReceiptID             string                   `json:"receipt_id,omitempty"`
	ReceiptURL            string                   `json:"receipt_url,omitempty"`
	MerchantName          string                   `json:"merchant_name,omitempty"`
	Nominal               float64                  `json:"nominal"`
	Timestamp             string                   `json:"timestamp"`
	SuggestedCategoryID   string                   `json:"suggested_category_id"`
	SuggestedCategoryName string                   `json:"suggested_category_name"`
	SuggestedType         category.TransactionType `json:"suggested_type"`
	Notes                 string                   `json:"notes"`
	RawItems              []RawItem                `json:"raw_items"`
}

// ReceiptAnalyzer abstracts multimodal receipt OCR extraction for testability.
type ReceiptAnalyzer interface {
	Analyze(ctx context.Context, imageBytes []byte, mimeType string, categories []category.Category) (ReceiptScanResult, error)
}

// GeminiAnalyzer calls Gemini Flash Vision API to extract structured receipt data.
type GeminiAnalyzer struct {
	apiKey     string
	model      string
	baseURL    string
	httpClient *http.Client
}

// NewGeminiAnalyzer creates a Gemini Vision receipt analyzer using the provided API key and optional model override.
func NewGeminiAnalyzer(apiKey, model string) *GeminiAnalyzer {
	trimmedModel := strings.TrimSpace(model)
	if trimmedModel == "" {
		trimmedModel = defaultGeminiModel
	}
	return &GeminiAnalyzer{
		apiKey:  strings.TrimSpace(apiKey),
		model:   trimmedModel,
		baseURL: defaultGeminiBaseURL,
		httpClient: &http.Client{
			Timeout: 45 * time.Second,
		},
	}
}

type geminiRequest struct {
	Contents         []geminiContent        `json:"contents"`
	GenerationConfig geminiGenerationConfig `json:"generationConfig"`
}

type geminiContent struct {
	Parts []geminiPart `json:"parts"`
}

type geminiPart struct {
	Text       string            `json:"text,omitempty"`
	InlineData *geminiInlineData `json:"inlineData,omitempty"`
}

type geminiInlineData struct {
	MimeType string `json:"mimeType"`
	Data     string `json:"data"`
}

type geminiGenerationConfig struct {
	Temperature      float64        `json:"temperature"`
	ResponseMimeType string         `json:"responseMimeType"`
	ResponseSchema   map[string]any `json:"responseSchema"`
}

type geminiResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
	Error *struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
		Status  string `json:"status"`
	} `json:"error,omitempty"`
}

// Analyze sends the receipt image and user category context to Gemini Flash Vision and parses the JSON output.
func (g *GeminiAnalyzer) Analyze(
	ctx context.Context,
	imageBytes []byte,
	mimeType string,
	categories []category.Category,
) (ReceiptScanResult, error) {
	if g == nil || g.apiKey == "" {
		return ReceiptScanResult{}, ErrNotConfigured
	}

	prompt := buildReceiptPrompt(categories)
	encodedImage := base64.StdEncoding.EncodeToString(imageBytes)

	reqBody := geminiRequest{
		Contents: []geminiContent{
			{
				Parts: []geminiPart{
					{Text: prompt},
					{
						InlineData: &geminiInlineData{
							MimeType: mimeType,
							Data:     encodedImage,
						},
					},
				},
			},
		},
		GenerationConfig: geminiGenerationConfig{
			Temperature:      0.1,
			ResponseMimeType: "application/json",
			ResponseSchema:   receiptResponseSchema(),
		},
	}

	payload, err := json.Marshal(reqBody)
	if err != nil {
		return ReceiptScanResult{}, fmt.Errorf("marshal gemini request: %w", err)
	}

	endpoint := fmt.Sprintf("%s/v1beta/models/%s:generateContent", strings.TrimRight(g.baseURL, "/"), g.model)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return ReceiptScanResult{}, fmt.Errorf("create gemini request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", g.apiKey)

	resp, err := g.httpClient.Do(req)
	if err != nil {
		return ReceiptScanResult{}, fmt.Errorf("call gemini vision api: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 2*1024*1024))
	if err != nil {
		return ReceiptScanResult{}, fmt.Errorf("read gemini response: %w", err)
	}

	var parsed geminiResponse
	if unmarshalErr := json.Unmarshal(respBytes, &parsed); unmarshalErr != nil {
		if resp.StatusCode >= 400 {
			return ReceiptScanResult{}, fmt.Errorf("gemini api returned status %d: %s", resp.StatusCode, strings.TrimSpace(string(respBytes)))
		}
		return ReceiptScanResult{}, fmt.Errorf("decode gemini response: %w", unmarshalErr)
	}

	if parsed.Error != nil {
		return ReceiptScanResult{}, fmt.Errorf("gemini api error (%d %s): %s", parsed.Error.Code, parsed.Error.Status, parsed.Error.Message)
	}
	if resp.StatusCode >= 400 {
		return ReceiptScanResult{}, fmt.Errorf("gemini api error status %d", resp.StatusCode)
	}
	if len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return ReceiptScanResult{}, errors.New("gemini tidak mengembalikan hasil ekstraksi struk")
	}

	rawText := strings.TrimSpace(parsed.Candidates[0].Content.Parts[0].Text)
	rawText = stripJSONFences(rawText)

	var result ReceiptScanResult
	if err := json.Unmarshal([]byte(rawText), &result); err != nil {
		return ReceiptScanResult{}, fmt.Errorf("parse structured ocr json: %w", err)
	}

	if result.RawItems == nil {
		result.RawItems = []RawItem{}
	}
	return result, nil
}

func buildReceiptPrompt(categories []category.Category) string {
	var b strings.Builder
	b.WriteString("Anda adalah asisten OCR pencatatan keuangan pribadi. Ekstrak data dari gambar struk belanja berikut ke dalam JSON terstruktur.\n\n")
	b.WriteString("Aturan ekstraksi:\n")
	b.WriteString("1. nominal: total akhir pembayaran pada struk (grand total / total bayar setelah diskon & pajak) sebagai angka float tanpa simbol mata uang atau pemisah ribuan. Jika rupiah tertulis 45.000 atau 45,000, kembalikan 45000.\n")
	b.WriteString("2. timestamp: tanggal & waktu transaksi pada struk dalam format ISO 8601 (contoh: 2026-12-05T14:30:00+07:00 atau 2026-12-05 jika hanya tanggal). Jika tanggal tidak terbaca sama sekali, isi string kosong \"\".\n")
	b.WriteString("3. suggested_category_id & suggested_type: pilih SATU kategori paling relevan dari daftar kategori milik user di bawah ini. Isi suggested_category_id persis dengan field id dan suggested_type persis dengan field type kategori tersebut.\n")
	b.WriteString("4. merchant_name: nama toko atau merchant pada struk (jika tidak terbaca, isi string kosong \"\").\n")
	b.WriteString("5. notes: format ringkas '[Nama Toko/Merchant] - [Ringkasan Item Utama]' dalam bahasa Indonesia (maksimal 200 karakter).\n")
	b.WriteString("6. raw_items: satu entri {name, price} per baris barang yang terbaca. price adalah subtotal baris untuk seluruh kuantitas, setelah diskon khusus barang jika tertera. Jangan memakai harga satuan jika subtotal baris tertera. Jangan membagi diskon atau biaya tingkat struk ke barang dan jangan mengarang item untuk menyamakan total.\n\n")
	b.WriteString("Daftar kategori user:\n")

	if len(categories) == 0 {
		b.WriteString("- (tidak ada kategori, gunakan suggested_category_id=\"\" dan suggested_type=\"EXPENSE\")\n")
	} else {
		for _, cat := range categories {
			fmt.Fprintf(&b, "- id: %q | name: %q | type: %q\n", cat.ID, cat.Name, cat.Type)
		}
	}

	return b.String()
}

func receiptResponseSchema() map[string]any {
	return map[string]any{
		"type": "OBJECT",
		"properties": map[string]any{
			"nominal": map[string]any{
				"type":        "NUMBER",
				"description": "Total akhir pembayaran pada struk",
			},
			"timestamp": map[string]any{
				"type":        "STRING",
				"description": "Tanggal transaksi format ISO 8601 atau string kosong jika tidak tertera",
			},
			"suggested_category_id": map[string]any{
				"type":        "STRING",
				"description": "ID kategori user yang paling cocok",
			},
			"suggested_category_name": map[string]any{
				"type":        "STRING",
				"description": "Nama kategori user yang paling cocok",
			},
			"suggested_type": map[string]any{
				"type":        "STRING",
				"enum":        []string{"INCOME", "EXPENSE", "INVESTMENT", "DEBT_IN", "DEBT_OUT"},
				"description": "Tipe transaksi sesuai kategori terpilih",
			},
			"merchant_name": map[string]any{
				"type":        "STRING",
				"description": "Nama toko atau merchant pada struk",
			},
			"notes": map[string]any{
				"type":        "STRING",
				"description": "Format: [Nama Toko/Merchant] - [Ringkasan Item Utama]",
			},
			"raw_items": map[string]any{
				"type": "ARRAY",
				"items": map[string]any{
					"type": "OBJECT",
					"properties": map[string]any{
						"name": map[string]any{"type": "STRING"},
						"price": map[string]any{
							"type":        "NUMBER",
							"description": "Subtotal satu baris barang untuk seluruh kuantitas, setelah diskon khusus barang jika tertera",
						},
					},
					"required": []string{"name", "price"},
				},
			},
		},
		"required": []string{
			"nominal",
			"timestamp",
			"suggested_category_id",
			"suggested_type",
			"notes",
			"raw_items",
		},
	}
}

func stripJSONFences(s string) string {
	trimmed := strings.TrimSpace(s)
	if strings.HasPrefix(trimmed, "```json") {
		trimmed = strings.TrimPrefix(trimmed, "```json")
	} else if strings.HasPrefix(trimmed, "```") {
		trimmed = strings.TrimPrefix(trimmed, "```")
	}
	trimmed = strings.TrimSuffix(trimmed, "```")
	return strings.TrimSpace(trimmed)
}
