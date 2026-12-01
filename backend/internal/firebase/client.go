package firebase

import (
	"context"
	"errors"
	"fmt"
	"os"

	"cashflow-backend/internal/middleware"

	"cloud.google.com/go/firestore"
	firebase "firebase.google.com/go/v4"
	"firebase.google.com/go/v4/auth"
	"google.golang.org/api/iterator"
	"google.golang.org/api/option"
)

// Client wraps Firebase dependencies used across backend handlers.
type Client struct {
	Auth      *auth.Client
	Firestore *firestore.Client
}

// NewClient initializes Firebase Admin SDK, Auth, and Firestore when credentials are configured.
// If GOOGLE_APPLICATION_CREDENTIALS is empty, it returns a nil Client without error so
// local development can verify HTTP wiring before Firebase service account keys are added.
func NewClient(ctx context.Context, projectID, credentialsPath string) (*Client, error) {
	if credentialsPath == "" {
		return nil, nil
	}

	if _, err := os.Stat(credentialsPath); err != nil {
		return nil, fmt.Errorf("firebase credentials file check failed (%s): %w", credentialsPath, err)
	}

	cfg := &firebase.Config{ProjectID: projectID}
	app, err := firebase.NewApp(ctx, cfg, option.WithCredentialsFile(credentialsPath))
	if err != nil {
		return nil, fmt.Errorf("failed to initialize firebase app: %w", err)
	}

	authClient, err := app.Auth(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to initialize firebase auth client: %w", err)
	}

	fs, err := app.Firestore(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to initialize firestore client: %w", err)
	}

	return &Client{
		Auth:      authClient,
		Firestore: fs,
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

// Close releases underlying Firestore resources.
func (c *Client) Close() error {
	if c == nil || c.Firestore == nil {
		return nil
	}
	if err := c.Firestore.Close(); err != nil {
		return fmt.Errorf("failed to close firestore client: %w", err)
	}
	return nil
}

// Ping verifies Firestore connectivity by attempting a lightweight metadata read.
func (c *Client) Ping(ctx context.Context) error {
	if c == nil || c.Firestore == nil {
		return fmt.Errorf("firestore client is not initialized")
	}
	iter := c.Firestore.Collections(ctx)
	_, err := iter.Next()
	if err != nil && !errors.Is(err, iterator.Done) {
		return fmt.Errorf("firestore ping failed: %w", err)
	}
	return nil
}
