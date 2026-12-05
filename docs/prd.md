# PRD — Cashflow Pribadi (OCR, SPK & AI)

## 1. Ringkasan
Aplikasi pencatatan keuangan pribadi yang mendukung klasifikasi arus kas terstruktur (5 tipe transaksi), manajemen kategori berbasis kepemilikan user dengan kontrol kunci `is_default`, sistem pendukung keputusan (SPK) pembelian barang tersier, dashboard analitik visual interaktif (Fase 4), import/export CSV, serta otomatisasi input transaksi melalui OCR struk belanja dan AI.

## 2. Target Pengguna
Individu urban dengan frekuensi belanja tinggi yang membutuhkan visibilitas cashflow real-time, pemisahan jelas antara pengeluaran, investasi, dan hutang/piutang, analitik tren bulanan, serta bantuan pengambilan keputusan sebelum membeli barang tersier.

## 3. Fitur Utama
*   **Auth Module**: Login/Register via Email/Google menggunakan Firebase Authentication.
*   **Category Manager (5 Tipe, Bawaan & Custom per User)**:
    *   Mendukung 5 tipe klasifikasi transaksi:
        1. `INCOME` (menambah Saldo Kas & masuk Total Income): bawaan awal `Salary`.
        2. `EXPENSE` (memotong Saldo Kas & masuk Total Expenses): bawaan awal `Jatah Ortu`, `Bensin`, `Pulsa & Kuota`.
        3. `INVESTMENT` (memotong Saldo Kas, **dipisah** dari Total Expenses): bawaan awal `Cicil Emas`.
        4. `DEBT_IN` (Hutang — menambah Saldo Kas, **dipisah** dari Total Income): bawaan awal `Hutang`.
        5. `DEBT_OUT` (Piutang — memotong Saldo Kas, **dipisah** dari Total Expenses): bawaan awal `Piutang`.
    *   Baik kategori bawaan sistem (di-seed ke user saat inisialisasi) maupun kategori custom buatan user disimpan sebagai dokumen milik user di Firestore (`user_id == uid`) dengan flag boolean `is_default`.
    *   **Aturan Akses CRUD `is_default`**:
        *   `is_default == true` (**On / Aktif**): kategori dapat di-CRUD (diedit nama/warna/tipenya maupun dihapus).
        *   `is_default == false` (**Off / Terkunci**): kategori dalam mode terkunci (*locked*) sehingga tombol edit dan hapus dinonaktifkan di frontend serta ditolak (`403 Forbidden`) oleh validasi backend.
        *   Setiap item kategori di UI memiliki tombol **Toggle On/Off `is_default`** yang memanggil `PATCH /api/v1/categories/:id/toggle-default`.
