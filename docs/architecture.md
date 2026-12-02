# Panduan Arsitektur & Aturan Teknis: Aplikasi cashflow untuk pribadi

## Pilihan Teknologi (Tech Stack)
- **Fullstack / Frontend**: Next.js (App Router) + Tailwind CSS
- **Backend API**: Go (`net/http` standard library, Go 1.22+ method routing)
- **Database & Auth**: Firebase (Authentication, Firestore, Storage)
- **Pola Arsitektur**: Decoupled Frontend (Next.js) + REST API Backend (Go) + Firebase

## Keputusan Spesifikasi & Pertanyaan Terjawab
- **q1**: OCR struk (diawali interface + Mock Service di Go, lalu 1 provider AI multimodal)
- **q2**: Diputuskan otomatis oleh rekomendasi AI + SPK Barang Tersier berbasis aturan & skor berbobot
- **q3**: Multi-platform (responsif desktop & mobile)

## Aturan Bisnis Arus Kas (5 Tipe Transaksi)
- `INCOME`: Menambah **Saldo Kas** dan dihitung dalam **Total Income**.
- `EXPENSE`: Memotong **Saldo Kas** dan dihitung dalam **Total Expenses**.
- `INVESTMENT`: Memotong **Saldo Kas**, namun **dipisah** dari **Total Expenses**.
- `DEBT_IN` (Hutang): Menambah **Saldo Kas**, namun **dipisah** dari **Total Income**.
- `DEBT_OUT` (Piutang): Memotong **Saldo Kas**, namun **dipisah** dari **Total Expenses**.

## Konvensi Rekayasa Perangkat Lunak
1. **Keterbacaan**: Utamakan kode yang jelas dan memiliki kepemilikan layer yang tegas.
2. **Keamanan Boundary**: Validasi semua input pengguna (termasuk tipe transaksi, kategori milik user, dan parameter SPK) di API boundary (server-side) dan Firestore Security Rules.
3. **Konsistensi Gaya**: Ikuti pola penamaan file dan struktur folder yang sudah ada di codebase (`frontend/` dan `backend/`), serta patuhi standar Go stdlib di `.agents/skills/backend-go/SKILL.md`.
