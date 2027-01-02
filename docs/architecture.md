# Panduan Arsitektur & Aturan Teknis: Aplikasi cashflow untuk pribadi

## Pilihan Teknologi (Tech Stack)
- **Fullstack / Frontend**: Next.js (App Router) + Tailwind CSS + Recharts
- **Backend API**: Go (`net/http` standard library, Go 1.22+ method routing)
- **Database Utama**: PostgreSQL (Neon) menggunakan driver `github.com/jackc/pgx/v5/pgxpool` (`DATABASE_URL`) dengan auto-migration SQL saat startup
- **Autentikasi**: Firebase Authentication (verifikasi ID Token di backend Go via Firebase Admin SDK)
- **Pola Arsitektur**: Decoupled Frontend (Next.js) + REST API Backend (Go) + PostgreSQL (Neon) + Firebase Auth

## Keputusan Spesifikasi & Pertanyaan Terjawab
- **q1**: OCR struk terstruktur menggunakan layanan multimodal tunggal (Gemini Flash Vision API default `gemini-3.5-flash-lite` via `GEMINI_API_KEY`, dipanggil di backend Go dengan `r.Context()` dan interface `ReceiptAnalyzer` untuk testability)
- **q2**: Diputuskan otomatis oleh rekomendasi AI + SPK Barang Tersier berbasis aturan & skor berbobot
- **q3**: Multi-platform (responsif desktop & mobile)

## Skema Relasional PostgreSQL (`backend/internal/database/schema.sql`)
- Seluruh nominal Rupiah (`amount`, `initial_balance`, `ocr_nominal`) disimpan menggunakan tipe **`BIGINT`**.
- Detail item hasil ekstraksi OCR disimpan dalam kolom **`ocr_items` bertipe `JSONB`** pada tabel `receipts`, bersama gambar biner (`image_data BYTEA`) dan `merchant_name`.
- Tabel utama:
  - `users` (`uid`, `email`, `initial_balance`, `categories_seeded`, `created_at`)
  - `categories` (`id`, `user_id`, `name`, `type`, `color_code`, `is_default`, `created_at`) — index pada `user_id` dan unique index `(user_id, type, LOWER(name))`
  - `receipts` (`id`, `user_id`, `filename`, `mime_type`, `size_bytes`, `image_data`, `merchant_name`, `ocr_nominal`, `ocr_timestamp`, `ocr_items`, `ocr_notes`, `created_at`) — index pada `user_id`
  - `transactions` (`id`, `user_id`, `type`, `amount`, `category`, `transaction_date`, `week`, `notes`, `source_image_url`, `ocr_confidence_score`, `receipt_id`, `created_at`) — index pada `user_id`, `transaction_date`, `(user_id, transaction_date DESC)`, dan `receipt_id` parsial untuk transaksi hasil pisah struk per nota
  - `budgets` (`id`, `user_id`, `category`, `month`, `amount`, `created_at`, `updated_at`) — index pada `user_id` dan unique index `(user_id, month, LOWER(category))`

## Aturan Bisnis Arus Kas (5 Tipe Transaksi)
- `INCOME`: Menambah **Saldo Kas** dan dihitung dalam **Total Income**.
- `EXPENSE`: Memotong **Saldo Kas** dan dihitung dalam **Total Expenses**.
- `INVESTMENT`: Memotong **Saldo Kas**, namun **dipisah** dari **Total Expenses**.
- `DEBT_IN` (Hutang): Menambah **Saldo Kas**, namun **dipisah** dari **Total Income**.
- `DEBT_OUT` (Piutang): Memotong **Saldo Kas**, namun **dipisah** dari **Total Expenses**.

## Aturan Manajemen Kategori (`is_default`)
- Baik kategori bawaan hasil seeding awal maupun kategori custom buatan user disimpan sebagai baris milik user (`user_id = uid`) di tabel `categories`.
- `is_default == true` (**On**): Kategori dalam mode aktif/dapat di-CRUD (boleh diubah nama, warna, tipe melalui `PUT /api/v1/categories/{id}` maupun dihapus melalui `DELETE /api/v1/categories/{id}`). Perubahan nama/tipe disinkronkan secara atomik ke `transactions` menggunakan transaksi SQL (`pgx.Tx`).
- `is_default == false` (**Off**): Kategori terkunci (*locked*); tombol edit & hapus dinonaktifkan di frontend dan ditolak (`403 Forbidden`) oleh backend.
- Status `is_default` diubah secara eksplisit melalui endpoint `PATCH /api/v1/categories/{id}/toggle-default`.
- Aksi massal kategori di UI memakai endpoint per item yang sudah ada secara sekuensial (bukan endpoint bulk khusus): tambah massal mempertahankan baris yang gagal untuk diperbaiki, sedangkan hapus terpilih hanya dapat memilih kategori yang `is_default=true` dan melaporkan kegagalan per kategori di dalam dialog konfirmasi.

