# Peta Fitur & Arsitektur: Aplikasi cashflow untuk pribadi

## Diagram Alur Arsitektur (Mermaid)

```mermaid
flowchart TD
  %% Nodes
  app["Aplikasi Cashflow Pribadi (Next.js)"]:::module
  auth["Autentikasi Pengguna"]:::module
  category["Manajemen Kategori (5 Tipe & Lock is_default)"]:::module
  transaction["Manajemen Transaksi & Import/Export CSV"]:::module
  budget["Manajemen Anggaran (Budgets)"]:::module
  spk["SPK Barang Tersier"]:::module
  dashboard["Dashboard Visualisasi (SQL Pivot, Line, Donut, Insights)"]:::module
  receipt["OCR Scan Struk (Gemini Flash Vision)"]:::module
  usersTbl["users"]:::entity
  catTbl["categories"]:::entity
  txTbl["transactions"]:::entity
  budgetTbl["budgets"]:::entity
  rcptTbl["receipts (BYTEA + JSONB)"]:::entity
  fbAuth["Firebase Authentication"]:::integration
  pgNeon["PostgreSQL (Neon / pgxpool)"]:::integration

  %% Edges / Relations
  app -->|ID Token| auth
  auth -->|verifikasi token| fbAuth
  auth -->|sync & saldo awal| usersTbl
  app -->|kelola & toggle is_default| category
  category -->|CRUD & sync| catTbl
  app -->|kelola & CSV| transaction
  transaction -->|merujuk & auto-create EXPENSE| catTbl
  transaction -->|CRUD & bulk delete| txTbl
  app -->|kelola anggaran| budget
  budget -->|simpan & hitung realisasi| budgetTbl
  budget -->|SUM realisasi| txTbl
  spk -->|mengevaluasi| txTbl
  dashboard -->|SUM / GROUP BY / DATE_TRUNC| txTbl
  dashboard -->|warna & tipe| catTbl
  receipt -->|cocokkan kategori| catTbl
  receipt -->|simpan gambar & item JSONB| rcptTbl
  receipt -->|review pisah per item & simpan atomik| transaction
  transaction -->|banyak transaksi menaut ke satu nota| receipt
  usersTbl -.-> pgNeon
  catTbl -.-> pgNeon
  txTbl -.-> pgNeon
  budgetTbl -.-> pgNeon
  rcptTbl -.-> pgNeon

  %% Visual Styling
  classDef module fill:#3b82f6,stroke:#1d4ed8,color:#ffffff,stroke-width:2px;
  classDef entity fill:#6366f1,stroke:#4338ca,color:#ffffff,stroke-width:2px;
  classDef integration fill:#f59e0b,stroke:#d97706,color:#ffffff,stroke-width:2px;
```

## Daftar Modul & Entitas
- **Aplikasi Cashflow Pribadi (Next.js)** (Modul — termasuk review OCR pisah per item, pengelompokan transaksi per nota, preview nota bermerchant/timestamp/seluruh item, serta toolbar Zoom/Rotate/Tab Baru)
- **Autentikasi Pengguna** (Modul — verifikasi ID token via Firebase Authentication)
- **Manajemen Kategori (5 Tipe & Lock `is_default`)** (Modul — seluruh kategori milik user di PostgreSQL; `is_default == true` dapat di-CRUD, `is_default == false` terkunci)
- **Manajemen Transaksi & Import/Export CSV** (Modul — CRUD, hapus massal, pisah struk per item ke banyak transaksi `EXPENSE` yang menaut ke satu `receipts`, grouping daftar per nota, header CSV `Timestamp,Month,Week,Category Cashflow,Nominal,Notes`)
- **Manajemen Anggaran (`budgets`)** (Modul — `GET/PUT/DELETE /api/v1/budgets` dengan perbandingan realisasi pengeluaran)
- **SPK Barang Tersier** (Modul)
- **Dashboard Visualisasi** (Modul — agregasi SQL `SUM`, `GROUP BY`, `DATE_TRUNC` untuk Pivot Table Jan–Des, Rounded Line Graph Recharts, Monthly Expense Donut Chart, Smart Insights deterministik)
- **OCR Scan Struk (Gemini Flash Vision)** (Modul — `POST /api/v1/ocr/receipt` untuk ekstraksi struk + arsip nota `receipts` `BYTEA`/`JSONB`, review `POST /api/v1/transactions/receipt-split` untuk pisah per item secara atomik, preview `GET /api/v1/receipts/{id}` dan daftar item per nota via `GET /api/v1/transactions?receipt_id={id}`, & bulk download `.zip` `POST /api/v1/receipts/bulk-download` yang mendedupe per nota berbeda)
- **`users` / `categories` / `transactions` / `budgets` / `receipts`** (Tabel Relasional PostgreSQL dengan nominal `BIGINT` dan index `user_id` & `transaction_date`)
- **Firebase Authentication** (Integrasi Eksternal — verifikasi ID Token pengguna)
- **PostgreSQL (Neon / `pgxpool`)** (Basis Data Utama — `DATABASE_URL` + auto-migration `backend/internal/database/schema.sql`)
- **Deployment & Operasional** (Infrastruktur — Vercel untuk `frontend/`, Render dengan container `backend/Dockerfile` untuk backend (Cloud Run/Railway sebagai alternatif Docker), multi-origin CORS, & `GET /health`)

## Pengaturan (`/settings`)

- UI: `frontend/src/app/settings/`, `components/Avatar.tsx`, `lib/theme.ts`, `lib/themes.ts`, `lib/profile.ts`.
- API: `backend/internal/user/handler.go` (`UpdateProfile`); data: `users.display_name`, `users.bio`, `users.avatar`.
