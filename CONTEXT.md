Stack: Backend Go (./backend, port :8080, deploy di Render), Database PostgreSQL (Neon.tech), Frontend Next.js App Router (./frontend, deploy di Vercel).

Auth & Security: Firebase Auth menggunakan single-domain proxy (arus-tenang.vercel.app/__/auth/* $\rightarrow$ cashflow-prod-8c6fc.firebaseapp.com), kredensial backend via env FIREBASE_CREDENTIALS_JSON, dan service-account.json wajib tetap di .gitignore.

Aturan Ketat: Jangan ubah next.config.ts rewrites, CORS config, atau Docker build backend kecuali diminta secara eksplisit.