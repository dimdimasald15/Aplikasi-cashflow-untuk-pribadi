# PRD — Cashflow Pribadi (OCR, SPK & AI)

## 1. Ringkasan
Aplikasi pencatatan keuangan pribadi yang mendukung klasifikasi arus kas terstruktur (5 tipe transaksi), manajemen kategori berbasis kepemilikan user dengan kontrol kunci `is_default`, anggaran bulanan (`budgets`), sistem pendukung keputusan (SPK) pembelian barang tersier, dashboard analitik visual interaktif (Fase 4), import/export CSV, serta otomatisasi input transaksi melalui OCR struk belanja dan AI dengan penyimpanan utama **PostgreSQL (Neon)** dan autentikasi **Firebase Authentication**.

## 2. Target Pengguna
Individu urban dengan frekuensi belanja tinggi yang membutuhkan visibilitas cashflow real-time, pemisahan jelas antara pengeluaran, investasi, dan hutang/piutang, analitik tren bulanan, serta bantuan pengambilan keputusan sebelum membeli barang tersier.

## 3. Fitur Utama
*   **Auth Module**: Login/Register via Email/Google menggunakan Firebase Authentication (verifikasi Firebase ID Token di backend Go).
*   **Category Manager (5 Tipe, Bawaan & Custom per User)**:
    *   Mendukung 5 tipe klasifikasi transaksi:
        1. `INCOME` (menambah Saldo Kas & masuk Total Income): bawaan awal `Salary`.
        2. `EXPENSE` (memotong Saldo Kas & masuk Total Expenses): bawaan awal `Jatah Ortu`, `Bensin`, `Pulsa & Kuota`.
        3. `INVESTMENT` (memotong Saldo Kas, **dipisah** dari Total Expenses): bawaan awal `Cicil Emas`.
        4. `DEBT_IN` (Hutang — menambah Saldo Kas, **dipisah** dari Total Income): bawaan awal `Hutang`.
        5. `DEBT_OUT` (Piutang — memotong Saldo Kas, **dipisah** dari Total Expenses): bawaan awal `Piutang`.
    *   Baik kategori bawaan sistem (di-seed ke user saat inisialisasi) maupun kategori custom buatan user disimpan sebagai baris milik user di tabel `categories` PostgreSQL (`user_id = uid`) dengan flag boolean `is_default`.
    *   **Aturan Akses CRUD `is_default`**:
        *   `is_default == true` (**On / Aktif**): kategori dapat di-CRUD (diedit nama/warna/tipenya maupun dihapus; perubahan nama/tipe otomatis tersinkron ke tabel `transactions` dalam satu transaksi SQL).
        *   `is_default == false` (**Off / Terkunci**): kategori dalam mode terkunci (*locked*) sehingga tombol edit dan hapus dinonaktifkan di frontend serta ditolak (`403 Forbidden`) oleh validasi backend.
        *   Setiap item kategori di UI memiliki tombol **Toggle On/Off `is_default`** yang memanggil `PATCH /api/v1/categories/:id/toggle-default`.
        *   UI mendukung tambah kategori massal dan hapus kategori terpilih melalui endpoint kategori per item yang sudah ada. Tambah massal bersifat parsial: baris yang berhasil langsung tersimpan, baris gagal tertinggal di dialog untuk diperbaiki. Hapus massal meminta konfirmasi berisi nama kategori dan menampilkan kegagalan per kategori tanpa menyembunyikan yang sudah terhapus.
