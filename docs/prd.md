# PRD — Cashflow Pribadi (OCR, SPK & AI)

## 1. Ringkasan
Aplikasi pencatatan keuangan pribadi yang mendukung klasifikasi arus kas terstruktur (5 tipe transaksi), manajemen kategori kustom, sistem pendukung keputusan (SPK) pembelian barang tersier, serta otomatisasi input transaksi melalui OCR struk belanja dan AI. MVP memastikan alur manual, klasifikasi keuangan akurat, dan SPK berjalan utuh sebelum integrasi OCR/AI multimodal.

## 2. Target Pengguna
Individu urban dengan frekuensi belanja tinggi yang membutuhkan visibilitas cashflow real-time, pemisahan jelas antara pengeluaran, investasi, dan hutang/piutang, serta bantuan pengambilan keputusan sebelum membeli barang tersier.

## 3. Fitur Utama
*   **Auth Module**: Login/Register via Email/Google menggunakan Firebase Authentication.
*   **Category Manager (5 Tipe & Custom Kategori)**:
    *   Mendukung 5 tipe klasifikasi transaksi:
        1. `INCOME` (menambah Saldo Kas & masuk Total Income): default `Salary`, `Sell Data & Token Listrik`.
        2. `EXPENSE` (memotong Saldo Kas & masuk Total Expenses): default `Jatah Ortu`, `Bensin`, `Kuota`, `Isi Saldo`, `Education`, `Infaq`, `Makan/minum`, `Nongkrong`, `Medis`, `Nonton`, `Wardrobe`, `Laundry`, `Motor`, `Perawatan`, `Healing`, `Beli Akun`, `Snack`, `Daily Stuff`, `Parkir`, `Device`, `Other`.
        3. `INVESTMENT` (memotong Saldo Kas, **dipisah** dari Total Expenses): default `Cicil Emas`.
        4. `DEBT_IN` (Hutang — menambah Saldo Kas, **dipisah** dari Total Income): default `Hutang`.
        5. `DEBT_OUT` (Piutang — memotong Saldo Kas, **dipisah** dari Total Expenses): default `Piutang`.
    *   User dapat membuat, mengubah, dan menghapus custom kategori sendiri sesuai salah satu dari 5 tipe di atas.
*   **Transaction Manager**: CRUD transaksi dengan validasi tipe transaksi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`), kategori, format tanggal, dan nominal positif, tersinkronisasi dengan Firestore.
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
*   **Dashboard Visual**: Ringkasan Saldo Kas, Total Income, Total Expenses, Total Investment, Hutang/Piutang, serta grafik pengeluaran per kategori dan tren bulanan menggunakan Chart.js/Recharts.
*   **OCR & AI Classifier (Fase Lanjutan)**: Upload gambar struk dan ekstraksi otomatis ke objek transaksi terstruktur (diawali arsitektur interface + Mock di Go, lalu integrasi layanan AI multimodal tunggal di fase akhir).

## 4. Relasi Fitur
Auth Module —mengautentikasi→ User Entity  
User Entity —memiliki→ Custom Category Entity & Transaction Entity  
Category Manager —mengklasifikasikan (5 tipe)→ Transaction Entity  
Transaction Manager —menyimpan/membaca→ Firestore Database  
SPK Barang Tersier —menganalisis→ Transaction Entity → Rekomendasi `BELI` / `HOLD DULU`  
Dashboard Visual —mengagregasi→ Transaction Entity  
OCR/AI Service —menormalisasi gambar struk→ Transaction Entity  

## 5. Data Model (konsep tabel/entitas)
**Users** (`uid`, `email`, `created_at`)  
**Categories** (`id`, `user_id` [kosong untuk default sistem, `uid` untuk custom], `name`, `type` [`INCOME`|`EXPENSE`|`INVESTMENT`|`DEBT_IN`|`DEBT_OUT`], `color_code`, `is_default`, `created_at`)  
**Transactions** (`id`, `user_id` [FK], `type`, `amount`, `category`, `date`, `notes`, `source_image_url`, `ocr_confidence_score`, `created_at`)  

## 6. Infrastruktur & Integrasi
*   **Frontend**: Next.js (App Router) + Tailwind CSS.
*   **Backend API**: Go (`net/http` stdlib, Go 1.22+ method routing).
*   **Database & Auth**: Firebase Authentication, Firebase Firestore (NoSQL), & Firebase Storage (untuk gambar struk).
*   **Integrasi AI Lanjutan**: Satu layanan AI multimodal (Gemini API atau OpenAI Vision) untuk parsing struk.
*   **Deployment**: Vercel (Frontend) & Go backend service.

## 7. List Tugas
1.  Setup proyek Next.js, konfigurasi Tailwind, kerangka backend Go, dan inisialisasi Firebase SDK.
2.  Implementasi halaman Auth (Login/Register) dengan proteksi route dan kategori awal.
3.  Implementasi CRUD Transactions di Go + Firestore dengan validasi schema boundary.
4.  Upgrade sistem ke 5 Tipe Klasifikasi Transaksi (`INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, `DEBT_OUT`) dan CRUD Custom Kategori per user.
5.  Implementasi SPK Barang Tersier (`POST /api/v1/decision/evaluate`) di Go dan halaman kalkulator SPK di Frontend.
6.  Kembangkan Dashboard UI dengan ringkasan 5 tipe arus kas dan visualisasi grafik dari Firestore.
7.  Bangun arsitektur Scan Struk berbasis interface di Go (Mock Service) + UI upload & review.
8.  Integrasi layanan AI multimodal sungguhan dan uji coba end-to-end flow.
