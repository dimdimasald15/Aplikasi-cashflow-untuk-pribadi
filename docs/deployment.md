# Panduan Deployment & Produksi (`Aplikasi Cashflow Pribadi`)

Dokumen ini menjelaskan langkah demi langkah deployment aplikasi dengan arsitektur terpisah:
- **Backend API (Go)**: Deploy sebagai container menggunakan `backend/Dockerfile` ke **Google Cloud Run** atau **Railway**.
- **Database Utama**: **PostgreSQL (Neon)** melalui environment variable `DATABASE_URL` (skema otomatis dimigrasi saat startup via `backend/internal/database/schema.sql`).
- **Frontend (Next.js)**: Deploy ke **Vercel** (menggunakan Root Directory `frontend`).
- **Auth**: **Firebase Authentication** (verifikasi Firebase ID Token di backend Go; konfigurasi domain produksi pada Authorized Domains).

---

## 1. Daftar Environment Variables

### A. Backend Go (`backend/.env` untuk lokal atau Variables di Cloud Run / Railway)

| Variabel | Wajib | Contoh / Default | Keterangan |
| :--- | :---: | :--- | :--- |
| `PORT` | Opsional | `8080` | Port HTTP server Go (otomatis disuntikkan oleh Cloud Run / Railway). |
| `CORS_ALLOWED_ORIGIN` | **Ya** | `http://localhost:3000,https://app-anda.vercel.app` | Daftar origin yang diizinkan, dipisahkan koma (`,`). |
| `DATABASE_URL` | **Ya** | `postgresql://user:pass@ep-xxxx.aws.neon.tech/cashflow?sslmode=require` | Connection string PostgreSQL (Neon). Wajib memakai `sslmode=require` untuk Neon. |
| `FIREBASE_PROJECT_ID` | **Ya*** | `cashflow-pribadi-123` | Project ID Firebase (jika kosong dan memakai `FIREBASE_CREDENTIALS_JSON`, backend mencoba membaca `project_id` dari JSON service account). |
| `FIREBASE_CREDENTIALS_JSON` | **Ya (Produksi)** | `{"type":"service_account",...}` atau string Base64 | Prioritas utama kredensial Firebase Admin SDK (Auth) di produksi. Mendukung JSON mentah maupun Base64. |
| `GOOGLE_APPLICATION_CREDENTIALS` | **Ya (Lokal)** | `./service-account.json` | Fallback path file JSON service account untuk development lokal jika `FIREBASE_CREDENTIALS_JSON` tidak diset. |
| `GEMINI_API_KEY` | **Ya (OCR)** | `AIzaSy...` | API Key Gemini untuk fitur Scan Struk (`POST /api/v1/ocr/receipt`). |
| `GEMINI_MODEL` | Opsional | `gemini-3.5-flash-lite` | Override model Gemini Vision yang digunakan backend OCR. |

### B. Frontend Next.js (`frontend/.env.local` untuk lokal atau Environment Variables di Vercel)

| Variabel | Wajib | Contoh | Keterangan |
| :--- | :---: | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | **Ya** | `https://cashflow-api-xxxxx.a.run.app` | URL publik backend Go produksi (tanpa trailing slash `/`). |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | **Ya** | `AIzaSy...` | Web API Key dari Firebase Console -> Project Settings. |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | **Ya** | `project-anda.firebaseapp.com` | Auth Domain Firebase project Anda. |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | **Ya** | `project-anda` | Project ID Firebase. |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | **Ya** | `project-anda.firebasestorage.app` | Storage Bucket Firebase. |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | **Ya** | `1234567890` | Messaging Sender ID Firebase. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | **Ya** | `1:1234567890:web:abc...` | App ID Web Firebase. |

---

## 2. Menyiapkan PostgreSQL (Neon) & `DATABASE_URL`

