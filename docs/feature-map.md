# Peta Fitur & Arsitektur: Aplikasi cashflow untuk pribadi

## Diagram Alur Arsitektur (Mermaid)

```mermaid
flowchart TD
  %% Nodes
  app["Aplikasi Cashflow Pribadi"]:::module
  auth["Autentikasi Pengguna"]:::module
  transaction["Manajemen Transaksi"]:::module
  dashboard["Dashboard & Laporan"]:::module
  user["users"]:::entity
  cashflow["cashflows"]:::entity
  firebase["Firebase Backend"]:::integration

  %% Edges / Relations
  app -->|memakai| auth
  auth -->|kelola| user
  transaction -->|menyimpan| cashflow
  dashboard -->|menampilkan| cashflow
  app -->|terhubung ke| firebase
  user -->|dimiliki oleh| cashflow

  %% Visual Styling
  classDef module fill:#3b82f6,stroke:#1d4ed8,color:#ffffff,stroke-width:2px;
  classDef entity fill:#6366f1,stroke:#4338ca,color:#ffffff,stroke-width:2px;
  classDef integration fill:#f59e0b,stroke:#d97706,color:#ffffff,stroke-width:2px;
```

## Daftar Modul & Entitas
- **Aplikasi Cashflow Pribadi** (Modul)
- **Autentikasi Pengguna** (Modul)
- **Manajemen Transaksi** (Modul)
- **Dashboard & Laporan** (Modul)
- **users** (Basis Data / Entitas)
- **cashflows** (Basis Data / Entitas)
- **Firebase Backend** (Integrasi Eksternal)
