package database

import (
	"context"
	_ "embed"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed schema.sql
var schemaSQL string

// Connect initializes a pgxpool connection pool from DATABASE_URL and verifies connectivity.
// If databaseURL is empty, it returns (nil, nil) so callers can detect unconfigured persistence.
func Connect(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	trimmed := strings.TrimSpace(databaseURL)
	if trimmed == "" {
		return nil, nil
	}

	cfg, err := pgxpool.ParseConfig(trimmed)
	if err != nil {
		return nil, fmt.Errorf("failed to parse DATABASE_URL: %w", err)
	}
	cfg.MaxConns = 10
	cfg.MinConns = 1
	cfg.MaxConnLifetime = 30 * time.Minute
	cfg.MaxConnIdleTime = 5 * time.Minute

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("failed to create pgxpool: %w", err)
	}

	if pingErr := pool.Ping(ctx); pingErr != nil {
		pool.Close()
		return nil, fmt.Errorf("failed to ping postgresql: %w", pingErr)
	}

	return pool, nil
}

// Migrate executes the idempotent embedded SQL schema (CREATE TABLE/INDEX IF NOT EXISTS).
func Migrate(ctx context.Context, pool *pgxpool.Pool) error {
	if pool == nil {
		return fmt.Errorf("postgresql pool is not initialized")
	}

	if _, err := pool.Exec(ctx, schemaSQL); err != nil {
		return fmt.Errorf("failed to apply postgresql schema migration: %w", err)
	}
	return nil
}
