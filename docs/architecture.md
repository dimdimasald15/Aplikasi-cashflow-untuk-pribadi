# Panduan Arsitektur & Aturan Teknis: Aplikasi cashflow untuk pribadi

## Pilihan Teknologi (Tech Stack)
- **Fullstack / Frontend**: Next.js (App Router) + Tailwind CSS + Recharts
- **Backend API**: Go (`net/http` standard library, Go 1.22+ method routing)
- **Database & Auth**: Firebase (Authentication, Firestore, Storage)
- **Pola Arsitektur**: Decoupled Frontend (Next.js) + REST API Backend (Go) + Firebase

## Keputusan Spesifikasi & Pertanyaan Terjawab
- **q1**: OCR struk terstruktur menggunakan layanan multimodal tunggal (Gemini Flash Vision API default `gemini-3.5-flash-lite` via `GEMINI_API_KEY`, dipanggil di backend Go dengan `r.Context()` dan interface `ReceiptAnalyzer` untuk testability)
- **q2**: Diputuskan otomatis oleh rekomendasi AI + SPK Barang Tersier berbasis aturan & skor berbobot
- **q3**: Multi-platform (responsif desktop & mobile)

## Aturan Bisnis Arus Kas (5 Tipe Transaksi)
- `INCOME`: Menambah **Saldo Kas** dan dihitung dalam **Total Income**.
- `EXPENSE`: Memotong **Saldo Kas** dan dihitung dalam **Total Expenses**.
- `INVESTMENT`: Memotong **Saldo Kas**, namun **dipisah** dari **Total Expenses**.
- `DEBT_IN` (Hutang): Menambah **Saldo Kas**, namun **dipisah** dari **Total Income**.
- `DEBT_OUT` (Piutang): Memotong **Saldo Kas**, namun **dipisah** dari **Total Expenses**.

## Aturan Manajemen Kategori (`is_default`)
- Baik kategori bawaan hasil seeding awal maupun kategori custom buatan user disimpan sebagai dokumen milik user (`user_id == uid`) di koleksi `categories`.
- `is_default == true` (**On**): Kategori dalam mode aktif/dapat di-CRUD (boleh diubah nama, warna, tipe melalui `PUT /api/v1/categories/{id}` maupun dihapus melalui `DELETE /api/v1/categories/{id}`).
- `is_default == false` (**Off**): Kategori terkunci (*locked*); tombol edit & hapus dinonaktifkan di frontend dan ditolak (`403 Forbidden`) oleh backend serta Firestore Security Rules.
- Status `is_default` diubah secara eksplisit melalui endpoint `PATCH /api/v1/categories/{id}/toggle-default`.

## Dashboard Analitik & Import/Export CSV (Fase 4)
- Agregasi analitik tahunan/bulanan (Pivot Table, Rounded Line Graph 4 metrik, Donut Chart Expense, dan Smart Insights deterministik) dihitung secara konsisten di backend Go melalui `GET /api/v1/dashboard/analytics`.
- Definisi akuntansi konsisten pada Pivot Table, Rounded Line Graph, dan Smart Insights:
  - `Saldo Last Month`: mengambil `users.initial_balance` (default `0`) pada bulan pertama pencatatan, dan mengambil `Saldo` akhir bulan sebelumnya untuk bulan-bulan berikutnya (termasuk lintas tahun).
  - `Net Income`: jumlah seluruh kategori `INCOME` pada bulan berjalan.
  - `Total Income`: `Net Income + Saldo Last Month`.
  - `Total Expenses`, `Total Investment`, `Total Debt In`, `Total Debt Out`: jumlah masing-masing kelompok kategori pada bulan berjalan.
  - `Surplus / Defisit`: `Net Income - Total Expenses`.
  - `Percentage Expense/Income`: `(Total Expenses / Net Income) * 100%` (aman terhadap pembagian nol saat `Net Income == 0`).
  - `Arus Kas Bersih (Net Cash)`: `(Net Income + Total Debt In) - (Total Expenses + Total Investment + Total Debt Out)`.
  - `Saldo`: `Saldo Last Month + Arus Kas Bersih`.
- Export (`GET /api/v1/transactions/export`) dan Import (`POST /api/v1/transactions/import`) menggunakan urutan kolom CSV persis: `Timestamp,Month,Week,Category Cashflow,Nominal,Notes` (dengan label `Week` menggunakan format `Minggu ke-1`..`Minggu ke-5`).
- Nilai `week` (`1–5`) dihitung otomatis dari tanggal saat create/import (`Math.ceil(dayOfMonth / 7)`) dan dapat disesuaikan manual saat edit transaksi.
- Halaman Dashboard menggunakan lebar kontainer maksimal `max-w-[1376px]` dengan responsivitas penuh untuk mobile, tablet, dan desktop.
- Saat import CSV, kategori yang belum dimiliki user otomatis dibuat sebagai dokumen baru milik user dengan `type: "EXPENSE"` dan `is_default: true`.