*   **Transaction Manager**: CRUD transaksi (termasuk hapus massal `POST /api/v1/transactions/bulk-delete` dalam satu transaksi SQL) dengan validasi tipe transaksi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`), kategori, format tanggal (`transaction_date`), nominal positif (`BIGINT` Rupiah), serta field `week` (`1–5`) yang otomatis dihitung saat create/import (`Math.ceil(dayOfMonth / 7)`) dan dapat diedit manual saat update, tersimpan di PostgreSQL.
    *   Transaksi yang menunjuk nota yang sama ditampilkan sebagai satu grup per nota: satu checkbox, satu pintu preview nota, dan rincian item terbuka secara default. Pemilihan grup memilih seluruh transaksi di dalamnya.
    *   Unduhan nota selalu dihitung per nota berbeda, bukan per transaksi. Satu nota yang dipakai 8 transaksi menghasilkan satu berkas dalam ZIP.
    *   Daftar transaksi saat ini dimuat sebagai kumpulan terfilter lalu dipaginasi di frontend per grup nota; grup tidak dipotong oleh batas halaman.
*   **Budget Manager (`budgets`)**: Pencatatan batas anggaran bulanan per kategori (`GET /api/v1/budgets`, `PUT /api/v1/budgets`, `DELETE /api/v1/budgets/{id}`) dengan perhitungan realisasi pengeluaran otomatis melalui SQL `SUM` & `GROUP BY`.
*   **Import & Export CSV Transaksi**:
    *   Format header kolom CSV persis: `Timestamp,Month,Week,Category Cashflow,Nominal,Notes`.
    *   **Export CSV** (`GET /api/v1/transactions/export`): mengunduh transaksi user (dengan dukungan filter) dalam format CSV dengan kolom `Week` bertuliskan `Minggu ke-1` s.d. `Minggu ke-5` sesuai nilai `week` transaksi.
    *   **Import CSV** (`POST /api/v1/transactions/import`): mem-parsing file CSV (termasuk format nominal `Rp` dan delimiter Excel `;`), mencocokkan `Category Cashflow` dengan kategori milik user untuk menentukan tipe transaksi. Jika kategori belum ada, backend otomatis membuat kategori baru bertipe `EXPENSE` dengan `is_default: true`.
*   **SPK Pembelian Barang Tersier (`POST /api/v1/decision/evaluate`)**:
    *   Input: `item_name`, `item_price`, dan `urgency_level` (`1–5`).
    *   Menggunakan data transaksi bulan berjalan (dan saldo kas kumulatif dari seluruh transaksi user + `initial_balance`):
        *   **Saldo Kas** = `initial_balance + (Total INCOME + Total DEBT_IN) - (Total EXPENSE + Total INVESTMENT + Total DEBT_OUT)`
        *   **Free Cashflow (bulan berjalan)** = `Income Bulan Ini - Expense Bulan Ini - Investment Bulan Ini - Debt Out Bulan Ini`
    *   **Hard Rules (Langsung `HOLD DULU`)**:
        1. `Saldo Kas < item_price`
        2. `Free Cashflow <= 0`
        3. `Hutang aktif (DEBT_IN) > 30% pemasukan` dengan `urgency_level <= 3`
    *   **Weighted Score** (skala indikator `0–100`):
        `S = 0.35 * (Skor Rasio Harga vs Free Cashflow) + 0.25 * (Skor Rasio Tabungan/Investasi) + 0.20 * (Skor Urgensi) + 0.20 * (Skor Buffer Sisa Kas)`
    *   **Output**: Keputusan `BELI` (`S >= 70` dan lolos semua Hard Rules) atau `HOLD DULU` (`S < 70` atau terkena Hard Rule), rincian skor tiap indikator, dan alasan spesifik dalam bahasa Indonesia.
*   **Setup Saldo Awal (`initial_balance`)**: Profil user di tabel `users` menyimpan `initial_balance` (`BIGINT`, default `0`) yang dapat diatur melalui endpoint `PATCH /api/v1/users/initial-balance` dan form pengaturan di Dashboard.
*   **Dashboard Visualisasi Cashflow (Fase 4)** (`GET /api/v1/dashboard/analytics`):
    *   Agregasi menggunakan query SQL PostgreSQL teroptimasi (`SUM`, `GROUP BY`, `DATE_TRUNC`).
    *   **Cashflow Pivot Table**: Tabel pivot dengan kolom `Jan–Des` + `Total` berdasarkan filter tahun, dikelompokkan ke 5 Tipe Klasifikasi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`) dengan aturan akuntansi `Saldo Last Month`, `Net Income`, `Total Income`, `Surplus / Defisit`, `Percentage Expense/Income`, `Arus Kas Bersih (Net Cash)`, dan `Saldo`. Baris utama `INCOME` menampilkan Net Income murni tahun terpilih; carry-over saldo akhir tahun sebelumnya hanya tampil lewat baris `Saldo Last Month` dan subtotal `Total Income`, bukan sebagai income bulanan. Subtotal `DEBT_IN`/`DEBT_OUT`/`INVESTMENT` menampilkan posisi kumulatif sejak transaksi pertama (termasuk tahun sebelumnya) yang terbawa ke tahun terpilih, sedangkan baris per kategori tetap menampilkan transaksi tahun terpilih.
    *   **Rounded Line Graph (Recharts)**: Grafik garis melengkung (`type="monotone"`) per bulan sepanjang tahun terpilih yang menampilkan 4 metrik konsisten: `Total Income`, `Net Income`, `Total Expenses`, dan `Surplus/Defisit`.
    *   **Percentage Expenses per Month**: Donut Chart interaktif (Recharts) dengan filter pemilih bulan & tahun yang menampilkan persentase proporsi dan nominal setiap kategori pada kelompok `EXPENSE`.
    *   **Smart Insights (Kesimpulan Data Otomatis)**: Panel ringkasan deterministik yang otomatis menampilkan kategori pengeluaran terbesar bulan berjalan, persentase kenaikan/penurunan pengeluaran dibanding bulan sebelumnya, dan rasio tabungan/investasi `((Net Income - Total Expenses) / Net Income)` beserta ringkasan `Surplus/Defisit`.
