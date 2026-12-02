# Peta Fitur & Arsitektur: Aplikasi cashflow untuk pribadi

## Diagram Alur Arsitektur (Mermaid)

```mermaid
flowchart TD
  %% Nodes
  app["Aplikasi Cashflow Pribadi"]:::module
  auth["Autentikasi Pengguna"]:::module
  category["Manajemen Kategori (5 Tipe & Custom)"]:::module
  transaction["Manajemen Transaksi (5 Tipe)"]:::module
  spk["SPK Barang Tersier"]:::module
  dashboard["Dashboard & Laporan"]:::module
  receipt["Scan Struk (Interface & AI)"]:::module
  user["users"]:::entity
  categories["categories"]:::entity
  cashflow["transactions"]:::entity
  firebase["Firebase Backend"]:::integration

  %% Edges / Relations
  app -->|memakai| auth
  auth -->|kelola| user
  app -->|kelola| category
  category -->|menyimpan| categories
  app -->|kelola| transaction
  transaction -->|merujuk| categories
  transaction -->|menyimpan| cashflow
  spk -->|mengevaluasi| cashflow
  dashboard -->|mengagregasi| cashflow
  receipt -->|menghasilkan draft| transaction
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
- **Manajemen Kategori (5 Tipe & Custom)** (Modul)
- **Manajemen Transaksi (5 Tipe)** (Modul)
- **SPK Barang Tersier** (Modul)
- **Dashboard & Laporan** (Modul)
- **Scan Struk (Interface & AI)** (Modul)
- **users** (Basis Data / Entitas)
- **categories** (Basis Data / Entitas)
- **transactions** (Basis Data / Entitas)
- **Firebase Backend** (Integrasi Eksternal)