## OCR Scan Struk Belanja (Fase 5)
- Endpoint `POST /api/v1/ocr/receipt` memvalidasi file upload `multipart/form-data` (field `receipt`, maksimal `2 MB`, hanya format gambar `image/jpeg`, `image/png`, dan `image/webp` berdasarkan ekstensi/header MIME serta *magic bytes* via `http.DetectContentType`) di API boundary sebelum meneruskan bytes gambar ke Gemini Flash Vision API (`gemini-3.5-flash-lite`).
- Backend Go mengambil daftar kategori milik user (`category.Store.ListForUser`) sebagai konteks agar AI memilih `suggested_category_id` dan `suggested_type` yang valid untuk user tersebut, tanpa langsung menulis transaksi ke Firestore; gambar struk disimpan pada koleksi `receipts` (owner-scoped `user_id`) untuk menghasilkan `receipt_id` & `receipt_url` (`/api/v1/receipts/{id}`).
- Preview & Bulk Download Nota dilayani di balik `middleware.RequireAuth` melalui `GET /api/v1/receipts/{id}` (verifikasi kepemilikan `user_id`) dan `POST /api/v1/receipts/bulk-download` (streaming arsip `.zip` menggunakan `archive/zip` stdlib).
- Di Frontend (`/transactions`, `ReceiptScannerModal.tsx`), file dibatasi `accept="image/jpeg,image/png,image/webp"` dan otomatis di-resize/kompresi menggunakan HTML5 `<canvas>` (dimensi terpanjang maksimal `1600px`, output `image/jpeg` kualitas `0.85`) sebelum dikirim ke API agar tetap di bawah `2 MB`; hasil JSON OCR mengisi form draft `TransactionForm` (termasuk `source_image_url`) agar user selalu melakukan review/edit sebelum memanggil `POST /api/v1/transactions`. Tabel transaksi menyediakan modal **Preview Nota** dan tombol **Bulk Download Nota (.zip)**.

## Konfigurasi Produksi & Deployment (Fase 6)
- **Kredensial Firebase Fleksibel**: `firebase.NewClient` memprioritaskan `FIREBASE_CREDENTIALS_JSON` (menerima JSON mentah diawali `{` maupun string base64 yang di-decode menjadi JSON valid via `option.WithCredentialsJSON`), lalu melakukan fallback ke `GOOGLE_APPLICATION_CREDENTIALS` (`option.WithCredentialsFile`) untuk environment lokal agar setup development tidak berubah.
- **Port & Healthcheck**: Server Go membaca `PORT` (default `8080`) dan menyediakan endpoint publik `GET /health` (`200 OK`, `{"status":"ok"}`) untuk liveness/readiness probe Cloud Run / Railway, di samping `GET /api/v1/health` untuk diagnosa koneksi Firestore.
- **Multi-Origin CORS**: Middleware `httpx.CORS` mem-parsing `CORS_ALLOWED_ORIGIN` yang dipisahkan koma (misal `http://localhost:3000,https://cashflow.vercel.app`), mencocokkan header `Origin` secara presisi, dan menyertakan `Vary: Origin`.
- **Containerisasi**: `backend/Dockerfile` menggunakan multi-stage build (`golang:1.23-alpine` dengan `GOTOOLCHAIN=auto` untuk kompatibilitas `go.mod` `1.26.0`, serta runtime `alpine:latest` dengan `ca-certificates` dan `tzdata`).
- Panduan deployment lengkap (Cloud Run / Railway, Vercel, Firebase Authorized Domains, dan daftar ENV) terdokumentasi di `docs/deployment.md`.

## Konvensi Rekayasa Perangkat Lunak
1. **Keterbacaan**: Utamakan kode yang jelas dan memiliki kepemilikan layer yang tegas.
2. **Keamanan Boundary**: Validasi semua input pengguna (termasuk tipe transaksi, kepemilikan & status `is_default` kategori, CSV schema, dan parameter SPK) di API boundary (server-side) dan Firestore Security Rules.
3. **Konsistensi Gaya**: Ikuti pola penamaan file dan struktur folder yang sudah ada di codebase (`frontend/` dan `backend/`), serta patuhi standar Go stdlib di `.agents/skills/backend-go/SKILL.md`.
