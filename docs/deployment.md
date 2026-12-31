# Panduan Deployment & Produksi (`Aplikasi Cashflow Pribadi`)

Dokumen ini menjelaskan langkah demi langkah deployment aplikasi dengan arsitektur terpisah:
- **Backend API (Go)**: Deploy sebagai container menggunakan `backend/Dockerfile` ke **Render** (platform utama saat ini; Google Cloud Run/Railway tetap dapat dipakai sebagai alternatif Docker).
- **Database Utama**: **PostgreSQL (Neon)** melalui environment variable `DATABASE_URL` (skema otomatis dimigrasi saat startup via `backend/internal/database/schema.sql`).
- **Frontend (Next.js)**: Deploy ke **Vercel** (menggunakan Root Directory `frontend`).
- **Auth**: **Firebase Authentication** (verifikasi Firebase ID Token di backend Go; konfigurasi domain produksi pada Authorized Domains).

---

## 1. Daftar Environment Variables

### A. Backend Go (`backend/.env` untuk lokal atau Environment di Render)

| Variabel | Wajib | Contoh / Default | Keterangan |
| :--- | :---: | :--- | :--- |
| `PORT` | Opsional | `8080` | Port HTTP server Go (dipakai dari env platform; default kode `8080`). |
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
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Opsional* | `project-anda.firebasestorage.app` | Storage Bucket Firebase. Diteruskan ke konfigurasi Firebase, tetapi kode saat ini tidak mensyaratkannya untuk Auth. |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Opsional* | `1234567890` | Messaging Sender ID Firebase. Diteruskan ke konfigurasi Firebase, tetapi kode saat ini tidak mensyaratkannya untuk Auth. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | **Ya** | `1:1234567890:web:abc...` | App ID Web Firebase. |

> Untuk lokal, salin `frontend/.env.example` menjadi `frontend/.env.local` lalu isi nilainya. Variabel frontend dengan prefix `NEXT_PUBLIC_` ikut ter-bundle ke browser; jangan mengisi secret backend di sana.

---

## 2. Menyiapkan PostgreSQL (Neon) & `DATABASE_URL`

1. Buat project dan database baru di [Neon](https://neon.tech).
2. Salin **Connection string** (pooled atau direct) yang berakhiran `?sslmode=require`.
3. Simpan ke `DATABASE_URL` di `backend/.env` (lokal) atau di secret/environment variables Render.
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

### Opsi A: Render (platform utama)
1. Di Render, buat **New Web Service** dari repository ini.
2. Atur build dari Docker:
   - **Root Directory**: `backend`
   - **Dockerfile Path**: `./Dockerfile` (file `backend/Dockerfile`)
   - **Port** mengikuti env `PORT` (default `8080`)
   - **Health Check Path**: `/health`
3. Masuk ke tab **Environment**, lalu tambahkan seluruh environment variables backend (`DATABASE_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CREDENTIALS_JSON`, `CORS_ALLOWED_ORIGIN`, `GEMINI_API_KEY`, dan opsional `GEMINI_MODEL`). Kredensial service account hanya melalui env/secret platform; jangan commit file JSON kredensial.
4. Deploy, lalu catat URL publik backend dari Render (misalnya `https://<service>.onrender.com`).
5. Uji endpoint healthcheck publik:
   ```bash
   curl https://<service>.onrender.com/health
   # Output: {"status":"ok"}
   ```

### Opsi B: Google Cloud Run / Railway (alternatif Docker)
1. Deploy folder `backend/` sebagai container dengan `backend/Dockerfile`, atur env backend yang sama seperti tabel 1A, dan expose port `8080`.
2. Pada Cloud Run, tambahkan secret sensitif (`DATABASE_URL`, `FIREBASE_CREDENTIALS_JSON`, `GEMINI_API_KEY`) melalui Secret Manager/Variables & Secrets, bukan melalui workflow deploy yang terekspos.
3. Pada Railway, set Root Directory ke `backend`, pastikan Docker terdeteksi, set Healthcheck Path `/health`, lalu tambahkan env yang sama.
4. Catat URL publik hasil deploy. Frontend tetap diarahkan ke URL backend yang benar; jangan mencampur URL backend lama dengan frontend baru.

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

1. **Perbarui `CORS_ALLOWED_ORIGIN` di Backend Go (Render / platform Docker aktif)**:
   ```text
   CORS_ALLOWED_ORIGIN=http://localhost:3000,https://cashflow-pribadi.vercel.app
   ```
   *(Tambahkan juga URL preview/custom domain jika diperlukan, dipisahkan koma.)*

2. **Tambahkan Domain Produksi ke Firebase Authentication**:
   - Buka **Firebase Console** -> **Authentication** -> **Settings** -> **Authorized domains**.
   - Klik **Add domain**, lalu masukkan hostname Vercel Anda (tanpa `https://`), misalnya:
     `cashflow-pribadi.vercel.app`
   - Tanpa langkah ini, login/register email maupun **Google Sign-In** pada frontend produksi akan ditolak oleh Firebase Auth (`auth/unauthorized-domain`).
3. **Jaga rewrite `__auth` tetap selaras**: `frontend/next.config.ts` meneruskan path `__auth` ke domain auth Firebase project aktif (single-domain proxy). Jangan mengubah rewrite, CORS, atau Docker build backend kecuali memang memindahkan project/domain — perubahan tersebut dapat memutus Google Sign-In redirect.

---

## 7. Checklist Verifikasi Pasca-Deploy

- [ ] `GET https://<backend-url>/health` mengembalikan HTTP `200` dengan `{"status":"ok"}`.
- [ ] `GET https://<backend-url>/api/v1/health` mengembalikan `{"status":"ok","postgresql":"connected","auth":"configured",...}`.
- [ ] Buka `https://<frontend-url>/login`, uji login Email & Google Account (pastikan tidak ada error CORS maupun `auth/unauthorized-domain`).
- [ ] Uji CRUD transaksi, budgets, import/export CSV, halaman Dashboard Pivot Table, kalkulator SPK `/decision`, serta Scan Struk OCR & Preview Nota di `/transactions`.
- [ ] **Pisah struk per item**: scan struk multi-item, koreksi kategori per item, pastikan penyimpanan ditolak bila total item tidak sama dengan total struk, simpan dengan total cocok, lalu cek transaksi masuk ke kategori masing-masing dan menaut ke nota yang sama.
- [ ] **Grouping nota**: pada daftar transaksi, satu nota berisi banyak transaksi tampil sebagai satu grup dengan satu checkbox; pilih grup tersebut lalu unduh nota dan pastikan ZIP hanya berisi satu file nota.
- [ ] **Preview nota**: buka preview nota multi-item dan pastikan judul memuat merchant, subjudul hanya timestamp, serta bagian Catatan mencantumkan seluruh item nota (item — kategori — harga), termasuk saat daftar sedang terfilter.
- [ ] **Kategori massal & terkunci**: uji tambah massal, hapus terpilih, toggle `is_default`, dan tombol Ubah/Hapus nonaktif pada kategori terkunci.
- [ ] **Anggaran terlampaui**: buat anggaran kecil lalu pastikan bar dan teks “Melebihi batas …” tampil.
- [ ] **Register & logout**: buat akun email baru, masuk dengan Google, buka halaman terproteksi saat belum login, lalu logout dan pastikan diarahkan kembali ke login.

## Rilis profil pengguna

Deploy backend (Render) lebih dulu, lalu frontend (Vercel). Migrasi kolom berjalan otomatis; tidak ada env baru. Setelah deploy: simpan profil, muat ulang, dan pastikan tema bertahan.