*   **OCR Scan Struk Belanja (`POST /api/v1/ocr/receipt`)**:
    *   Menerima upload gambar struk (`multipart/form-data` field `receipt`, format `JPG/JPEG`, `PNG`, `WebP`, batas `2 MB`) dengan kompresi `<canvas>` di frontend dan validasi *magic-bytes* di backend Go.
    *   Memanggil **Gemini Flash Vision API** (`GEMINI_API_KEY`) dengan konteks kategori user dari PostgreSQL untuk mengekstrak `merchant_name`, `nominal`, `timestamp`, `suggested_category_id`, `suggested_type`, `notes`, dan `raw_items`.
    *   Gambar nota (`BYTEA`) beserta detail terstrukturnya (`merchant_name`, `ocr_nominal`, `ocr_timestamp`, `ocr_items` `JSONB`, `ocr_notes`) disimpan di tabel `receipts` PostgreSQL (mengembalikan `receipt_id` dan `receipt_url` `/api/v1/receipts/{id}`).
    *   Harga awal tiap `raw_items` adalah subtotal satu baris untuk seluruh kuantitas setelah diskon khusus barang bila tertera, bukan harga satuan dan bukan hasil membagi diskon/pajak tingkat struk.
    *   **Pisah Struk Per Item (`POST /api/v1/transactions/receipt-split`)**:
        *   Setelah scan berhasil, pengguna meninjau hasil pada layar **Pisah struk per item**. Nama item, nominal akhir, dan kategori tiap item dapat dikoreksi; item dapat ditambah/dihapus, dan kategori yang sama dapat diterapkan ke beberapa item terpilih sekaligus.
        *   Kategori pada alur pisah saat ini adalah kategori milik user bertipe `EXPENSE`. Nama item disimpan sebagai catatan transaksi.
        *   Layar menampilkan total sesuai struk, total item, dan selisih. Penyimpanan hanya dilakukan bila total item sama dengan total struk; diskon/pajak/item terlewat harus diselesaikan pengguna secara eksplisit pada nominal baris atau baris tambahan.
        *   Backend memvalidasi kepemilikan nota, kategori Expense, tanggal, nominal Rupiah bulat positif, dan kesamaan total, lalu menyimpan semua item secara atomik dalam satu transaksi SQL. Satu nota hanya boleh dipisah satu kali; percobaan kedua yang terdeteksi ditolak sebagai konflik.
        *   Semua transaksi hasil pisah menaut ke foto nota yang sama melalui `receipt_id`/`source_image_url`, sehingga realisasi anggaran mengikuti kategori masing-masing item.
    *   **Preview & Bulk Download Nota di Halaman `/transactions`**:
        *   Daftar transaksi mengelompokkan transaksi berdasarkan nota yang sama. Kepala grup menampilkan nama merchant bila tersedia, jumlah transaksi, total grup bertanda, satu checkbox, dan satu tombol preview nota.
        *   Modal preview (`ReceiptPreviewModal.tsx`) berjudul **“Pratinjau nota — {merchant}”** bila merchant terbaca, baris waktu hanya menampilkan tanggal dan jam nota, dan bagian **Catatan** mencantumkan seluruh item pada nota tersebut dalam format `{item} — {kategori} — {harga}`. Toolbar yang tersedia: Perbesar, Perkecil, Atur ulang, Putar 90°, Buka di tab baru, dan Unduh nota.
        *   Daftar item preview dapat dimuat berdasarkan `receipt_id` agar item yang tersembunyi oleh filter daftar tetap tampil. Bila daftar lengkap gagal dimuat, preview tetap menunjukkan item yang sudah tersedia dengan status yang jelas.
        *   Mendukung **Bulk Download Nota** (`POST /api/v1/receipts/bulk-download`) dalam format arsip `.zip`, dengan satu berkas per nota berbeda walaupun banyak transaksi menunjuk nota itu.

## 4. Relasi Fitur
Auth Module (Firebase Auth) —mengautentikasi→ User Entity  
User Entity —memiliki→ Category, Transaction, Budget, & Receipt Entities (PostgreSQL)  
Category Manager —mengklasifikasikan (5 tipe) & mengunci/membuka CRUD (`is_default`)→ Transaction Entity  
Transaction Manager —menyimpan/membaca & Import/Export CSV→ PostgreSQL (`transactions`)  
Budget Manager —mengatur batas & menghitung realisasi→ PostgreSQL (`budgets` + `transactions`)  
SPK Barang Tersier —menganalisis→ Transaction & User Entities → Rekomendasi `BELI` / `HOLD DULU`  
Dashboard Visual —mengagregasi (SQL `SUM`/`GROUP BY`/`DATE_TRUNC`)→ Transaction, Category, & User Entities  
OCR/AI Service —menormalisasi gambar struk & simpan arsip `JSONB`/`BYTEA`→ `receipts` & Draft Transaction <br>
Receipt Split —memvalidasi total & menyimpan atomik→ banyak `transactions` Expense yang menaut ke satu `receipts` <br>