*   **Transaction Manager**: CRUD transaksi (termasuk hapus massal `POST /api/v1/transactions/bulk-delete` dengan Firestore Batch Delete) dengan validasi tipe transaksi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`), kategori, format tanggal, nominal positif, serta field `week` (`1–5`) yang otomatis dihitung saat create/import (`Math.ceil(dayOfMonth / 7)`) dan dapat diedit manual saat update, tersinkronisasi dengan Firestore.
*   **Import & Export CSV Transaksi**:
    *   Format header kolom CSV persis: `Timestamp,Month,Week,Category Cashflow,Nominal,Notes`.
    *   **Export CSV** (`GET /api/v1/transactions/export`): mengunduh transaksi user (dengan dukungan filter) dalam format CSV dengan kolom `Week` bertuliskan `Minggu ke-1` s.d. `Minggu ke-5` sesuai nilai `week` transaksi.
    *   **Import CSV** (`POST /api/v1/transactions/import`): mem-parsing file CSV, mencocokkan `Category Cashflow` dengan kategori milik user untuk menentukan tipe transaksi. Jika kategori belum ada, backend otomatis membuat kategori baru bertipe `EXPENSE` dengan `is_default: true`.
*   **SPK Pembelian Barang Tersier (`POST /api/v1/decision/evaluate`)**:
    *   Input: `item_name`, `item_price`, dan `urgency_level` (`1–5`).
    *   Menggunakan data transaksi bulan berjalan (dan saldo kas kumulatif dari seluruh transaksi user):
        *   **Saldo Kas** = `(Total INCOME + Total DEBT_IN) - (Total EXPENSE + Total INVESTMENT + Total DEBT_OUT)`
        *   **Free Cashflow (bulan berjalan)** = `Income Bulan Ini - Expense Bulan Ini - Investment Bulan Ini - Debt Out Bulan Ini`
    *   **Hard Rules (Langsung `HOLD DULU`)**:
        1. `Saldo Kas < item_price`
        2. `Free Cashflow <= 0`
        3. `Hutang aktif (DEBT_IN) > 30% pemasukan` dengan `urgency_level <= 3`
    *   **Weighted Score** (skala indikator `0–100`):
        `S = 0.35 * (Skor Rasio Harga vs Free Cashflow) + 0.25 * (Skor Rasio Tabungan/Investasi) + 0.20 * (Skor Urgensi) + 0.20 * (Skor Buffer Sisa Kas)`
    *   **Output**: Keputusan `BELI` (`S >= 70` dan lolos semua Hard Rules) atau `HOLD DULU` (`S < 70` atau terkena Hard Rule), rincian skor tiap indikator, dan alasan spesifik dalam bahasa Indonesia.
*   **Setup Saldo Awal (`initial_balance`)**: Profil user menyimpan `initial_balance` (default `0`) yang dapat diatur melalui endpoint `PATCH /api/v1/users/initial-balance` dan form pengaturan di Dashboard.
*   **Dashboard Visualisasi Cashflow (Fase 4)** (`GET /api/v1/dashboard/analytics`):
    *   **Cashflow Pivot Table**: Tabel pivot dengan kolom `Jan–Des` + `Total` berdasarkan filter tahun, dikelompokkan ke 5 Tipe Klasifikasi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`) dengan aturan akuntansi:
        *   Kelompok `INCOME`: baris otomatis `Saldo Last Month` di posisi teratas (`initial_balance` pada bulan pertama pencatatan, dan `Saldo` bulan sebelumnya pada bulan berikutnya), diikuti rincian kategori `INCOME`, lalu dua baris sub-total di bagian bawah: `Net Income` (jumlah kategori `INCOME` bulan berjalan) dan `Total Income` (`Net Income + Saldo Last Month`).
        *   Kelompok `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`: masing-masing menampilkan baris sub-total di bagian bawah kelompok (`Total Expenses`, `Total Investment`, `Total Debt In`, `Total Debt Out`).
        *   Bagian `<tfoot>`: menampilkan 4 baris ringkasan bulanan:
            1. `Surplus / Defisit`: `Net Income - Total Expenses`
            2. `Percentage Expense/Income`: `(Total Expenses / Net Income) * 100%` (menangani pembagian nol dengan aman)
            3. `Arus Kas Bersih (Net Cash)`: `(Net Income + Total Debt In) - (Total Expenses + Total Investment + Total Debt Out)`
            4. `Saldo`: `Saldo Last Month + Arus Kas Bersih` (diteruskan otomatis menjadi `Saldo Last Month` bulan berikutnya).
    *   **Rounded Line Graph (Recharts)**: Grafik garis melengkung (`type="monotone"`) per bulan sepanjang tahun terpilih yang menampilkan 4 metrik konsisten: `Total Income` (`Net Income + Saldo Last Month`), `Net Income` (jumlah `INCOME` bulan berjalan), `Total Expenses`, dan `Surplus/Defisit` (`Net Income - Total Expenses`).
    *   **Percentage Expenses per Month**: Donut Chart interaktif (Recharts) dengan filter pemilih bulan & tahun yang menampilkan persentase proporsi dan nominal setiap kategori pada kelompok `EXPENSE`.
    *   **Smart Insights (Kesimpulan Data Otomatis)**: Panel ringkasan deterministik yang otomatis menampilkan kategori pengeluaran terbesar bulan berjalan, persentase kenaikan/penurunan pengeluaran dibanding bulan sebelumnya, dan rasio tabungan/investasi `((Net Income - Total Expenses) / Net Income)` beserta ringkasan `Surplus/Defisit` yang konsisten.
