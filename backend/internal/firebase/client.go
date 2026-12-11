package firebase

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"
	"strings"

	"cashflow-backend/internal/middleware"

	firebase "firebase.google.com/go/v4"
	"firebase.google.com/go/v4/auth"
	"google.golang.org/api/option"
)

// Client wraps Firebase Authentication dependencies used for verifying user ID tokens.
type Client struct {
	Auth *auth.Client
}

// NewClient initializes Firebase Admin SDK Auth client using FIREBASE_CREDENTIALS_JSON
// (raw JSON or base64-encoded JSON) first, falling back to credentialsPath (GOOGLE_APPLICATION_CREDENTIALS).
// If neither is configured, it returns (nil, nil) so local development can inspect wiring cleanly.
func NewClient(ctx context.Context, projectID, credentialsPath string) (*Client, error) {
	rawCreds := strings.TrimSpace(os.Getenv("FIREBASE_CREDENTIALS_JSON"))
	var opt option.ClientOption
	var detectedProjectID string

	switch {
	case rawCreds != "":
		credBytes, parsedProjectID, err := parseCredentialsJSON(rawCreds)
		if err != nil {
			return nil, fmt.Errorf("invalid FIREBASE_CREDENTIALS_JSON: %w", err)
		}
		detectedProjectID = parsedProjectID
		opt = option.WithCredentialsJSON(credBytes)
	case strings.TrimSpace(credentialsPath) != "":
		if _, err := os.Stat(credentialsPath); err != nil {
			return nil, fmt.Errorf("firebase credentials file check failed (%s): %w", credentialsPath, err)
		}
		opt = option.WithCredentialsFile(credentialsPath)
	default:
		return nil, nil
	}

	effectiveProjectID := strings.TrimSpace(projectID)
	if effectiveProjectID == "" {
		effectiveProjectID = detectedProjectID
	}

	cfg := &firebase.Config{ProjectID: effectiveProjectID}
	app, err := firebase.NewApp(ctx, cfg, opt)
	if err != nil {
		return nil, fmt.Errorf("failed to initialize firebase app: %w", err)
	}

	authClient, err := app.Auth(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to initialize firebase auth client: %w", err)
	}

	return &Client{
		Auth: authClient,
	}, nil
}

// VerifyIDToken validates a Firebase ID token and returns the authenticated user claims.
func (c *Client) VerifyIDToken(ctx context.Context, idToken string) (middleware.AuthUser, error) {
	if c == nil || c.Auth == nil {
		return middleware.AuthUser{}, middleware.ErrAuthNotConfigured
	}

	token, err := c.Auth.VerifyIDToken(ctx, idToken)
	if err != nil {
		return middleware.AuthUser{}, fmt.Errorf("failed to verify firebase id token: %w", err)
	}

	email, _ := token.Claims["email"].(string)
	return middleware.AuthUser{
		UID:   token.UID,
		Email: email,
	}, nil
}

// Close satisfies lifecycle cleanup symmetry; Firebase Auth client needs no explicit close.
func (c *Client) Close() error {
	return nil
}

func parseCredentialsJSON(raw string) ([]byte, string, error) {
	trimmed := strings.TrimSpace(raw)
	var credBytes []byte
	if strings.HasPrefix(trimmed, "{") {
		credBytes = []byte(trimmed)
	} else {
		decoded, err := base64.StdEncoding.DecodeString(trimmed)
		if err != nil {
			return nil, "", fmt.Errorf("expected raw JSON or base64-encoded JSON: %w", err)
		}
		credBytes = decoded
	}

	var meta struct {
		ProjectID string `json:"project_id"`
	}
	if err := json.Unmarshal(credBytes, &meta); err != nil {
		return nil, "", fmt.Errorf("decoded credentials are not valid JSON: %w", err)
	}
	return credBytes, meta.ProjectID, nil
}