1. Buat project dan database baru di [Neon](https://neon.tech).
2. Salin **Connection string** (pooled atau direct) yang berakhiran `?sslmode=require`.
3. Simpan ke `DATABASE_URL` di `backend/.env` (lokal) atau di secret/environment variables Cloud Run / Railway.
4. Saat backend Go dijalankan pertama kali, `database.Migrate` otomatis mengeksekusi `CREATE TABLE IF NOT EXISTS ...` (`users`, `categories`, `receipts`, `transactions`, `budgets`) beserta seluruh index.

---

## 3. Menyiapkan `FIREBASE_CREDENTIALS_JSON` (Firebase Authentication)

1. Buka **Firebase Console** -> **Project Settings** -> **Service accounts** -> klik **Generate new private key** untuk mengunduh file JSON service account.
2. **Jangan commit file JSON tersebut ke Git.**
3. Pilih salah satu format berikut untuk disimpan sebagai environment variable `FIREBASE_CREDENTIALS_JSON` di platform hosting:
   - **Opsi Base64 (Disarankan untuk menghindari masalah newline/kutip di UI env vars)**:
     - Windows PowerShell:
       ```powershell
       [Convert]::ToBase64String([IO.File]::ReadAllBytes("service-account.json"))
       ```
     - macOS / Linux:
       ```bash
       base64 -w 0 service-account.json
       ```
   - **Opsi JSON Mentah**: Tempelkan seluruh isi file JSON (satu baris / raw JSON yang valid dimulai dengan `{`).

---

## 4. Deploy Backend Go

### Opsi A: Google Cloud Run
1. Pastikan Google Cloud CLI (`gcloud`) sudah terpasang dan login (`gcloud auth login`), lalu aktifkan project:
   ```bash
   gcloud config set project PROJECT_ID_ANDA
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
   ```
2. Build & deploy langsung dari folder `backend/` (menggunakan `backend/Dockerfile`):
   ```bash
   cd backend
   gcloud run deploy cashflow-backend \
     --source . \
     --region asia-southeast2 \
     --allow-unauthenticated \
     --port 8080 \
     --set-env-vars "FIREBASE_PROJECT_ID=PROJECT_ID_ANDA,CORS_ALLOWED_ORIGIN=http://localhost:3000,GEMINI_MODEL=gemini-3.5-flash-lite"
   ```
3. Tambahkan secret/env sensitif (`DATABASE_URL`, `FIREBASE_CREDENTIALS_JSON`, dan `GEMINI_API_KEY`) melalui Cloud Run Console -> **Edit & Deploy New Revision** -> **Variables & Secrets** (atau Secret Manager).
4. Catat Service URL hasil deploy (misalnya `https://cashflow-backend-xxxx-et.a.run.app`).
5. Uji endpoint healthcheck publik:
   ```bash
   curl https://cashflow-backend-xxxx-et.a.run.app/health
   # Output: {"status":"ok"}
   ```

### Opsi B: Railway
1. Buat project baru di Railway -> **Deploy from GitHub repo**.
2. Pada pengaturan service:
   - Set **Root Directory** ke `backend`.
   - Railway otomatis mendeteksi `backend/Dockerfile`.
   - Set **Healthcheck Path** ke `/health`.
3. Masuk ke tab **Variables**, lalu tambahkan seluruh environment variables backend (`DATABASE_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CREDENTIALS_JSON`, `CORS_ALLOWED_ORIGIN`, `GEMINI_API_KEY`, `GEMINI_MODEL`).
4. Catat domain publik dari Railway -> tab **Settings** -> **Networking** -> **Generate Domain**.

---

## 5. Deploy Frontend Next.js ke Vercel

1. Login ke [Vercel](https://vercel.com) -> **Add New Project** -> pilih repository ini.
2. Pada bagian **Configure Project**:
   - **Framework Preset**: `Next.js`
   - **Root Directory**: ubah menjadi `frontend`
3. Buka bagian **Environment Variables**, lalu isi seluruh variabel `NEXT_PUBLIC_*` pada tabel di Bagian 1B (arahkan `NEXT_PUBLIC_API_BASE_URL` ke URL publik Backend Go dari langkah sebelumnya).
4. Klik **Deploy** dan catat URL domain produksi Vercel (misalnya `https://cashflow-pribadi.vercel.app`).

---

## 6. Sinkronisasi CORS & Firebase Authorized Domains (Wajib)

Setelah mendapatkan URL final Vercel, lakukan dua pembaruan berikut agar autentikasi dan pemanggilan API tidak diblokir browser:

1. **Perbarui `CORS_ALLOWED_ORIGIN` di Backend Go (Cloud Run / Railway)**:
   ```text
   CORS_ALLOWED_ORIGIN=http://localhost:3000,https://cashflow-pribadi.vercel.app
   ```
   *(Tambahkan juga URL preview/custom domain jika diperlukan, dipisahkan koma.)*

2. **Tambahkan Domain Produksi ke Firebase Authentication**:
   - Buka **Firebase Console** -> **Authentication** -> **Settings** -> **Authorized domains**.
   - Klik **Add domain**, lalu masukkan hostname Vercel Anda (tanpa `https://`), misalnya:
     `cashflow-pribadi.vercel.app`
   - Tanpa langkah ini, login/register email maupun **Google Sign-In** pada frontend produksi akan ditolak oleh Firebase Auth (`auth/unauthorized-domain`).

---

## 7. Checklist Verifikasi Pasca-Deploy

- [ ] `GET https://<backend-url>/health` mengembalikan HTTP `200` dengan `{"status":"ok"}`.
- [ ] `GET https://<backend-url>/api/v1/health` mengembalikan `{"status":"ok","postgresql":"connected","auth":"configured",...}`.
- [ ] Buka `https://<frontend-url>/login`, uji login Email & Google Account (pastikan tidak ada error CORS maupun `auth/unauthorized-domain`).
- [ ] Uji CRUD transaksi, budgets, import/export CSV, halaman Dashboard Pivot Table, kalkulator SPK `/decision`, serta Scan Struk OCR & Preview Nota di `/transactions`.