*   **OCR Scan Struk Belanja (`POST /api/v1/ocr/receipt`)**:
    *   Menerima upload gambar struk (`multipart/form-data` field `receipt`, hanya mengizinkan format `JPG/JPEG` (`image/jpeg`), `PNG` (`image/png`), dan `WebP` (`image/webp`) dengan validasi ekstensi/MIME di frontend + *magic-bytes* `http.DetectContentType` di backend Go, serta batas ukuran maksimal `2 MB`).
    *   Di frontend (`ReceiptScannerModal.tsx`), gambar beresolusi tinggi (termasuk foto kamera HP) otomatis dikompresi/di-resize via HTML5 `<canvas>` (dimensi terpanjang maksimal `1600px`, output JPEG kualitas `0.85`) sebelum dikirim ke API agar mulus di bawah `2 MB`.
    *   Mengambil daftar kategori milik user dari Firestore sebagai konteks pencocokan.
    *   Memanggil **Gemini Flash Vision API** (`GEMINI_API_KEY`) dengan response JSON terstruktur untuk mengekstrak:
        *   `nominal`: angka float total akhir pembayaran pada struk.
        *   `timestamp`: format ISO 8601 dari tanggal di struk (atau waktu saat ini jika tidak tertera).
        *   `suggested_category_id` & `suggested_type`: dicocokkan dengan kategori milik user yang paling relevan.
        *   `notes`: format `[Nama Toko/Merchant] - [Ringkasan Item Utama]`.
        *   `raw_items`: array item & harga yang terbaca (`[{name, price}]`) untuk preview.
    *   Mengembalikan hasil ekstraksi sebagai JSON **tanpa langsung menyimpan transaksi ke `transactions`**; gambar struk yang sudah divalidasi & terkompresi disimpan sementara sebagai arsip nota user di koleksi `receipts` (mengembalikan `receipt_id` dan `receipt_url` `/api/v1/receipts/{id}`). Di halaman `/transactions`, tombol **Scan Struk (OCR)** membuka modal upload (drag-and-drop, file picker `accept="image/jpeg,image/png,image/webp"`, kamera `accept="image/jpeg,image/png,image/webp" capture="environment"`, preview gambar, auto-compress `<canvas>`, loading state), lalu mengisi otomatis Form Tambah Transaksi (Nominal, Tanggal, Tipe & Kategori, Catatan, Week otomatis, dan `source_image_url`) untuk ditinjau/diedit user sebelum disimpan.
    *   **Preview & Bulk Download Nota di Halaman `/transactions`**:
        *   Setiap transaksi yang memiliki nota tersimpan (`source_image_url`) menampilkan tombol **Lihat Nota** pada tabel daftar transaksi (desktop) & kartu mobile untuk membuka modal preview gambar struk (diambil secara aman menggunakan Firebase Auth Bearer token) beserta tombol unduh satuan.
        *   Menyediakan fitur **Bulk Download Nota** (`POST /api/v1/receipts/bulk-download`) untuk mengunduh sekaligus arsip `.zip` seluruh nota yang tersimpan dari baris transaksi yang dicentang maupun seluruh nota yang tampil sesuai filter aktif.

