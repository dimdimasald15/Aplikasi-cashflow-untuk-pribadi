package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/dashboard"
	"cashflow-backend/internal/decision"
	"cashflow-backend/internal/firebase"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/ocr"
	"cashflow-backend/internal/transaction"
	"cashflow-backend/internal/user"

	"github.com/joho/godotenv"
)

type healthStatus struct {
	Status    string `json:"status"`
	Service   string `json:"service"`
	Firestore string `json:"firestore"`
	Timestamp string `json:"timestamp"`
}

func main() {
	_ = godotenv.Load()
	port := getEnv("PORT", "8080")
	allowedOrigin := getEnv("CORS_ALLOWED_ORIGIN", "http://localhost:3000")
	projectID := os.Getenv("FIREBASE_PROJECT_ID")
	credentialsPath := os.Getenv("GOOGLE_APPLICATION_CREDENTIALS")

	initCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	fbClient, err := firebase.NewClient(initCtx, projectID, credentialsPath)
	if err != nil {
		log.Fatalf("firebase initialization error: %v", err)
	}
	defer func() {
		if closeErr := fbClient.Close(); closeErr != nil {
			log.Printf("warning: %v", closeErr)
		}
	}()

	var (
		tokenVerifier middleware.TokenVerifier
		userStore     user.Store
		categoryStore category.Store
		txStore       transaction.Store
		receiptStore  ocr.ReceiptStore
	)
	if fbClient != nil {
		tokenVerifier = fbClient
		userStore = user.NewFirestoreStore(fbClient.Firestore)
		categoryStore = category.NewFirestoreStore(fbClient.Firestore)
		txStore = transaction.NewFirestoreStore(fbClient.Firestore)
		receiptStore = ocr.NewFirestoreReceiptStore(fbClient.Firestore)
	}

	userHandler := user.NewHandler(userStore)
	categoryHandler := category.NewHandler(categoryStore)
	txHandler := transaction.NewHandler(txStore, categoryStore)
	decisionHandler := decision.NewHandler(txStore, userStore)
	dashboardHandler := dashboard.NewHandler(txStore, categoryStore, userStore)
	ocrAnalyzer := ocr.NewGeminiAnalyzer(os.Getenv("GEMINI_API_KEY"), getEnv("GEMINI_MODEL", "gemini-3.5-flash-lite"))
	ocrHandler := ocr.NewHandler(categoryStore, txStore, receiptStore, ocrAnalyzer)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", func(w http.ResponseWriter, r *http.Request) {
		fsStatus := "not_configured"
		if fbClient != nil {
			if pingErr := fbClient.Ping(r.Context()); pingErr != nil {
				log.Printf("health check firestore error: %v", pingErr)
				httpx.WriteJSON(w, http.StatusServiceUnavailable, healthStatus{
					Status:    "degraded",
					Service:   "cashflow-backend",
					Firestore: "unreachable",
					Timestamp: time.Now().UTC().Format(time.RFC3339),
				})
				return
			}
			fsStatus = "connected"
		}

		httpx.WriteJSON(w, http.StatusOK, healthStatus{
			Status:    "ok",
			Service:   "cashflow-backend",
			Firestore: fsStatus,
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		})
	})

	mux.Handle("POST /api/v1/users/sync", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(userHandler.Sync)))
	mux.Handle("PATCH /api/v1/users/initial-balance", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(userHandler.UpdateInitialBalance)))
	mux.Handle("GET /api/v1/categories", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(categoryHandler.List)))
	mux.Handle("POST /api/v1/categories", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(categoryHandler.Create)))
	mux.Handle("PUT /api/v1/categories/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(categoryHandler.Update)))
	mux.Handle("PATCH /api/v1/categories/{id}/toggle-default", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(categoryHandler.ToggleDefault)))
	mux.Handle("DELETE /api/v1/categories/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(categoryHandler.Delete)))
	mux.Handle("GET /api/v1/transactions", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.List)))
	mux.Handle("POST /api/v1/transactions", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.Create)))
	mux.Handle("GET /api/v1/transactions/export", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.ExportCSV)))
	mux.Handle("POST /api/v1/transactions/import", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.ImportCSV)))
	mux.Handle("POST /api/v1/transactions/bulk-delete", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.BulkDelete)))
	mux.Handle("PUT /api/v1/transactions/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.Update)))
	mux.Handle("DELETE /api/v1/transactions/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.Delete)))
	mux.Handle("POST /api/v1/decision/evaluate", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(decisionHandler.Evaluate)))
	mux.Handle("GET /api/v1/dashboard/analytics", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(dashboardHandler.Analytics)))
	mux.Handle("POST /api/v1/ocr/receipt", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(ocrHandler.ScanReceipt)))
	mux.Handle("GET /api/v1/receipts/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(ocrHandler.GetReceipt)))
	mux.Handle("POST /api/v1/receipts/bulk-download", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(ocrHandler.BulkDownloadReceipts)))

	addr := ":" + port
	log.Printf("starting cashflow backend on %s", addr)
	if err := http.ListenAndServe(addr, httpx.CORS(allowedOrigin, mux)); err != nil {
		log.Fatalf("server stopped: %v", err)
	}
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
