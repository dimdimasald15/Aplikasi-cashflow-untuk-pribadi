package transaction

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
)

const maxReceiptSplitItems = 500
const maxReceiptSplitTotal int64 = 1<<53 - 1 // Exact integer range shared with the browser.

type receiptSplitRequest struct {
	ReceiptID string             `json:"receipt_id"`
	Date      string             `json:"date"`
	Total     int64              `json:"total"`
	Items     []receiptSplitItem `json:"items"`
}

type receiptSplitItem struct {
	Name     string `json:"name"`
	Amount   int64  `json:"amount"`
	Category string `json:"category"`
}

// CreateReceiptSplit saves a reviewed purchase receipt as one expense per item.
func (h *Handler) CreateReceiptSplit(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.UserFromContext(r.Context())
	if !ok || authUser.UID == "" {
		httpx.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if h.store == nil || h.categoryStore == nil {
		httpx.WriteError(w, http.StatusServiceUnavailable, "Penyimpanan transaksi atau kategori belum tersedia.")
		return
	}

	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxRequestBodyBytes))
	dec.DisallowUnknownFields()
	var raw receiptSplitRequest
	if err := dec.Decode(&raw); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Data transaksi struk tidak valid.")
		return
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		httpx.WriteError(w, http.StatusBadRequest, "Payload harus berisi satu objek JSON.")
		return
	}
	raw.ReceiptID = strings.TrimSpace(raw.ReceiptID)
	receiptURL := "/api/v1/receipts/" + raw.ReceiptID
	if id, ok := ExtractReceiptID(receiptURL); !ok || id != raw.ReceiptID {
		httpx.WriteError(w, http.StatusBadRequest, "ID nota tidak valid.")
		return
	}
	if len(raw.Items) == 0 || len(raw.Items) > maxReceiptSplitItems || raw.Total < 1 || raw.Total > maxReceiptSplitTotal {
		httpx.WriteError(w, http.StatusBadRequest, "Isi total struk dan 1 sampai 500 item.")
		return
	}

	allowed, err := h.allowedCategoriesByType(r.Context(), authUser.UID)
	if err != nil {
		log.Printf("receipt split list categories error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "Gagal memuat kategori pengeluaran.")
		return
	}
	if len(allowed[category.TypeExpense]) == 0 {
		httpx.WriteError(w, http.StatusBadRequest, "Buat kategori pengeluaran sebelum menyimpan item struk.")
		return
	}

	inputs := make([]CreateInput, 0, len(raw.Items))
	var total int64
	for i, item := range raw.Items {
		name := strings.TrimSpace(item.Name)
		if name == "" || strings.ContainsRune(name, 0) || item.Amount < 1 || item.Amount > maxReceiptSplitTotal {
			httpx.WriteError(w, http.StatusBadRequest, fmt.Sprintf("Lengkapi nama dan nominal Rupiah yang valid pada item %d.", i+1))
			return
		}
		input, err := ValidateAndNormalize(CreateInput{
			Type:           category.TypeExpense,
			Amount:         float64(item.Amount),
			Category:       item.Category,
			Date:           raw.Date,
			Notes:          name,
			SourceImageURL: receiptURL,
		}, allowed)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, fmt.Sprintf("Item %d: %v", i+1, err))
			return
		}
		inputs = append(inputs, input)
		total += item.Amount
	}
	if total != raw.Total {
		httpx.WriteError(w, http.StatusBadRequest, "Total item harus sama dengan total struk.")
		return
	}

	err = h.store.CreateReceiptSplit(r.Context(), authUser.UID, raw.ReceiptID, inputs)
	switch {
	case errors.Is(err, ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Nota tidak ditemukan.")
	case errors.Is(err, ErrReceiptAlreadySaved):
		httpx.WriteError(w, http.StatusConflict, "Nota ini sudah memiliki transaksi. Cek daftar transaksi.")
	case errors.Is(err, ErrReceiptCategoriesChanged):
		httpx.WriteError(w, http.StatusConflict, "Kategori pengeluaran berubah. Muat ulang daftar kategori sebelum menyimpan.")
	case err != nil:
		log.Printf("create receipt split error (%s): %v", authUser.UID, err)
		httpx.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan transaksi struk.")
	default:
		httpx.WriteJSON(w, http.StatusCreated, struct {
			CreatedCount int `json:"created_count"`
		}{CreatedCount: len(inputs)})
	}
}
