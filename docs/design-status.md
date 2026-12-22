# Status Implementasi Desain — Log per 22 Desember 2026

Dokumen ini adalah log status implementasi yang dipindahkan dari `DESIGN.md`.
Isinya bukan aturan desain baru. Aturan tampilan yang berlaku tetap berada di
`DESIGN.md`; berkas ini hanya mencatat penyimpangan yang masih terbuka agar
tidak bercampur dengan spesifikasi.

## 2026-12-22 — Status saat konsolidasi

- **Landing** `/` masih halaman status teknis bertoken lama, bukan landing bertoken Arus Tenang.
- **Smart Insights** masih memakai panel putih/slate, bayangan kartu, dan merah untuk defisit; belum menjadi `{insight-panel}` lime.
- **Badge ringkasan kategori di Dashboard** masih memakai kelas palet bawaan, termasuk nuansa rose untuk Expense.
- **Pola `{field-container}` dan galat per-field** belum diterapkan merata; banyak form masih memakai border langsung pada input dan satu alert umum di atas form.
- **Baris grup pivot** masih hanya dapat dibuka dengan klik mouse; belum ada tombol keyboard dengan `aria-expanded`.
- **Beberapa target sentuh** (tutup toast, switch kategori, swatch warna, teks Ubah/Hapus kategori) masih di bawah 44px.
- **Pemilih warna kategori** masih menyediakan color picker bebas di luar 10 swatch yang ditetapkan badan awal.
- **Grid ringkasan Transaksi** memakai breakpoint `@6xl` yang tidak tercapai pada lebar konten maksimum saat ini, sehingga lima kolom belum terjadi.
- **Komponen detail lama** (`TransactionDetails`) tidak lagi dipakai dan tidak boleh dijadikan acuan tampilan; panel aktif adalah `TransactionDetailPanel`.
