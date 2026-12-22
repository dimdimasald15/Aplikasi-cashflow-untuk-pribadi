# Konteks Proyek — Aplikasi Cashflow Pribadi (Arus Tenang)

Stack: Frontend Next.js App Router di `frontend/` (deploy Vercel), backend Go di `backend/` (deploy Render dari `backend/Dockerfile`), database PostgreSQL (Neon) via `DATABASE_URL`, autentikasi Firebase Authentication.

Fitur inti saat ini: transaksi 5 tipe, kategori per user dengan kunci `is_default`, budgets, dashboard analitik (pivot/line/donut/insights), import/export CSV, SPK barang tersier, saldo awal, serta OCR struk yang disimpan sebagai arsip nota dan dapat dipisah per item menjadi banyak transaksi `EXPENSE` yang menaut ke satu nota.

Auth & keamanan:
- Firebase Auth memakai single-domain proxy melalui rewrite `__auth` di `frontend/next.config.ts`; jangan ubah rewrite ini kecuali memindahkan project/domain Firebase.
- Kredensial backend hanya melalui environment variable platform (`FIREBASE_CREDENTIALS_JSON` untuk produksi; fallback path file hanya untuk lokal). File kredensial service-account wajib tetap diabaikan Git (`backend/.env.example` hanya berisi nama variabel).
- Variabel `NEXT_PUBLIC_*` frontend bersifat publik. Jangan menaruh secret backend di frontend.

Aturan ketat:
- Jangan ubah `next.config.ts` rewrites, konfigurasi CORS, atau Docker build backend kecuali diminta secara eksplisit.
- Alur OCR utama saat ini: scan struk → review **Pisah struk per item** → simpan atomik bila total item sama dengan total struk. Transaksi-transaksi tersebut mengelompok di daftar berdasarkan nota yang sama (satu checkbox dan satu preview per nota), dan unduhan nota selalu dihitung per nota berbeda.

Sumber kebenaran dokumen:
- Tampilan/UI: `DESIGN.md` (jangan memelihara dokumen desain paralel; `DESIGN-BARU.md` hanyalah snapshot gabungan sekali ini).
- Perilaku fitur/bisnis: `docs/prd.md`.
- Teknis, endpoint, dan pola implementasi: `docs/architecture.md` dan `docs/feature-map.md`.
- Env, deploy, dan checklist pasca-deploy: `docs/deployment.md`.
- Pintu masuk repo untuk manusia: `README.md`.
- Atribusi lisensi pihak ketiga: `THIRD_PARTY_NOTICES.md`.
