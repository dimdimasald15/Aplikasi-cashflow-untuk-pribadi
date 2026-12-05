# Peta Fitur & Arsitektur: Aplikasi cashflow untuk pribadi

## Diagram Alur Arsitektur (Mermaid)

```mermaid
flowchart TD
  %% Nodes
  app["Aplikasi Cashflow Pribadi"]:::module
  auth["Autentikasi Pengguna"]:::module
  category["Manajemen Kategori (5 Tipe & Lock is_default)"]:::module
  transaction["Manajemen Transaksi & Import/Export CSV"]:::module
  spk["SPK Barang Tersier"]:::module
  dashboard["Dashboard Visualisasi (Pivot, Line, Donut, Insights)"]:::module
  receipt["OCR Scan Struk (Gemini Flash Vision)"]:::module
  user["users"]:::entity
  categories["categories"]:::entity
  cashflow["transactions"]:::entity
  firebase["Firebase Backend"]:::integration

  %% Edges / Relations
  app -->|memakai| auth
  auth -->|kelola| user
  app -->|kelola & toggle is_default| category
  category -->|menyimpan per user| categories
  app -->|kelola & CSV| transaction
  transaction -->|merujuk & auto-create EXPENSE| categories
  transaction -->|menyimpan| cashflow
  spk -->|mengevaluasi| cashflow
  dashboard -->|mengagregasi| cashflow
  dashboard -->|mengelompokkan warna & tipe| categories
  receipt -->|cocokkan kategori| categories
  receipt -->|menghasilkan draft JSON| transaction
  app -->|terhubung ke| firebase
  user -->|memiliki| cashflow
  user -->|memiliki| categories

  %% Visual Styling
  classDef module fill:#3b82f6,stroke:#1d4ed8,color:#ffffff,stroke-width:2px;
  classDef entity fill:#6366f1,stroke:#4338ca,color:#ffffff,stroke-width:2px;
  classDef integration fill:#f59e0b,stroke:#d97706,color:#ffffff,stroke-width:2px;
```

## Daftar Modul & Entitas
- **Aplikasi Cashflow Pribadi** (Modul)
- **Autentikasi Pengguna** (Modul)
- **Manajemen Kategori (5 Tipe & Lock `is_default`)** (Modul — seluruh kategori milik user di Firestore; `is_default == true` dapat di-CRUD, `is_default == false` terkunci)
- **Manajemen Transaksi & Import/Export CSV** (Modul — header CSV `Timestamp,Month,Week,Category Cashflow,Nominal,Notes`)
- **SPK Barang Tersier** (Modul)
- **Dashboard Visualisasi** (Modul — Pivot Table Jan–Des, Rounded Line Graph Recharts, Monthly Expense Donut Chart, Smart Insights deterministik)
- **OCR Scan Struk (Gemini Flash Vision)** (Modul — `POST /api/v1/ocr/receipt` untuk ekstraksi struk ke draft transaksi tanpa langsung menyimpan ke Firestore)
- **users** (Basis Data / Entitas)
- **categories** (Basis Data / Entitas — semua dokumen memiliki `user_id` dan `is_default`)
- **transactions** (Basis Data / Entitas)
- **Firebase Backend** (Integrasi Eksternal)