## 4. Relasi Fitur
Auth Module —mengautentikasi→ User Entity  
User Entity —memiliki→ Category Entity (`user_id`, `is_default`) & Transaction Entity  
Category Manager —mengklasifikasikan (5 tipe) & mengunci/membuka CRUD (`is_default`)→ Transaction Entity  
Transaction Manager —menyimpan/membaca & Import/Export CSV→ Firestore Database  
SPK Barang Tersier —menganalisis→ Transaction Entity → Rekomendasi `BELI` / `HOLD DULU`  
Dashboard Visual —mengagregasi (Pivot, Line, Donut, Insights)→ Transaction Entity  
OCR/AI Service —menormalisasi gambar struk→ Transaction Entity  

## 5. Data Model (konsep tabel/entitas)
**Users** (`uid`, `email`, `initial_balance`, `categories_seeded`, `created_at`)  
**Categories** (`id`, `user_id` [FK ke `uid` untuk bawaan maupun custom], `name`, `type` [`INCOME`|`EXPENSE`|`INVESTMENT`|`DEBT_IN`|`DEBT_OUT`], `color_code`, `is_default` [`true` = aktif/dapat di-CRUD, `false` = terkunci/locked], `created_at`)  
**Transactions** (`id`, `user_id` [FK], `type`, `amount`, `category`, `date`, `week` [`1..5`], `notes`, `source_image_url`, `ocr_confidence_score`, `created_at`)  

## 6. Infrastruktur & Integrasi
*   **Frontend**: Next.js (App Router) + Tailwind CSS + Recharts.
*   **Backend API**: Go (`net/http` stdlib, Go 1.22+ method routing).
*   **Database & Auth**: Firebase Authentication, Firebase Firestore (NoSQL), & Firebase Storage (untuk gambar struk).
*   **Integrasi AI Multimodal**: Gemini Flash Vision API (`GEMINI_API_KEY`) untuk ekstraksi OCR struk terstruktur & klasifikasi kategori.
*   **Deployment & Runtime Produksi**: Vercel (Frontend Next.js), container Docker multi-stage `backend/Dockerfile` untuk Google Cloud Run / Railway (Backend Go), mendukung `FIREBASE_CREDENTIALS_JSON` (raw JSON atau base64) maupun `GOOGLE_APPLICATION_CREDENTIALS`, multiple origins pada `CORS_ALLOWED_ORIGIN`, serta healthcheck publik `GET /health`.

## 7. List Tugas
1.  Setup proyek Next.js, konfigurasi Tailwind, kerangka backend Go, dan inisialisasi Firebase SDK.
2.  Implementasi halaman Auth (Login/Register) dengan proteksi route dan kategori awal.
3.  Implementasi CRUD Transactions di Go + Firestore dengan validasi schema boundary.
4.  Upgrade sistem ke 5 Tipe Klasifikasi Transaksi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`) dan CRUD Custom Kategori per user.
5.  Implementasi SPK Barang Tersier (`POST /api/v1/decision/evaluate`) di Go dan halaman kalkulator SPK di Frontend.
6.  Pembaruan Manajemen Kategori (`is_default` per-user ownership, toggle On/Off, proteksi CRUD 403 saat locked) serta Fase 4 Dashboard Visualisasi Cashflow (Pivot Table, Rounded Line Graph, Donut Chart Expense, Smart Insights) dan Import/Export CSV.
7.  Implementasi Fitur OCR Scan Struk Belanja (`POST /api/v1/ocr/receipt` dengan Gemini Flash Vision API + konteks kategori user di Go) serta modal upload & auto-fill Form Tambah Transaksi di `/transactions`.
8.  Uji coba end-to-end flow: Upload Struk -> Gemini Vision OCR -> Review & Edit Draft di Form Transaksi -> Simpan -> Verifikasi Pivot Table & Dashboard.
9.  Persiapan Deployment & Produksi (Fase 6): dukungan `FIREBASE_CREDENTIALS_JSON` (raw/base64) + fallback lokal, multi-origin `CORS_ALLOWED_ORIGIN`, endpoint `GET /health`, `backend/Dockerfile`, dan panduan deploy di `docs/deployment.md`.