## Dashboard Analitik, Budgets & Import/Export CSV (Fase 4)
- Agregasi analitik tahunan/bulanan (`GET /api/v1/dashboard/analytics`) dihitung langsung oleh PostgreSQL via `dashboard.PostgresAnalyticsStore` menggunakan query `SUM(amount)`, `GROUP BY`, dan `DATE_TRUNC('month', transaction_date)`.
- Endpoint `GET /api/v1/budgets`, `PUT /api/v1/budgets`, dan `DELETE /api/v1/budgets/{id}` mengelola anggaran bulanan per kategori beserta realisasi pengeluaran menggunakan `SUM` & `GROUP BY`.
- Definisi akuntansi konsisten pada Pivot Table, Rounded Line Graph, dan Smart Insights (`Saldo Last Month`, `Net Income`, `Total Income`, `Surplus / Defisit`, `Percentage Expense/Income`, `Arus Kas Bersih`, dan `Saldo`). Baris utama `INCOME` pada pivot = Net Income murni tahun terpilih (carry-over saldo hanya via baris `Saldo Last Month` dan subtotal `Total Income`); subtotal `DEBT_IN`/`DEBT_OUT`/`INVESTMENT` = posisi kumulatif sejak transaksi pertama termasuk tahun sebelumnya, baris kategori tetap per tahun terpilih. Berlaku sama di `dashboard.PostgresAnalyticsStore` dan fallback `ComputeAnalyticsWithBalance`.
- Export (`GET /api/v1/transactions/export`) dan Import (`POST /api/v1/transactions/import`) menggunakan urutan kolom CSV persis: `Timestamp,Month,Week,Category Cashflow,Nominal,Notes` (dengan label `Week` menggunakan format `Minggu ke-1`..`Minggu ke-5`).
- Saat import CSV, kategori yang belum dimiliki user otomatis dibuat di PostgreSQL dengan `type: "EXPENSE"` dan `is_default: true`.

## OCR Scan Struk Belanja, Pisah Per Item & Review UI
- Endpoint `POST /api/v1/ocr/receipt` memvalidasi file upload `multipart/form-data` (field `receipt`, maks `2 MB`, `JPG/JPEG`, `PNG`, `WebP` via ekstensi/MIME dan *magic bytes*), meneruskan ke Gemini Flash Vision API, lalu menyimpan gambar (`BYTEA`) + detail terstruktur (`ocr_items` `JSONB`) ke tabel `receipts`. Prompt meminta harga `raw_items` sebagai subtotal satu baris untuk seluruh kuantitas setelah diskon khusus barang, bukan harga satuan dan bukan hasil alokasi diskon/pajak tingkat struk.
- Hasil scan ditinjau di `ReceiptSplitModal.tsx` (**Pisah struk per item**), bukan langsung menjadi satu transaksi. Pengguna dapat mengoreksi nama, nominal akhir, dan kategori `EXPENSE` per item, menerapkan satu kategori ke beberapa item terpilih, menambah/menghapus baris, serta melihat total struk, total item, dan selisih. Penyimpanan ditolak bila total item tidak sama dengan total struk.
- Endpoint `POST /api/v1/transactions/receipt-split` menerima `receipt_id`, `date`, `total`, dan `items[]` (`name`, `amount` Rupiah bulat, `category`). Handler memvalidasi kepemilikan nota dan kategori Expense milik user, menormalisasi tiap item sebagai transaksi `EXPENSE` dengan catatan = nama item dan `source_image_url=/api/v1/receipts/{id}`, lalu store mengunci baris nota dan kategori terkait dalam satu transaksi PostgreSQL: semua item berhasil atau tidak ada yang tersimpan. Nota yang sudah memiliki transaksi ditolak dengan konflik agar pengiriman ulang tidak menggandakan data.
- Respons daftar transaksi menyertakan konteks nota turunan `receipt_merchant_name` dan `receipt_timestamp` dari tabel `receipts` melalui `receipt_id` atau ekstraksi ID dari `source_image_url`. Filter `GET /api/v1/transactions?receipt_id={id}` dipakai Preview Nota untuk memuat seluruh item satu nota walaupun daftar sedang terfilter.
- Daftar transaksi mengelompokkan baris berdasarkan `receipt_id`/`source_image_url` yang sama (`transactionGroups.ts`): satu grup = satu pilihan massal dan satu pintu preview; rincian item terbuka secara default. Bulk download tetap menerima ID transaksi, tetapi backend mendedupe berdasarkan ID nota sehingga ZIP berisi satu file per nota berbeda.
- Preview & Bulk Download Nota dilayani di balik `middleware.RequireAuth` melalui `GET /api/v1/receipts/{id}` dan `POST /api/v1/receipts/bulk-download` (`.zip`).
- Di Frontend:
  - `ReceiptSplitModal.tsx`: review dan koreksi item OCR sebelum penyimpanan atomik per item.
  - `TransactionForm.tsx`: form transaksi manual/edit biasa; dukungan draf OCR lama bukan alur utama setelah scan karena hasil scan kini masuk ke pisah per item.
  - `ReceiptPreviewModal.tsx`: judul “Pratinjau nota — {merchant}”, subjudul hanya timestamp nota, bagian Catatan berisi seluruh transaksi nota dalam format `{item} — {kategori} — {harga}`, serta toolbar **Perbesar**, **Perkecil**, **Atur ulang**, **Putar 90°**, **Buka di tab baru**, dan **Unduh nota**.
  - `AppDialog.tsx` dan `LoadError.tsx`: pola bersama dialog modal dan kartu galat muat dengan tindakan coba lagi; dialog yang sedang memproses tidak dapat ditutup paksa.

