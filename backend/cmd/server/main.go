package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"cashflow-backend/internal/category"
	"cashflow-backend/internal/firebase"
	"cashflow-backend/internal/httpx"
	"cashflow-backend/internal/middleware"
	"cashflow-backend/internal/user"
)

type healthStatus struct {
	Status    string `json:"status"`
	Service   string `json:"service"`
	Firestore string `json:"firestore"`
	Timestamp string `json:"timestamp"`
}

func main() {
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
	)
	if fbClient != nil {
		tokenVerifier = fbClient
		userStore = user.NewFirestoreStore(fbClient.Firestore)
		categoryStore = category.NewFirestoreStore(fbClient.Firestore)
	}

	userHandler := user.NewHandler(userStore)
	categoryHandler := category.NewHandler(categoryStore)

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
	mux.Handle("GET /api/v1/categories", middleware.RequireAuth(tokenVerifier, http.HandlerFunc(categoryHandler.List)))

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
