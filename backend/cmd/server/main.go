package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"cashflow-backend/internal/budget"
	"cashflow-backend/internal/category"
	"cashflow-backend/internal/dashboard"
	"cashflow-backend/internal/database"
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
	Status     string `json:"status"`
	Service    string `json:"service"`
	PostgreSQL string `json:"postgresql"`
	Auth       string `json:"auth"`
	Timestamp  string `json:"timestamp"`
}

func main() {
	_ = godotenv.Load()
	port := getEnv("PORT", "8080")
	allowedOrigin := getEnv("CORS_ALLOWED_ORIGIN", "http://localhost:3000")
	projectID := os.Getenv("FIREBASE_PROJECT_ID")
	credentialsPath := os.Getenv("GOOGLE_APPLICATION_CREDENTIALS")
	databaseURL := os.Getenv("DATABASE_URL")

	initCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	fbClient, err := firebase.NewClient(initCtx, projectID, credentialsPath)
	if err != nil {
		log.Fatalf("firebase auth initialization error: %v", err)
	}
	defer func() {
		if closeErr := fbClient.Close(); closeErr != nil {
			log.Printf("warning: %v", closeErr)
		}
	}()

	pool, err := database.Connect(initCtx, databaseURL)
	if err != nil {
		log.Fatalf("postgresql connection error: %v", err)
	}
	if pool != nil {
		defer pool.Close()
		if migErr := database.Migrate(initCtx, pool); migErr != nil {
			log.Fatalf("postgresql migration error: %v", migErr)
		}
		log.Printf("postgresql connected and schema migrated")
	} else {
		log.Printf("warning: DATABASE_URL is not configured; database-backed endpoints will return 503")
	}

	var (
		tokenVerifier  middleware.TokenVerifier
		userStore      user.Store
		categoryStore  category.Store
		txStore        transaction.Store
		receiptStore   ocr.ReceiptStore
		analyticsStore dashboard.AnalyticsStore
		budgetStore    budget.Store
	)
	if fbClient != nil {
		tokenVerifier = fbClient
	}
	if pool != nil {
		userStore = user.NewPostgresStore(pool)
		categoryStore = category.NewPostgresStore(pool)
		txStore = transaction.NewPostgresStore(pool)
		receiptStore = ocr.NewPostgresReceiptStore(pool)
		analyticsStore = dashboard.NewPostgresAnalyticsStore(pool)
		budgetStore = budget.NewPostgresStore(pool)
	}

	userHandler := user.NewHandler(userStore)
	categoryHandler := category.NewHandler(categoryStore)
	txHandler := transaction.NewHandler(txStore, categoryStore)
	decisionHandler := decision.NewHandler(txStore, userStore)
	dashboardHandler := dashboard.NewHandler(txStore, categoryStore, userStore, analyticsStore)
	budgetHandler := budget.NewHandler(budgetStore)
	ocrAnalyzer := ocr.NewGeminiAnalyzer(os.Getenv("GEMINI_API_KEY"), getEnv("GEMINI_MODEL", "gemini-3.5-flash-lite"))
	ocrHandler := ocr.NewHandler(categoryStore, txStore, receiptStore, ocrAnalyzer)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/v1/health", func(w http.ResponseWriter, r *http.Request) {
		authStatus := "not_configured"
		if fbClient != nil && fbClient.Auth != nil {
			authStatus = "configured"
		}

		pgStatus := "not_configured"
		if pool != nil {
			if pingErr := pool.Ping(r.Context()); pingErr != nil {
				log.Printf("health check postgresql error: %v", pingErr)
				httpx.WriteJSON(w, http.StatusServiceUnavailable, healthStatus{
					Status:     "degraded",
					Service:    "cashflow-backend",
					PostgreSQL: "unreachable",
					Auth:       authStatus,
					Timestamp:  time.Now().UTC().Format(time.RFC3339),
				})
				return
			}
			pgStatus = "connected"
		}

		httpx.WriteJSON(w, http.StatusOK, healthStatus{
			Status:     "ok",
			Service:    "cashflow-backend",
			PostgreSQL: pgStatus,
			Auth:       authStatus,
			Timestamp:  time.Now().UTC().Format(time.RFC3339),
		})
	})

	mux.Handle("POST /api/v1/users/sync", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(userHandler.Sync)))
	mux.Handle("PATCH /api/v1/users/initial-balance", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(userHandler.UpdateInitialBalance)))
	mux.Handle("PATCH /api/v1/users/profile", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(userHandler.UpdateProfile)))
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
	mux.Handle("POST /api/v1/transactions/receipt-split", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.CreateReceiptSplit)))
	mux.Handle("PUT /api/v1/transactions/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.Update)))
	mux.Handle("DELETE /api/v1/transactions/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(txHandler.Delete)))
	mux.Handle("GET /api/v1/budgets", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(budgetHandler.List)))
	mux.Handle("PUT /api/v1/budgets", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(budgetHandler.Upsert)))
	mux.Handle("DELETE /api/v1/budgets/{id}", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(budgetHandler.Delete)))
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
