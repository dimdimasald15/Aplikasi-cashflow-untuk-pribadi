-- Users profile & opening balance settings (authenticated via Firebase Auth UID)
CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    initial_balance BIGINT NOT NULL DEFAULT 0 CHECK (initial_balance >= 0),
    categories_seeded BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Profil yang bisa diubah pengguna (idempoten untuk tabel yang sudah ada)
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT NOT NULL DEFAULT '';

-- User-owned transaction categories (seeded defaults & custom)
CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name VARCHAR(64) NOT NULL,
    type VARCHAR(16) NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'INVESTMENT', 'DEBT_IN', 'DEBT_OUT')),
    color_code VARCHAR(16) NOT NULL DEFAULT '#64748b',
    is_default BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_user_type_name_unique
    ON categories (user_id, type, LOWER(name));

-- Stored receipt images and structured OCR item details
CREATE TABLE IF NOT EXISTS receipts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime_type VARCHAR(64) NOT NULL,
    size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
    image_data BYTEA NOT NULL,
    merchant_name TEXT NOT NULL DEFAULT '',
    ocr_nominal BIGINT NOT NULL DEFAULT 0,
    ocr_timestamp TEXT NOT NULL DEFAULT '',
    ocr_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    ocr_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_receipts_user_id ON receipts (user_id);

-- Cashflow transactions (nominal stored as BIGINT Rupiah)
CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type VARCHAR(16) NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'INVESTMENT', 'DEBT_IN', 'DEBT_OUT')),
    amount BIGINT NOT NULL CHECK (amount > 0),
    category VARCHAR(64) NOT NULL,
    transaction_date DATE NOT NULL,
    week SMALLINT NOT NULL CHECK (week BETWEEN 1 AND 5),
    notes VARCHAR(500) NOT NULL DEFAULT '',
    source_image_url VARCHAR(1024) NOT NULL DEFAULT '',
    ocr_confidence_score DOUBLE PRECISION,
    receipt_id TEXT REFERENCES receipts(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_transaction_date ON transactions (transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_receipt_id ON transactions (receipt_id) WHERE receipt_id IS NOT NULL;

-- Monthly budgets per category (nominal stored as BIGINT Rupiah)
CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    category VARCHAR(64) NOT NULL,
    month VARCHAR(7) NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
    amount BIGINT NOT NULL CHECK (amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON budgets (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_user_month_category_unique
    ON budgets (user_id, month, LOWER(category));
