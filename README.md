# Aplikasi Cashflow Pribadi — Arus Tenang

Aplikasi pencatatan arus kas pribadi dengan klasifikasi 5 tipe transaksi, kategori per pengguna, anggaran bulanan, dashboard analitik, import/export CSV, SPK pembelian barang tersier, dan OCR struk belanja.

Fitur unggulan saat ini:

- Transaksi 5 tipe: `INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, dan `DEBT_OUT`.
- Kategori per user dengan kunci `is_default`, termasuk tambah/hapus massal di UI.
- Anggaran bulanan per kategori Expense dengan realisasi otomatis dan penanda terlampaui.
- Dashboard pivot tahunan, grafik tren, donut pengeluaran, insight deterministik, saldo awal, serta import/export CSV.
- SPK barang tersier (`BELI` / `HOLD DULU`) dari saldo kas, free cashflow, rasio investasi, hutang aktif, dan urgensi.
- OCR struk: scan foto → review **pisah per item** → tiap item menjadi transaksi Expense berkategori sendiri yang menaut ke satu foto nota. Daftar transaksi mengelompokkan item-item satu nota menjadi satu grup (satu checkbox, satu preview, satu berkas saat diunduh).

## Stack

- Frontend: Next.js (App Router), React, Tailwind CSS v4, Recharts — di `frontend/`.
- Backend: Go (`net/http`) — di `backend/`.
- Database: PostgreSQL (Neon) melalui `pgx/v5/pgxpool`.
- Auth: Firebase Authentication; backend memverifikasi ID Token Firebase.

## Menjalankan lokal

### Backend

1. Salin `backend/.env.example` menjadi `backend/.env`, lalu isi `DATABASE_URL`, kredensial Firebase, `CORS_ALLOWED_ORIGIN`, `GEMINI_API_KEY`, dan `GEMINI_MODEL` seperlunya.
2. Jalankan:

   ```bash
   cd backend
   go run ./cmd/server
   ```

3. Backend lokal berjalan di `http://localhost:8080` (atau nilai `PORT`). Healthcheck: `GET /health` dan `GET /api/v1/health`.

### Frontend

1. Salin `frontend/.env.example` menjadi `frontend/.env.local`, lalu isi `NEXT_PUBLIC_API_BASE_URL` dan variabel `NEXT_PUBLIC_FIREBASE_*` seperlunya. Untuk backend lokal, arahkan API base URL ke `http://localhost:8080`.
2. Jalankan:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

3. Buka `http://localhost:3000`.

## Dokumentasi

- Desain visual: [`DESIGN.md`](DESIGN.md)
- Kebutuhan produk dan perilaku fitur: [`docs/prd.md`](docs/prd.md)
- Arsitektur dan endpoint: [`docs/architecture.md`](docs/architecture.md)
- Peta fitur dan modul: [`docs/feature-map.md`](docs/feature-map.md)
- Deployment, environment variable, dan checklist verifikasi: [`docs/deployment.md`](docs/deployment.md)
- Konteks operasional singkat: [`CONTEXT.md`](CONTEXT.md)
- Atribusi lisensi komponen pihak ketiga: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)

## Produksi

Frontend dideploy ke Vercel dengan root directory `frontend/`. Backend dideploy ke Render dari `backend/Dockerfile`. Perhatikan: `NEXT_PUBLIC_API_BASE_URL` harus menunjuk backend yang sudah memuat endpoint/fitur terbaru; frontend baru yang menunjuk backend lama dapat menghasilkan error seperti `405 Method Not Allowed` pada fitur baru (misalnya pisah struk per item).
