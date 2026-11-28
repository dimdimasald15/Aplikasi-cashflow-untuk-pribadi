# PRD — Cashflow Pribadi (OCR & AI)

## 1. Ringkasan
Aplikasi pencatatan keuangan pribadi yang mengotomatisasi input transaksi melalui OCR struk belanja dan analisis pola pengeluaran berbasis AI. MVP fokus pada akurasi ekstraksi data dari gambar ke entitas transaksi terstruktur untuk mengurangi friksi manual entry.

## 2. Target Pengguna
Individu urban dengan frekuensi belanja tinggi yang membutuhkan visibilitas cashflow real-time tanpa beban administrasi manual.

## 3. Fitur Utama
*   **Auth Module**: Login via Email/Google menggunakan Firebase Authentication.
*   **OCR Engine**: Upload gambar struk, proses via API pihak ketiga (misal: Google Vision/AWS Textract), hasilkan JSON mentah.
*   **AI Classifier**: Model LLM (via API) memetakan JSON mentah ke kategori standar (Makanan, Transport, dll) dan nominal.
*   **Transaction Manager**: CRUD transaksi dengan validasi format tanggal/nominal, sinkronisasi dua arah dengan database.
*   **Dashboard Visual**: Grafik pie/bar chart pengeluaran per kategori dan tren bulanan menggunakan Chart.js/Recharts.

## 4. Relasi Fitur
Auth Module —mengautentikasi→ User Entity  
User Entity —memiliki→ Transaction Entity  
OCR Engine —menghasilkan→ Raw Data  
AI Classifier —menormalisasi→ Raw Data → Transaction Entity  
Transaction Manager —menyimpan/membaca→ Database  
Dashboard Visual —mengagregasi→ Transaction Entity  

## 5. Data Model (konsep tabel/entitas)
**Users** (`uid`, `email`, `created_at`)  
**Transactions** (`id`, `user_id` [FK], `amount`, `category`, `date`, `source_image_url`, `ocr_confidence_score`, `created_at`)  
**Categories** (`id`, `name`, `color_code`)  

## 6. Infrastruktur & Integrasi
*   **Frontend**: Next.js (App Router) + Tailwind CSS.
*   **Backend/DB**: Firebase Firestore (NoSQL) & Firebase Storage (untuk gambar struk).
*   **Integrasi**: 
    *   OCR Service: Google Cloud Vision API.
    *   AI Logic: OpenAI GPT-4o-mini atau Claude Haiku untuk parsing struktur data.
*   **Deployment**: Vercel Edge Network.

## 7. List Tugas
1.  Setup proyek Next.js, konfigurasi Tailwind, dan inisialisasi Firebase SDK.
2.  Implementasi halaman Auth (Login/Register) dengan proteksi route middleware.
3.  Bangun komponen upload gambar dan integrasi API Google Vision untuk ekstraksi teks.
4.  Buat service layer untuk memanggil LLM API guna memformat output OCR menjadi objek transaksi standar.
5.  Implementasi CRUD Transactions di Firestore dengan validasi schema.
6.  Kembangkan Dashboard UI dengan visualisasi data agregat dari Firestore.
7.  Uji coba end-to-end flow: Upload -> OCR -> AI Parse -> Save -> Display.