## Konfigurasi Produksi & Deployment
- **Database PostgreSQL (Neon)**: Dikonfigurasi via `DATABASE_URL` dan otomatis menjalankan `database.Migrate` (`CREATE TABLE IF NOT EXISTS ...`) saat boot.
- **Kredensial Firebase Auth**: `firebase.NewClient` memprioritaskan `FIREBASE_CREDENTIALS_JSON` (JSON mentah atau Base64), dengan fallback `GOOGLE_APPLICATION_CREDENTIALS` untuk lokal (hanya untuk verifikasi ID Token).
- **Port & Healthcheck**: `GET /health` (`{"status":"ok"}`) untuk probe Render (atau Cloud Run/Railway sebagai alternatif Docker) dan `GET /api/v1/health` untuk status konektivitas PostgreSQL & Firebase Auth.
- **Multi-Origin CORS**: Middleware `httpx.CORS` mem-parsing `CORS_ALLOWED_ORIGIN` yang dipisahkan koma beserta `Vary: Origin`.
- **Containerisasi**: `backend/Dockerfile` menggunakan multi-stage build (`golang:1.23-alpine` + `GOTOOLCHAIN=auto` -> `alpine:latest`).

## Konvensi Rekayasa Perangkat Lunak
1. **Keterbacaan**: Utamakan kode yang jelas dan memiliki kepemilikan layer yang tegas.
2. **Keamanan Boundary**: Validasi semua input pengguna (termasuk tipe transaksi, kepemilikan & status `is_default` kategori, CSV schema, anggaran, dan parameter SPK) di API boundary (server-side) serta gunakan parameterized query `$1, $2, ...` pada seluruh SQL PostgreSQL.
3. **Konsistensi Gaya**: Ikuti pola penamaan file dan struktur folder yang sudah ada di codebase (`frontend/` dan `backend/`), serta patuhi standar Go stdlib di `.agents/skills/backend-go/SKILL.md`.
4. **Sinkronisasi Dokumen**: Perubahan tampilan dicatat di `DESIGN.md`; perubahan perilaku fitur di `docs/prd.md`; perubahan endpoint, data, dan pola implementasi di dokumen ini dan `docs/feature-map.md`; perubahan env/deploy/checklist di `docs/deployment.md`.

## Profil dan tema

- `PATCH /api/v1/users/profile` (auth) menerima `display_name`, `bio`, `avatar` (ketiganya wajib; string kosong menghapus). `avatar` berupa data URL JPEG/PNG/WebP, maks. 200.000 karakter, disimpan di `users.avatar`.
- Kolom profil ditambahkan lewat `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` saat startup.
- Tema disimpan di `localStorage` (`arus-tenang:theme`) dan diterapkan oleh skrip inline di `<head>` sebelum paint pertama.
