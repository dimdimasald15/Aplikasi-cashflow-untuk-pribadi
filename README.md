# Arus Tenang

Aplikasi pencatatan arus kas pribadi dengan klasifikasi 5 tipe transaksi, kategori per pengguna, anggaran bulanan, dashboard analitik, import/export CSV, SPK pembelian barang tersier, dan OCR struk belanja.

<!-- TODO: tambahkan tangkapan layar halaman utama di sini bila sudah tersedia. -->

Fitur unggulan saat ini:

- Transaksi 5 tipe: `INCOME`, `EXPENSE`, `INVESTMENT`, `DEBT_IN`, dan `DEBT_OUT`.
- Kategori per user dengan kunci `is_default`, termasuk tambah/hapus massal di UI.
- Anggaran bulanan per kategori Expense dengan realisasi otomatis dan penanda terlampaui.
- Dashboard pivot tahunan, grafik tren, donut pengeluaran, insight deterministik, saldo awal, serta import/export CSV.
- SPK barang tersier (`BELI` / `HOLD DULU`) dari saldo kas, free cashflow, rasio investasi, hutang aktif, dan urgensi.
- OCR struk: scan foto → review **pisah per item** → tiap item menjadi transaksi Expense berkategori sendiri yang menaut ke satu foto nota. Daftar transaksi mengelompokkan item-item satu nota menjadi satu grup (satu checkbox, satu preview, satu berkas saat diunduh).

## Stack

- Frontend: Next.js (App Router), React 19, Tailwind CSS v4, Recharts — di `frontend/`. Dideploy ke **Vercel**.
- Backend: Go (`net/http` stdlib, routing method Go 1.22+) — di `backend/`, modul `cashflow-backend` (`backend/go.mod`). Dideploy ke **Render** dari `backend/Dockerfile`.
- Database: PostgreSQL (Neon) melalui `github.com/jackc/pgx/v5/pgxpool` dan `DATABASE_URL`; skema dimigrasi otomatis saat startup (`backend/internal/database/schema.sql`).
- Auth: Firebase Authentication; backend memverifikasi ID Token Firebase melalui Firebase Admin SDK.
- OCR: **Gemini Flash Vision API** dipanggil dari backend Go (`GEMINI_API_KEY`, model default `gemini-3.5-flash-lite` atau nilai `GEMINI_MODEL`).

## Struktur folder

```text
.
├── .agents/skills/backend-go/   # Skill/agent instructions untuk standar backend Go
├── backend/
│   ├── cmd/server/              # Entry point server Go (main.go)
│   ├── internal/
│   │   ├── budget/              # Anggaran bulanan
│   │   ├── category/            # Kategori per user (is_default)
│   │   ├── dashboard/           # Analitik dashboard (pivot, line, donut, insights)
│   │   ├── database/            # Koneksi & migrasi PostgreSQL (schema.sql)
│   │   ├── decision/            # SPK barang tersier
│   │   ├── firebase/            # Klien Firebase Admin SDK (verifikasi token)
│   │   ├── httpx/               # Helper respons JSON/CORS
│   │   ├── middleware/          # Autentikasi (RequireAuth)
│   │   ├── ocr/                 # OCR struk (Gemini) & arsip nota
│   │   ├── transaction/         # CRUD transaksi, CSV, pisah struk per item
│   │   └── user/                # Profil user & saldo awal
│   ├── Dockerfile
│   ├── go.mod
│   └── go.sum
├── docs/
│   ├── architecture.md          # Arsitektur teknis & endpoint
│   ├── deployment.md            # Panduan deploy & checklist verifikasi
│   ├── design-status.md         # Log status implementasi desain
│   ├── feature-map.md           # Peta fitur & modul
│   └── prd.md                   # Kebutuhan produk & perilaku fitur
├── frontend/
│   ├── public/                  # Aset statis bawaan template
│   └── src/
│       ├── app/                 # Rute App Router (dashboard, transactions, categories, budgets, decision, login, register)
│       ├── components/          # Komponen bersama (AppShell, AppDialog, Toast, OCR, dashboard)
│       ├── context/             # AuthContext (sesi Firebase & profil backend)
│       ├── lib/                 # Klien API, Firebase, format, receipt
│       └── types/               # Tipe TypeScript (transaction, budget)
├── AGENTS.md                    # Instruksi kerja agen AI di repo ini
├── CONTEXT.md                   # Konteks operasional & aturan ketat proyek
├── DESIGN.md                    # Design system Arus Tenang (sumber kebenaran visual)
├── THIRD_PARTY_NOTICES.md       # Atribusi lisensi komponen pihak ketiga
└── diagram.png                  # Gambar diagram latar (bukan screenshot aplikasi)
```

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