## 5. Data Model (Skema Relasional PostgreSQL)
*   **`users`** (`uid` PK, `email`, `initial_balance` `BIGINT`, `categories_seeded` `BOOLEAN`, `created_at`)
*   **`categories`** (`id` PK, `user_id` [index], `name`, `type`, `color_code`, `is_default`, `created_at`)
*   **`receipts`** (`id` PK, `user_id` [index], `filename`, `mime_type`, `size_bytes`, `image_data` `BYTEA`, `merchant_name`, `ocr_nominal` `BIGINT`, `ocr_timestamp`, `ocr_items` `JSONB`, `ocr_notes`, `created_at`)
*   **`transactions`** (`id` PK, `user_id` [index], `type`, `amount` `BIGINT`, `category`, `transaction_date` `DATE` [index], `week` `1..5`, `notes`, `source_image_url`, `ocr_confidence_score`, `receipt_id` FK→`receipts.id` [index parsial], `created_at`); hasil pisah struk menaut banyak transaksi ke satu `receipt_id`, dan respons daftar menyertakan `receipt_merchant_name`/`receipt_timestamp` turunan dari `receipts`.
*   **`budgets`** (`id` PK, `user_id` [index], `category`, `month` `YYYY-MM`, `amount` `BIGINT`, `created_at`, `updated_at`)

## 6. Infrastruktur & Integrasi
*   **Frontend**: Next.js (App Router) + Tailwind CSS + Recharts.
*   **Backend API**: Go (`net/http` stdlib, Go 1.22+ method routing).
*   **Database Utama**: PostgreSQL (Neon) melalui `github.com/jackc/pgx/v5/pgxpool` & `DATABASE_URL` dengan auto-migration `schema.sql` saat startup.
*   **Autentikasi**: Firebase Authentication (verifikasi Firebase ID Token melalui Firebase Admin SDK).
*   **Integrasi AI Multimodal**: Gemini Flash Vision API (`GEMINI_API_KEY`) untuk ekstraksi OCR struk terstruktur & klasifikasi kategori.
*   **Deployment & Runtime Produksi**: Vercel (Frontend) & Render dengan container Docker `backend/Dockerfile` (Backend Go). Detail platform, env, dan checklist mengikuti `docs/deployment.md` dan `CONTEXT.md`.

## 7. List Tugas
1.  Setup proyek Next.js, konfigurasi Tailwind, kerangka backend Go, dan inisialisasi Firebase Auth SDK.
2.  Implementasi halaman Auth (Login/Register) dengan proteksi route dan kategori awal.
3.  Implementasi CRUD Transactions di Go dengan validasi schema boundary.
4.  Upgrade sistem ke 5 Tipe Klasifikasi Transaksi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`) dan CRUD Custom Kategori per user.
5.  Implementasi SPK Barang Tersier (`POST /api/v1/decision/evaluate`) di Go dan halaman kalkulator SPK di Frontend.
6.  Pembaruan Manajemen Kategori (`is_default` per-user ownership, toggle On/Off, proteksi CRUD 403 saat locked) serta Fase 4 Dashboard Visualisasi Cashflow dan Import/Export CSV.
7.  Implementasi Fitur OCR Scan Struk Belanja (`POST /api/v1/ocr/receipt` dengan Gemini Flash Vision API + arsip nota & bulk download ZIP).
8.  Persiapan Deployment & Produksi (`FIREBASE_CREDENTIALS_JSON`, multi-origin CORS, `/health`, `backend/Dockerfile`, `docs/deployment.md`).
9.  Migrasi Database Utama dari Cloud Firestore ke PostgreSQL (Neon) dengan `pgx/v5/pgxpool`, skema relasional (`users`, `categories`, `transactions`, `budgets`, `receipts`), query analitik SQL teroptimasi, auto-fill item OCR ke kolom Catatan, serta toolbar Zoom/Rotate/Open pada Preview Nota.
10. Pisah struk OCR per item dengan kategori per item dan penyimpanan atomik, pengelompokan transaksi per nota di daftar, preview nota berisi merchant/timestamp/seluruh item, serta dedupe unduhan per nota berbeda.

## Profil pengguna dan tema

- Di `/settings`, pengguna mengubah nama tampilan (maks. 50 karakter), bio atau target keuangan (maks. 160), dan foto profil (JPG/PNG/WebP, sumber maks. 5 MB, dipotong persegi 256px).
- Nama dan foto yang diisi pengguna didahulukan atas data akun Google.
- Tema tampilan dipilih per perangkat dan tidak disinkronkan ke akun.