## Environment variable

Sumber lengkapnya ada di [`docs/deployment.md`](docs/deployment.md). Ringkasannya:

### Backend (`backend/.env` untuk lokal, Environment platform untuk produksi)

| Variabel | Fungsi |
|---|---|
| `PORT` | Port HTTP server Go (default kode `8080`). |
| `CORS_ALLOWED_ORIGIN` | Daftar origin frontend yang diizinkan, dipisahkan koma. |
| `DATABASE_URL` | Connection string PostgreSQL (Neon). |
| `FIREBASE_PROJECT_ID` | Project ID Firebase (dapat dibaca dari service account bila kosong). |
| `FIREBASE_CREDENTIALS_JSON` | Kredensial Firebase Admin SDK untuk produksi (JSON mentah atau Base64). Jangan commit nilainya. |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path file service account untuk fallback lokal bila `FIREBASE_CREDENTIALS_JSON` kosong. |
| `GEMINI_API_KEY` | Kunci Gemini untuk OCR Scan Struk (`POST /api/v1/ocr/receipt`). |
| `GEMINI_MODEL` | Override model Gemini Vision (default kode `gemini-3.5-flash-lite`). |

### Frontend (`frontend/.env.local` untuk lokal, Environment Variables Vercel untuk produksi)

| Variabel | Fungsi |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | URL publik backend Go (tanpa trailing slash); bila kosong, kode memakai `http://localhost:8080`. |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Web API Key Firebase. |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Auth Domain Firebase. |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Project ID Firebase. |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Storage Bucket Firebase (diteruskan ke konfigurasi; saat ini tidak disyaratkan untuk Auth). |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Messaging Sender ID Firebase (diteruskan ke konfigurasi; saat ini tidak disyaratkan untuk Auth). |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | App ID Web Firebase. |

Variabel dengan prefix `NEXT_PUBLIC_` ikut ter-bundle ke browser — jangan mengisi secret backend di frontend.

## Test dan kualitas kode

Perintah frontend diambil dari `frontend/package.json` (skrip `lint`, `build`) dan TypeScript yang terpasang:

```bash
cd frontend
npx tsc --noEmit   # typecheck (typescript terpasang sebagai devDependency)
npm run lint       # eslint
npm run build      # next build --webpack
```

Perintah backend (Go 1.26.0 per `backend/go.mod`):

```bash
cd backend
go test ./...
go vet ./...
gofmt -l .
```

`gofmt -l .` hanya mencetak daftar berkas yang belum terformat; keluaran kosong berarti semua berkas sudah terformat.

## Dokumentasi

- Desain visual: [`DESIGN.md`](DESIGN.md)
- Kebutuhan produk dan perilaku fitur: [`docs/prd.md`](docs/prd.md)
- Arsitektur dan endpoint: [`docs/architecture.md`](docs/architecture.md)
- Peta fitur dan modul: [`docs/feature-map.md`](docs/feature-map.md)
- Deployment, environment variable, dan checklist verifikasi: [`docs/deployment.md`](docs/deployment.md)
- Konteks operasional singkat: [`CONTEXT.md`](CONTEXT.md)
- Atribusi lisensi komponen pihak ketiga: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)

## Produksi

**Urutan deploy wajib: backend lebih dulu, baru frontend.**

1. Deploy backend Go ke Render dari `backend/Dockerfile` (`backend/` sebagai konteks build), atur environment backend, lalu verifikasi `GET /health` dan `GET /api/v1/health`.
2. Baru kemudian deploy frontend Next.js ke Vercel dengan root directory `frontend/` dan `NEXT_PUBLIC_API_BASE_URL` yang menunjuk URL backend yang sudah terverifikasi.
3. Sinkronkan `CORS_ALLOWED_ORIGIN` di backend dengan domain Vercel dan tambahkan hostname Vercel ke Firebase Authorized Domains.

Perhatikan: `NEXT_PUBLIC_API_BASE_URL` harus menunjuk backend yang sudah memuat endpoint/fitur terbaru; frontend baru yang menunjuk backend lama dapat menghasilkan error seperti `405 Method Not Allowed` pada fitur baru (misalnya pisah struk per item). Jika itu terjadi, perbaiki urutan deploy — deploy backend terbaru lebih dulu, lalu redeploy frontend — bukan dengan mengubah kode frontend.

## Tangkapan layar

<!-- TODO: tambahkan tangkapan layar Dashboard, daftar Transaksi (termasuk grup nota), dan dialog Pisah struk per item di sini bila sudah tersedia. Jangan memakai diagram.png/feature-map.png sebagai pengganti screenshot aplikasi. -->
