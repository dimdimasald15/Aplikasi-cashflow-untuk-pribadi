---
version: alpha
name: Arus Tenang
description: Design system Arus Tenang, aplikasi cashflow pribadi berbahasa Indonesia. Diadaptasi dari analisis bahasa desain NerdWallet — satu hijau spruce dengan tangga mint di bawahnya, sudut hampir persegi, nyaris tanpa bayangan, pemisah hairline — dari halaman editorial perbandingan menjadi alat harian. Satu band hijau hanya membuka Dashboard dan Login; selebihnya permukaan putih, mint pucat, dan tabel yang rapi. Tenang berarti angka terbaca jelas tanpa alarm.

colors:
  primary: "#008254"
  primary-deep: "#006642"
  forest: "#00482f"
  on-primary: "#ffffff"
  lime-hero: "#9ae600"
  lime-panel: "#e8fdac"
  lime-accent: "#ddfa88"
  lime-ribbon: "#a8ea4c"
  logo-lime: "#8dc63f"
  canvas: "#ffffff"
  canvas-soft: "#f7f7f7"
  mint-50: "#effcf8"
  mint-100: "#e3faf2"
  mint-200: "#b7ecda"
  hairline: "#ebebec"
  hairline-strong: "#d8d9da"
  ink: "#000000"
  body: "#3d4045"
  muted: "#64666a"
  faint: "#b1b3b5"
  link: "#005fb9"
  info: "#4b99e6"
  error: "#de2828"
  # Tipe transaksi (titik penanda, bukan latar teks)
  type-income: "#008254"
  type-expense: "#3d4045"
  type-investment: "#4b99e6"
  type-debt-in: "#8dc63f"
  type-debt-out: "#64666a"
  # Seri grafik garis
  chart-income: "#008254"
  chart-net-income: "#00482f"
  chart-expense: "#3d4045"
  chart-surplus: "#4b99e6"

typography:
  display-xl:
    fontFamily: inherit
    fontSize: 52px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 0
  display-lg:
    fontFamily: inherit
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0
  heading-1:
    fontFamily: inherit
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0
  heading-2:
    fontFamily: inherit
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0
  heading-3:
    fontFamily: inherit
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0
  heading-4:
    fontFamily: inherit
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0
  stat-hero:
    fontFamily: inherit
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 0
    fontFeature: tnum
  stat-value:
    fontFamily: inherit
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0
    fontFeature: tnum
  amount:
    fontFamily: inherit
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0
    fontFeature: tnum
  body-lg:
    fontFamily: inherit
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-md:
    fontFamily: inherit
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-sm:
    fontFamily: inherit
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  ui-label:
    fontFamily: inherit
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0
  ui-sm:
    fontFamily: inherit
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0
  caption:
    fontFamily: inherit
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  eyebrow:
    fontFamily: inherit
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0
  micro:
    fontFamily: inherit
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0

rounded:
  none: 0px
  xxs: 1px
  xs: 2px
  sm: 4px
  md: 6px
  lg: 8px
  xl: 10px
  xxl: 12px
  xxxl: 16px
  tooltip: 20px
  full: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 32px
  section: 40px

components:
  nav-bar:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.ui-label}"
    borderColor: "{colors.hairline}"

  logo-wordmark:
    textColor: "{colors.primary}"
    typography: "{typography.heading-4}"

  sidebar-row:
    description: "Baris navigasi sidebar desktop. Aktif: wash mint-50, teks primary, garis indikator 3px di tepi kiri."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.ui-label}"
    activeBackgroundColor: "{colors.mint-50}"
    activeTextColor: "{colors.primary}"
    activeIndicator: "{colors.primary}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm} {spacing.md}"

  bottom-tab-bar:
    description: "Navigasi mobile (< 768px). Lima slot; slot tengah adalah icon-circle-active untuk Tambah transaksi."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
    activeTextColor: "{colors.primary}"
    typography: "{typography.micro}"
    borderColor: "{colors.hairline}"

  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.xs}"
    padding: "{spacing.md}"
    hoverBackgroundColor: "{colors.primary-deep}"
    pressedBackgroundColor: "{colors.forest}"

  button-secondary:
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.xs}"
    padding: "{spacing.md}"

  button-outline:
    textColor: "{colors.primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    borderColor: "{colors.hairline-strong}"

  button-danger:
    description: "Hapus transaksi, kategori, anggaran, atau nota. Satu-satunya tombol berwarna error; selalu bentuk outline."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.error}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    borderColor: "{colors.error}"

  field-container:
    description: "Pembungkus input form. Chrome (border, radius) ada di sini, bukan di input."
    backgroundColor: "{colors.canvas}"
    borderColor: "{colors.hairline-strong}"
    focusBorderColor: "{colors.primary}"
    errorBorderColor: "{colors.error}"
    rounded: "{rounded.xs}"
    padding: "{spacing.sm} {spacing.md}"

  text-input:
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.none}"

  balance-band:
    description: "Band hijau Dashboard: gradien horizontal forest (kiri, tempat teks) ke primary (kanan). Memuat eyebrow SALDO KAS, stat-hero, dan baris stat-chip-light. Hanya di Dashboard dan Login."
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-md}"
    padding: "{spacing.xxl}"

  stat-chip-light:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
    typography: "{typography.caption}"
    rounded: "{rounded.lg}"
    padding: "{spacing.sm} {spacing.md}"

  stat-block-dark:
    backgroundColor: "{colors.primary-deep}"
    textColor: "{colors.on-primary}"
    typography: "{typography.stat-value}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"

  insight-panel:
    description: "Smart Insights. Pita lime-panel dengan label awalan panah; memuat stat-block-dark dan stat-chip-light."
    backgroundColor: "{colors.lime-panel}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"

  card:
    description: "Kartu generik (grafik, form, daftar)."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.xl}"

  section-panel-mint:
    backgroundColor: "{colors.mint-50}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xxxl}"
    padding: "{spacing.xl}"

  type-chip:
    description: "Penanda tipe transaksi: titik 8px warna tipe + label."
    backgroundColor: "{colors.mint-50}"
    textColor: "{colors.forest}"
    typography: "{typography.caption}"
    rounded: "{rounded.xl}"
    padding: "4px 10px"

  ocr-chip:
    description: "Label 'Diisi dari struk' di samping field hasil OCR."
    backgroundColor: "{colors.lime-panel}"
    textColor: "{colors.forest}"
    typography: "{typography.eyebrow}"
    rounded: "{rounded.xl}"
    padding: "4px 10px"

  pagination-button:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.ui-sm}"
    rounded: "{rounded.xs}"
    borderColor: "{colors.hairline-strong}"
    activeBackgroundColor: "{colors.primary}"
    activeTextColor: "{colors.on-primary}"

  transaction-row:
    description: "Baris transaksi: tanggal | kategori (titik warna + nama) | tipe (type-chip) | catatan | nominal | aksi. Aksi: Detail, Ubah, Hapus. Klik di bagian mana pun pada baris (selain checkbox dan kolom Aksi) membuka detail. Pemisah hairline, tanpa garis vertikal."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    amountTypography: "{typography.amount}"
    rowBorder: "{colors.hairline}"
    padding: "{spacing.sm} {spacing.md}"

  category-card:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.xxl}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.lg}"

  toggle-switch:
    description: "Toggle is_default. On = primary, Off = hairline-strong. Label UI: 'Bisa diubah' / 'Terkunci'."
    backgroundColor: "{colors.hairline-strong}"
    activeBackgroundColor: "{colors.primary}"
    knobColor: "{colors.canvas}"
    rounded: "{rounded.full}"

  budget-card:
    description: "Adaptasi rate-card: nama kategori, bulan, bar realisasi, dua baris angka (Terpakai / Batas)."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.xxl}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.lg}"

  progress-bar:
    description: "Track mint-100, isi primary. Lewat 100% isi menjadi error pada bagian yang melebihi batas."
    backgroundColor: "{colors.mint-100}"
    fillColor: "{colors.primary}"
    overflowColor: "{colors.error}"
    rounded: "{rounded.full}"

  verdict-beli:
    backgroundColor: "{colors.primary-deep}"
    textColor: "{colors.on-primary}"
    typography: "{typography.display-lg}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"

  verdict-hold:
    description: "HOLD DULU bukan error: permukaan netral, tanpa merah."
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.display-lg}"
    rounded: "{rounded.lg}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.xl}"

  score-row:
    description: "Satu indikator SPK: label caption, bobot (muted), progress-bar, skor 0-100."
    textColor: "{colors.ink}"
    typography: "{typography.ui-sm}"

  segmented-urgency:
    description: "Pemilih urgensi 1-5: lima kotak. Terpilih: primary + on-primary."
    backgroundColor: "{colors.canvas}"
    borderColor: "{colors.hairline-strong}"
    activeBackgroundColor: "{colors.primary}"
    activeTextColor: "{colors.on-primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.xs}"

  pivot-header:
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.muted}"
    typography: "{typography.eyebrow}"
    padding: "{spacing.sm} {spacing.md}"
  pivot-group-row:
    backgroundColor: "{colors.mint-50}"
    textColor: "{colors.forest}"
    typography: "{typography.ui-label}"
  pivot-key-row:
    description: "Surplus / Defisit dan Saldo: latar mint-100, angka weight 700."
    backgroundColor: "{colors.mint-100}"
    textColor: "{colors.ink}"
    typography: "{typography.ui-label}"
  pivot-cell:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.amount}"
    rowBorder: "{colors.hairline}"
    padding: "{spacing.sm} {spacing.md}"

  period-switcher:
    description: "Pemilih bulan/tahun: carousel-control (panah) mengapit label periode."
    backgroundColor: "{colors.mint-50}"
    textColor: "{colors.primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.full}"

  icon-circle-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
  icon-circle-inactive:
    backgroundColor: "{colors.mint-50}"
    textColor: "{colors.primary}"
    rounded: "{rounded.full}"

  dropzone:
    description: "Area unggah struk. Satu-satunya elemen bergaris putus-putus."
    backgroundColor: "{colors.mint-50}"
    borderColor: "{colors.primary}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xxl}"

  modal-card:
    description: "Dialog dan Preview Nota. Elevation level 4."
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"

  detail-panel:
    description: "Panel detail transaksi: bergeser masuk dari kanan, keluar ke kanan. Lebar penuh di ponsel, maksimal 448px di layar lebih besar. Elevation level 4, scrim di belakangnya."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    borderColor: "{colors.hairline-strong}"
    scrimColor: "rgb(0 0 0 / 0.3)"
    padding: "{spacing.xl}"

  toast:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.sm} {spacing.lg}"

  empty-state:
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.body}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xxl}"

  auth-card:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.lg}"
    padding: "{spacing.xl}"

  accordion-row:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"

  link-inline:
    textColor: "{colors.link}"
    typography: "{typography.body-sm}"
  link-green:
    textColor: "{colors.primary}"
    typography: "{typography.body-sm}"

  eyebrow-label:
    textColor: "{colors.muted}"
    typography: "{typography.eyebrow}"
---

## Ringkasan

Arus Tenang mewarisi bahasa visual NerdWallet: satu hijau spruce, tangga mint, sudut hampir persegi, tanpa bayangan, dan pemisah hairline. Bedanya ada di pekerjaan yang dilakukan. NerdWallet membandingkan produk di halaman editorial; Arus Tenang dipakai setiap hari untuk mencatat, mengecek saldo, dan memutuskan. Jadi ritme "band hijau lalu dokumen putih yang panjang" dipersempit: band hijau hanya membuka **Dashboard** dan **Login**, dan semua halaman lain langsung berupa kanvas putih dengan tabel, kartu, dan panel mint.

Nama dan nada produk menentukan sisanya. "Tenang" artinya angka dibaca tanpa alarm: tidak ada merah untuk defisit, tidak ada animasi yang berteriak, dan keputusan "HOLD DULU" tampil netral, bukan sebagai kegagalan. Merah (`{colors.error}`) hanya muncul pada tiga hal: validasi form, aksi hapus, dan anggaran yang terlampaui.

**Ciri utama:**
- Satu hijau, `{colors.primary}`, mengisi setiap aksi dan status aktif.
- Tangga mint (`{colors.mint-50}` → `{colors.mint-100}` → `{colors.mint-200}`) membawa permukaan terluas dan menggantikan elevasi.
- Kontrol berradius 2px, kartu 8px; hanya panel dekoratif yang mencapai 16px.
- Hampir tanpa bayangan. Pemisahan lewat hairline dan wash mint.
- Keluarga lime menjadi emphasis di tempat hijau tidak terbaca (di atas band hijau) dan untuk panel Smart Insights.
- Seluruh angka Rupiah memakai angka tabular supaya kolom lurus.
- Hanya tema terang di v1. Mode gelap belum dirancang.

> Dokumen ini diadaptasi dari analisis bahasa desain NerdWallet sebagai referensi gaya. Arus Tenang tidak berafiliasi dengan NerdWallet dan tidak memakai logo atau namanya. Font frontend tidak diubah (lihat bagian Tipografi). Wordmark dan marka Arus Tenang harus orisinal.

## Identitas Merek

- **Nama:** Arus Tenang. Arus = arus kas; Tenang = tidak panik soal uang.
- **Wordmark:** "Arus Tenang" dalam `{colors.primary}` pada `{typography.heading-4}` (bobot 500, font proyek), didahului marka kecil berwarna `{colors.logo-lime}`. Saran marka: dua lengkung landai (gelombang tenang) dalam kotak 24px. Marka lime muncul kecil di setiap halaman dan tidak dipakai untuk hal lain.
- **`{colors.lime-hero}`** hanya dipakai satu kali: tulisan "Arus Tenang" pada band Login. Tidak dipakai untuk menyorot kata dalam headline.
- **Tagline (usulan):** "Arus kas pribadi, tanpa panik."

### Suara dan salinan

- Bahasa Indonesia, memakai "kamu", kalimat biasa (sentence case), kata kerja aktif.
- Tombol menyebut hasilnya: "Simpan transaksi", bukan "Submit". Nama aksi dipertahankan sepanjang alur: tombol "Simpan transaksi" menghasilkan toast "Transaksi disimpan".
- Galat menjelaskan apa yang salah dan cara memperbaikinya, tanpa permintaan maaf: "Nominal harus lebih dari Rp 0."
- Keadaan kosong adalah ajakan bertindak: "Belum ada transaksi bulan ini. Catat yang pertama atau scan struk."
- Istilah dari spesifikasi tetap dipakai apa adanya: `BELI`, `HOLD DULU`, Saldo Kas, Free Cashflow, Piutang, Hutang.
- Alasan SPK ditulis datar dan faktual: "Free cashflow bulan ini Rp 0 atau kurang, jadi pembelian ini ditunda dulu."

## Warna

### Merek dan aksen

- **Spruce** (`{colors.primary}` #008254): setiap tombol primer, tab/menu aktif, isi progress-bar, tautan hijau, dan garis Total Income.
- **Deep Spruce** (`{colors.primary-deep}` #006642): `{stat-block-dark}`, `{verdict-beli}`, dan hover tombol primer.
- **Forest** (`{colors.forest}` #00482f): ujung gelap gradien `{balance-band}`, state pressed, dan **warna teks kecil di atas mint/lime**.
- **Lime** (`{colors.lime-panel}`, `{colors.lime-accent}`, `{colors.lime-ribbon}`, `{colors.logo-lime}`, `{colors.lime-hero}`): emphasis. Lime tidak boleh jadi warna teks di atas putih.

### Permukaan

- **Canvas** (`{colors.canvas}`): halaman, nav, kartu. **Soft Canvas** (`{colors.canvas-soft}`): latar area kerja panjang, header tabel, tombol sekunder, `{verdict-hold}`.
- **Mint 50 / 100 / 200**: panel seksi, menu aktif, track progress, header grup pivot. Mint menggantikan bayangan.
- **Hairline** (`{colors.hairline}`): pemisah baris. **Strong Hairline** (`{colors.hairline-strong}`): border kartu, field, tombol outline.

### Teks

`{colors.ink}` untuk judul dan nominal utama; `{colors.body}` untuk teks berjalan; `{colors.muted}` untuk caption dan eyebrow; `{colors.faint}` hanya untuk metadata dekoratif dan elemen disabled.

### Semantik

- `{colors.link}`: tautan referensi, selalu bergaris bawah. `{colors.primary}`: navigasi yang diikuti pembaca. Jangan dipertukarkan.
- `{colors.info}`: tanda informasi pendukung dan seri grafik.
- `{colors.error}`: validasi form, aksi hapus, dan bagian anggaran yang melampaui batas. Tidak dipakai untuk saldo negatif, defisit, atau `HOLD DULU`.

### Warna tipe transaksi

Tipe dikenali dari **titik 8px + label teks + tanda +/−**, bukan dari warna saja.

| Tipe | Token | Hex | Tanda nominal |
|---|---|---|---|
| `INCOME` | `type-income` | #008254 | + (teks `{colors.primary}`) |
| `EXPENSE` | `type-expense` | #3d4045 | − (teks `{colors.ink}`) |
| `INVESTMENT` | `type-investment` | #4b99e6 | − |
| `DEBT_IN` | `type-debt-in` | #8dc63f | + |
| `DEBT_OUT` | `type-debt-out` | #64666a | − |

Pengeluaran sengaja tidak merah: pengeluaran adalah aktivitas normal, bukan kesalahan.

### Warna kategori (`color_code`)

Pemilih warna pada Category Manager dibatasi 10 swatch dari sistem ini, bukan color picker bebas:
`#008254` · `#00482f` · `#4b99e6` · `#005fb9` · `#8dc63f` · `#a8ea4c` · `#64666a` · `#3d4045` · `#b7ecda` · `#9ae600`

Warna awal untuk kategori seed:

| Kategori | Tipe | `color_code` |
|---|---|---|
| Salary | INCOME | #008254 |
| Jatah Ortu | EXPENSE | #00482f |
| Bensin | EXPENSE | #4b99e6 |
| Pulsa & Kuota | EXPENSE | #8dc63f |
| Cicil Emas | INVESTMENT | #005fb9 |
| Hutang | DEBT_IN | #a8ea4c |
| Piutang | DEBT_OUT | #64666a |

### Kontras (dihitung terhadap WCAG)

| Kombinasi | Rasio | Aturan pakai |
|---|---|---|
| Putih di atas `primary` | 4,86 | Aman untuk teks tombol dan band (≥ 14px bold) |
| Putih di atas `primary-deep` / `forest` | 7,05 / 10,67 | Aman semua ukuran |
| `primary` di atas putih | 4,86 | Aman untuk teks dan tautan |
| `primary` di atas `mint-100` / `lime-panel` | 4,45 / 4,41 | Di bawah 4,5. **Untuk teks kecil (< 18px) pakai `forest` (~10:1)** |
| `muted` di atas putih / `canvas-soft` | 5,75 / 5,37 | Aman |
| `info` di atas putih | 3,0 | Hanya untuk garis grafik dan ikon, bukan teks |
| `logo-lime` di atas putih | 2,04 | Hanya sebagai isi (titik, irisan), selalu disertai label |
| `faint` di atas putih | 2,1 | Hanya dekoratif atau disabled |

## Tipografi

**Font tidak diubah.** Arus Tenang memakai font yang sudah dipakai frontend saat ini. Tidak ada pemasangan font baru, tidak ada perubahan `next/font`, dan token tipografi di front matter memakai `fontFamily: inherit`. Yang diambil dari sistem ini hanyalah **skala** (ukuran, bobot, tinggi baris) dan **aturan pemakaian**.

Hierarki dibawa oleh kontras bobot: teks berjalan biasa (400), judul dan label tebal (700). Pertahankan 700 untuk judul agar jarak bobotnya tetap terasa. Angka pada tabel dan daftar memakai `{typography.amount}` (500) karena angka tipis sulit dipindai dan bukan teks berjalan. Verifikasi di browser bahwa angka font proyek tabular (kolom nominal lurus); jika tidak, tambahkan `font-feature-settings: "tnum"`.

| Token | Ukuran | Bobot | Pemakaian |
|---|---|---|---|
| `display-xl` | 52px | 700 | Headline Login |
| `display-lg` | 40px | 700 | Kata putusan SPK (`BELI` / `HOLD DULU`) |
| `stat-hero` | 40px | 700 | Saldo Kas di `{balance-band}` |
| `heading-1` | 36px | 700 | Cadangan, jarang dipakai |
| `heading-2` | 28px | 700 | Judul halaman (Transaksi, Anggaran, dst.) |
| `stat-value` | 24px | 700 | Angka ringkasan di chip/panel |
| `heading-3` | 20px | 700 | Judul kartu |
| `heading-4` | 20px | 500 | Wordmark, sub-judul ringan |
| `body-lg` / `body-md` / `body-sm` | 18/16/14px | 400 | Paragraf, isi tabel |
| `amount` | 14px | 500 | Nominal di tabel dan daftar |
| `ui-label` | 14px | 700 | Tombol, nav, label tab |
| `ui-sm` | 13px | 500 | Teks antarmuka padat |
| `caption` | 12px | 500 | Label field, label di atas angka, catatan |
| `eyebrow` | 12px | 700 | Label seksi (huruf kapital) |
| `micro` | 11px | 500 | Label tab bawah, teks kecil |

### Aturan angka Rupiah

- Format `id-ID`: `Rp 1.250.000` (titik ribuan, tanpa desimal). Nominal disimpan `BIGINT`, jadi tampilkan utuh tanpa pembulatan.
- Selalu `font-variant-numeric: tabular-nums` (`tabular-nums` di Tailwind) dan rata kanan pada kolom angka.
- Nilai negatif memakai tanda minus (`−Rp 350.000`) dalam `{colors.ink}`; tanpa merah dan tanpa tanda kurung.
- Persentase memakai koma desimal id-ID dengan satu desimal: `40,3%`, `17,0%` (helper `persen()`).
- Setiap angka perbandingan punya label `{typography.caption}` di atasnya dalam `{colors.body}`, bukan inline.
- Label minggu: `Minggu ke-1` … `Minggu ke-5`.
- Huruf kapital hanya untuk `{typography.eyebrow}` dan teks tombol (lewat CSS `text-transform`; teks di markup tetap sentence case).

## Layout

### Spasi

Unit dasar 8px. Token: `xxs` 4 · `xs` 8 · `sm` 12 · `md` 16 · `lg` 20 · `xl` 24 · `xxl` 32 · `section` 40. Padding kontrol seragam `{spacing.md}` (16px) pada tombol primer dan sekunder; `{button-outline}` dan `{button-danger}` memakai `8px 16px`. Rapat di dalam komponen, lapang di antara komponen.

### Kerangka aplikasi

```
Desktop (≥ 1024px)
┌───────────┬────────────────────────────────────────────┐
│ ◆ Arus    │ balance-band: SALDO KAS   Rp 12.450.000    │
│   Tenang  │   [Free Cashflow] [Income] [Expense] [Invest]│
│           ├────────────────────────────────────────────┤
│ Dashboard │ period-switcher   ‹ Des 2026 ›    [2026 ▾] │
│ Transaksi │ insight-panel (lime-panel)                 │
│ Kategori  │ ┌ line graph (2/3) ───┐ ┌ donut (1/3) ────┐ │
│ Anggaran  │ └─────────────────────┘ └─────────────────┘ │
│ SPK       │ pivot table Jan–Des (scroll horizontal)    │
└───────────┴────────────────────────────────────────────┘

Mobile (< 768px)
┌──────────────────────────┐
│ ◆ Arus Tenang      [•••] │  nav-bar
├──────────────────────────┤
│ balance-band (ringkas)   │
│ konten satu kolom        │
├──────────────────────────┤
│ Dash Trans  (+)  Angg SPK│  bottom-tab-bar
└──────────────────────────┘
```

- Kontainer konten maksimum ±1200px; sidebar 240px (64px saat dilipat).
- Halaman selain Dashboard dibuka dengan kepala biasa di kanvas putih: `{eyebrow-label}`, judul `{typography.heading-2}`, dan satu aksi utama di kanan.
- `{balance-band}` tidak diperpanjang ke bagian tubuh halaman dan tidak dipakai sebagai latar kartu.
- Kategori dan Saldo Awal (`initial_balance`) diakses dari menu pengguna di nav-bar; Saldo Awal juga bisa diubah dari kartu pengaturan di Dashboard.

### Breakpoint dan pelipatan

| Nama | Lebar | Perubahan |
|---|---|---|
| Ponsel kecil | < 425px | Satu kolom; tabel jadi kartu bertumpuk; nav = wordmark + menu |
| Ponsel | 425–599px | Satu kolom; grid spesifikasi satu per baris |
| Ponsel besar | 600–767px | Chip ringkasan dua kolom; kolom tabel mulai berkurang |
| Tablet | 768–1023px | Sidebar menciut jadi rel ikon 64px; tombol hamburger membuka sidebar penuh sebagai overlay; bottom-tab-bar hilang |
| Laptop | 1024–1279px | Sidebar penuh (bisa dilipat jadi rel ikon), gutter rapat |
| Desktop | ≥ 1280px | Sidebar penuh (bisa dilipat), lebar kontainer penuh |

- **Lebar kontainer, bukan viewport:** karena lebar konten berubah mengikuti sidebar (64px rel, 240px penuh), komponen padat (daftar transaksi, kartu ringkasan) memakai container query Tailwind v4 (`@container`, `@3xl:`). Tabel hanya dipakai bila lebar kontainer ≥ 896px (`@4xl`, karena kolom Kategori dan Tipe dipisah); di bawahnya berupa kartu. Satu struktur DOM yang beradaptasi lewat CSS grid, bukan dua render, karena daftar bisa berisi ribuan baris.
- **`{transaction-row}` di ponsel** menjadi kartu: baris 1 kategori + nominal, baris 2 tanggal + catatan (dipotong satu baris), aksi di menu "•••".
- **Pivot table tidak dilipat jadi kartu.** Kolom pertama (nama baris) dibuat sticky dengan garis `{colors.hairline-strong}` di kanannya, sisanya scroll horizontal.
- Donut dan line graph bertumpuk vertikal di bawah 1024px.

### Target sentuh

Tombol terisi dan item bottom-tab ≥ 44×44px. `{button-outline}` (8px 16px) dan tombol ikon kecil harus memperluas area sentuh ke 44px pada lebar ponsel. Segmen urgensi SPK 44px per kotak.

## Elevasi dan Kedalaman

| Level | Perlakuan | Dipakai pada |
|---|---|---|
| 0 | Datar di `{colors.canvas}` | Isi halaman, baris tabel, judul |
| 1 | Garis `{colors.hairline}` 1px | Pemisah baris, garis atas bottom-tab-bar |
| 2 | Border `{colors.hairline-strong}` 1px | `{card}`, `{budget-card}`, `{category-card}`, `{button-outline}`, field |
| 3 | `0 4px 16px rgb(100 102 106 / .05), 0 16px 40px rgb(100 102 104 / .05)` | `{button-primary}` |
| 4 | `0 20px 25px -5px rgb(0 0 0 / .04), 0 8px 10px -6px rgb(0 0 0 / .04)` | `{modal-card}`, `{detail-panel}`, Preview Nota, menu dropdown, `{toast}` |

Kedalaman utama datang dari blok warna: band hijau (satu-satunya bidang jenuh), tangga mint, dan panel lime. Ilustrasi (keadaan kosong, Login) berupa vektor datar tanpa bayangan.

## Bentuk

| Token | Nilai | Dipakai pada |
|---|---|---|
| `none` | 0 | `{text-input}`, tepi tabel |
| `xs` | 2px | Tombol primer/sekunder, `{field-container}`, `{segmented-urgency}` |
| `sm` | 4px | `{sidebar-row}`, blok kecil |
| `lg` | 8px | `{card}`, `{button-outline}`, `{button-danger}`, `{insight-panel}`, `{stat-block-dark}`, `{stat-chip-light}`, `{verdict-beli}`, `{verdict-hold}`, `{modal-card}`, `{toast}`, `{dropzone}` |
| `xl` | 10px | `{type-chip}`, `{ocr-chip}` |
| `xxl` | 12px | `{category-card}`, `{budget-card}` |
| `xxxl` | 16px | `{section-panel-mint}` |
| `tooltip` | 20px | Popover bantuan ("?") saja |
| `full` | 9999px | `{icon-circle-active}`, `{toggle-switch}`, `{progress-bar}`, avatar |

Tombol terisi tidak dibulatkan; 2px adalah pilihan sengaja.

## Komponen

### Tombol

- **`{button-primary}`**: aksi utama ("Simpan transaksi", "Hitung", "Scan struk"). Hover `{colors.primary-deep}`, pressed `{colors.forest}`. Satu tombol primer per area.
- **`{button-secondary}`**: pasangan tenang ("Batal", "Impor CSV").
- **`{button-outline}`**: utilitas ringkas ("Ekspor CSV", filter, tombol periode).
- **`{button-danger}`**: hanya untuk "Hapus"; selalu didahului konfirmasi untuk hapus massal.
- Disabled: latar `{colors.hairline}`, teks `{colors.faint}`, tanpa bayangan.

### Form

- **`{field-container}`** membungkus `{text-input}`. Label `{typography.caption}` di atas field. Fokus: border `{colors.primary}` 2px. Galat: border `{colors.error}` + pesan caption `{colors.error}` di bawah field yang menyebut cara memperbaikinya.
- Input nominal: awalan "Rp" di dalam container, rata kanan, `tabular-nums`, pemisah ribuan otomatis saat mengetik.
- Field yang terisi dari OCR diberi `{ocr-chip}` "Diisi dari struk"; tetap bisa diedit dan chip hilang setelah diedit manual.
- Catatan: batas 500 karakter, penghitung karakter `{colors.muted}` muncul saat > 400.

### Navigasi

- **`{sidebar-row}`** (desktop) dan **`{bottom-tab-bar}`** (mobile). Item aktif memakai `{colors.primary}`.
- **Rel ikon (768–1023px):** lebar 64px, hanya ikon (label disembunyikan secara visual tetapi tetap ada untuk pembaca layar, plus `title`). Tombol hamburger 44px di bagian atas rel membuka sidebar penuh (240px) sebagai **overlay** di atas konten (elevation level 4) dengan scrim di belakangnya; konten tidak bergeser. Sidebar penuh menutup lewat tombol tutup (ikon X), klik scrim, tombol Esc, atau memilih menu. Tombol memakai `aria-expanded`, `aria-controls`, dan label "Buka menu" / "Tutup menu".
- **Desktop (≥ 1024px):** sidebar penuh secara bawaan, dengan tombol lipat di bagian atasnya (`aria-label` "Ciutkan sidebar" / "Perluas sidebar", `aria-expanded`). Saat dilipat ia menjadi rel ikon 64px dengan perilaku item yang sama seperti rel di tablet, dan konten **bergeser** mengikuti lebar sidebar (bukan overlay, tanpa scrim). Tidak ada transisi lebar di ≥ 1024px agar grafik tidak menghitung ulang ukuran terus-menerus. Pilihan lipat tidak disimpan antar kunjungan pada v1. Hamburger dan overlay hanya berlaku di 768–1023px.
- Tombol "+" Tambah transaksi di tengah tab bar memakai `{icon-circle-active}` 48px.
- **`{period-switcher}`**: panah mint-50 berbentuk lingkaran mengapit label periode; dropdown tahun memakai `{button-outline}`.

### Ringkasan dan insight

- **`{balance-band}`**: eyebrow "SALDO KAS", `{typography.stat-hero}` putih, di bawahnya baris `{stat-chip-light}` (Total Income, Total Expenses, Investment; Free Cashflow ditambahkan bila backend menyediakan nilainya). Label caption di atas angka. Jumlah kolom mengikuti jumlah chip yang punya data, tanpa satu chip yatim selebar penuh.
- **`{insight-panel}`**: label berawalan panah "→ Insight bulan ini", teks `{typography.body-md}`, `{stat-block-dark}` untuk angka utama (mis. rasio tabungan/investasi) dan `{stat-chip-light}` untuk pembandingnya (kategori terbesar, naik/turun vs bulan lalu). Isinya deterministik, bukan AI. Kartu perubahan pengeluaran berjudul "Pengeluaran Bulan Ini" dengan chip selisih terhadap bulan lalu (mis. "Turun 17,0% vs Nov 2026"), karena angka besarnya adalah total, bukan selisih.

### Transaksi

- **Kartu ringkasan** di atas daftar (Saldo Kas, Total Income, Total Expenses, Investment, Hutang/Piutang): `{card}` putih tanpa latar berwarna dan tanpa teks berwarna. Label `{typography.caption}` `{colors.muted}` dengan titik 8px warna tipe, nilai `{typography.stat-value}` `{colors.ink}`. Kartu Hutang/Piutang memuat dua baris dengan tanda + dan −. Saldo Kas di sini harus sama dengan Saldo Kas di Dashboard (termasuk saldo awal) atau diberi label yang membedakannya. Jumlah kolom mengikuti lebar kontainer: 5 kolom hanya bila kontainer ≥ ±1150px (angka 24px butuh ±215px per kartu), 3 kolom di bawahnya, dan di ponsel angka tidak boleh terpotong.

- **`{transaction-row}`**: tanggal `{colors.muted}`, kolom **Kategori** (titik warna `color_code` + nama) dan kolom **Tipe** (`{type-chip}`) yang terpisah pada tampilan tabel, catatan satu baris, nominal `{typography.amount}` rata kanan dengan tanda +/−. Transaksi ber-nota menampilkan ikon nota 16px yang membuka Preview Nota.
- Mode pilih massal: checkbox muncul di kiri baris; bilah aksi menempel di atas daftar ("3 dipilih · Unduh nota · Hapus").
- Filter tipe dan periode memakai `{button-outline}` dan `{type-chip}` yang bisa dipilih.
- **Tabel:** urutan kolom checkbox | Tanggal | Kategori (titik warna + nama) | Tipe (`{type-chip}`) | Catatan | Nominal | Aksi. Kategori dan Tipe tidak digabung dalam satu kolom. Pada tampilan kartu di kontainer sempit, chip tipe tetap berdekatan dengan nama kategori.
- **Paginasi (gaya datatable):** bawaan 100 transaksi terbaru per halaman, halaman pertama berisi yang paling baru. Di bawah daftar: info "Menampilkan 1–100 dari 1.113 transaksi" (`{typography.caption}` `{colors.muted}`, angka id-ID), pemilih "Baris per halaman" (25 / 50 / 100), dan tombol pertama / sebelumnya / nomor halaman (dengan elipsis) / berikutnya / terakhir bergaya `{pagination-button}`; halaman aktif memakai `aria-current="page"`. Di kontainer sempit cukup sebelumnya, berikutnya, dan "Halaman 1 dari 12". Mengubah filter atau jumlah baris kembali ke halaman 1. Kartu ringkasan dihitung dari seluruh data (terfilter), bukan dari halaman yang tampil. Checkbox header memilih semua baris **di halaman ini**, dan pilihan dikosongkan saat halaman, filter, atau jumlah baris berubah.
- **Detail transaksi (panel geser, `{detail-panel}`):** klik pada baris (tabel maupun kartu) di bagian mana pun selain checkbox dan kolom Aksi membuka panel dari kanan. Kolom Aksi memiliki tombol **Detail** (ikon mata) di samping Ubah dan Hapus; tombol ini adalah jalur aksesibel untuk keyboard dan pembaca layar, sedangkan klik baris adalah kemudahan untuk mouse dan sentuh. Isi panel: eyebrow "DETAIL TRANSAKSI", tombol Tutup, `{type-chip}` dan nominal (`{typography.stat-value}`, tanda +/−, tanpa merah), lalu daftar Tanggal, Minggu, Kategori, Tipe, dan Catatan penuh. Jika transaksi punya nota, bagian **Nota** menampilkan pratinjau gambar dengan tombol "Perbesar" (membuka Preview Nota) dan "Unduh nota"; tanpa nota, bagian itu tidak tampil. Footer menempel di bawah: "Ubah transaksi" (`{button-primary}`) dan "Hapus transaksi" (`{button-danger}`). Panel menutup lewat tombol Tutup, klik scrim, atau Esc, lalu bergeser keluar ke kanan; fokus kembali ke pemicunya. Ia berperilaku sebagai dialog modal (`role="dialog"`, fokus dibatasi di dalam panel, scroll halaman dikunci) dan toast tetap tampil di atasnya.
- **Latar halaman:** pembungkus halaman Transaksi tidak berlatar putih. Hanya kartu (ringkasan, filter, daftar) yang putih, dan berada langsung di atas latar aplikasi.

### Kategori

- **`{category-card}`**: swatch warna, nama, `{type-chip}`, `{toggle-switch}` berlabel "Bisa diubah" (On = `is_default: true`) atau "Terkunci" (Off).
- Saat terkunci, tombol Ubah dan Hapus nonaktif dan menampilkan tooltip: "Kategori terkunci. Aktifkan 'Bisa diubah' untuk mengedit atau menghapus."
- Kalimat konfirmasi saat mengubah nama/tipe: "Transaksi dengan kategori ini ikut diperbarui."

### Anggaran

- **`{budget-card}`**: nama kategori, `{progress-bar}`, baris "Terpakai" dan "Batas" (label caption di atas angka `{typography.stat-value}`).
- Di bawah 100%: isi `{colors.primary}`. Melampaui 100%: bagian lebihnya `{colors.error}` dan muncul teks "Melebihi batas Rp …" — selalu disertai teks, bukan warna saja.
- Hanya kategori bertipe `EXPENSE` yang bisa dianggarkan, karena realisasi dihitung dari transaksi `EXPENSE` saja. Kategori yang sudah punya anggaran di bulan itu tidak muncul di pilihan "Tambah" dan diubah lewat tombol "Ubah" (backend meng-upsert per kategori dan bulan).
- Nominal batas harus lebih dari Rp 0 di UI, walau backend menerima 0.
- Backend mencocokkan anggaran dengan transaksi lewat **nama kategori** (tanpa huruf besar/kecil), bukan ID. Mengganti nama kategori yang punya anggaran bisa memutus kaitannya sampai ada penanganan khusus.
- Angka "Terpakai" dan "Batas" memakai `{typography.stat-value}` (700); bobot 500 `{typography.amount}` hanya untuk angka di tabel dan daftar.

### SPK Barang Tersier

- Form: nama barang, harga, `{segmented-urgency}` 1–5 (label ujung: "Bisa ditunda" / "Mendesak").
- Hasil: `{verdict-beli}` atau `{verdict-hold}` dengan kata putusan `{typography.display-lg}`, lalu empat `{score-row}` (Rasio harga vs free cashflow 35%, Rasio tabungan/investasi 25%, Urgensi 20%, Buffer sisa kas 20%) dan skor total S.
- Bila terkena Hard Rule, daftar aturan yang terkena ditampilkan di bawah kata putusan dalam bahasa Indonesia; skor tetap ditampilkan sebagai informasi.
- Putusan hanya menampilkan satu kartu hasil per evaluasi; evaluasi baru menggantikan yang lama.

### Dashboard visual

- **Line graph (Recharts):** `type="monotone"`, `strokeWidth` 2.5, titik hanya saat hover. Empat seri: Total Income `{colors.chart-income}` (solid), Net Income `{colors.chart-net-income}` (putus-putus), Total Expenses `{colors.chart-expense}` (solid), Surplus/Defisit `{colors.chart-surplus}` (solid). Perbedaan gaya garis menjaga keterbacaan walau dua warna sama-sama hijau/gelap. Grid horizontal saja dengan `{colors.hairline}`; sumbu `{typography.caption}` `{colors.muted}`; legenda selalu tampil. Tick sumbu Y dalam juta dengan koma desimal id-ID (`9 jt`, `6,5 jt`).
- **Donut (Recharts):** irisan memakai `color_code` kategori, celah putih 2px antar irisan, legenda berisi nama + persen + nominal (jangan bergantung warna saja). Tengah donut: total pengeluaran periode.
- **Tooltip grafik:** `{colors.canvas}`, border `{colors.hairline-strong}`, radius 8px, `{typography.caption}`.
- **Pivot table:** header `{pivot-header}`; grup (INCOME, EXPENSE, INVESTMENT, DEBT_IN, DEBT_OUT) dengan `{pivot-group-row}`; baris kunci Surplus/Defisit dan Saldo dengan `{pivot-key-row}`; sel `{pivot-cell}` rata kanan; kolom Total dengan bobot 700.

### OCR dan Preview Nota

- Alur: `{dropzone}` ("Seret foto struk ke sini atau pilih file · JPG, PNG, WebP, maks 2 MB") → status memproses (kerangka abu `{colors.hairline}` + "Membaca struk…") → `TransactionForm` terisi dengan `{ocr-chip}` pada field terisi.
- Galat unggah menyebut penyebab: "Ukuran file 3,4 MB. Maksimum 2 MB."
- **`{modal-card}` Preview Nota:** toolbar `{icon-circle-inactive}` berurutan: Perbesar, Perkecil, Atur ulang, Putar 90°, Buka di tab baru, Unduh nota. Latar area gambar `{colors.canvas-soft}`. Setiap tombol ikon punya label aksesibel dan tooltip.
- Unduh massal nota (`.zip`) ada di bilah aksi mode pilih massal.

### Keadaan umum

- **`{empty-state}`:** ilustrasi vektor datar 64px, satu kalimat, satu `{button-primary}`.
- **`{toast}`:** kanan bawah di ≥ 768px (agar tidak menimpa sidebar di kiri), atas pada ponsel di bawah nav-bar; hilang dalam 4 detik, bisa ditutup. Kata kerja mengikuti tombol ("Transaksi disimpan").
- **`{auth-card}`:** Login/Register di atas `{balance-band}` yang memuat wordmark (tulisan "Arus Tenang" dalam `{colors.lime-hero}`) dan tagline; tombol "Masuk dengan Google" memakai `{button-outline}`, "Masuk" memakai `{button-primary}`.

## Interaksi dan Aksesibilitas

- **Fokus:** semua kontrol interaktif punya ring 2px `{colors.primary}` dengan offset 2px. Pada latar hijau ringnya putih.
- **Gerak:** hanya untuk menjelaskan perubahan, 150ms ease-out (hover, buka/tutup, toast). Satu gerak halaman: isi `{progress-bar}` tumbuh sekali saat dimuat. Panel detail transaksi bergeser dari kanan (200ms ease-out) dan menutup ke kanan; tanpa transisi bila `prefers-reduced-motion`. Hormati `prefers-reduced-motion`.
- **Warna bukan satu-satunya sinyal:** tipe transaksi (titik + label + tanda), anggaran terlampaui (teks), irisan donut (legenda).
- **Tabel:** `<th scope>` benar, kolom nominal rata kanan, dan pivot table dapat discroll dengan keyboard.
- **Ikon:** semua tombol ikon punya `aria-label` berbahasa Indonesia.
- **Kontras:** ikuti tabel kontras di atas; teks kecil di atas mint/lime memakai `{colors.forest}`.

## Implementasi (Tailwind + Next.js)

`frontend/tailwind.config.ts` (Tailwind v3; pada v4 pindahkan nilai yang sama ke `@theme`):

```ts
import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#008254", deep: "#006642" },
        forest: "#00482f",
        lime: { hero: "#9ae600", panel: "#e8fdac", accent: "#ddfa88", ribbon: "#a8ea4c", logo: "#8dc63f" },
        canvas: { DEFAULT: "#ffffff", soft: "#f7f7f7" },
        mint: { 50: "#effcf8", 100: "#e3faf2", 200: "#b7ecda" },
        hairline: { DEFAULT: "#ebebec", strong: "#d8d9da" },
        ink: "#000000", body: "#3d4045", muted: "#64666a", faint: "#b1b3b5",
        link: "#005fb9", info: "#4b99e6", danger: "#de2828",
        tx: { income: "#008254", expense: "#3d4045", investment: "#4b99e6", "debt-in": "#8dc63f", "debt-out": "#64666a" },
      },
      // Nama semantik agar tidak bentrok dengan rounded-sm/lg bawaan Tailwind
      borderRadius: { ctrl: "2px", chip: "10px", card: "8px", tile: "12px", panel: "16px" },
      boxShadow: {
        lift: "0 4px 16px rgb(100 102 106 / .05), 0 16px 40px rgb(100 102 104 / .05)",
        overlay: "0 20px 25px -5px rgb(0 0 0 / .04), 0 8px 10px -6px rgb(0 0 0 / .04)",
      },
    },
  },
} satisfies Config;
```

Font: **tidak ada perubahan** di `layout.tsx` maupun `tailwind.config.ts`. Biarkan font yang sudah terpasang. Pastikan `body` memakai `font-normal text-body bg-canvas` (bukan `font-light`), sesuai bobot teks berjalan 400.

Format Rupiah (satu sumber kebenaran, dipakai di seluruh UI dan grafik):

```ts
const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
export const rupiah = (n: number) => idr.format(n).replace("-", "−"); // contoh: Rp 1.250.000
const pct = new Intl.NumberFormat("id-ID", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const persen = (ratio: number) => pct.format(ratio); // 0.403 -> "40,3%" (input rasio 0-1)
```

Aturan kode: jangan menulis hex langsung di komponen; selalu lewat token Tailwind di atas.

## Do dan Don't

### Do

- Pakai `{colors.primary}` hanya untuk aksi dan status aktif.
- Pakai tangga mint untuk memisahkan seksi; itu pengganti elevasi.
- Pertahankan kontrol di 2px dan kartu di 8px.
- Pisahkan baris tabel dengan satu hairline, tanpa garis vertikal.
- Tampilkan nominal dengan `tabular-nums`, format `id-ID`, dan tanda minus eksplisit.
- Pakai `{colors.forest}` untuk teks kecil di atas mint dan lime.
- Tampilkan label caption di atas setiap angka perbandingan.
- Beri setiap status (tipe, anggaran terlampaui, putusan SPK) petunjuk selain warna.
- Tulis galat dan keadaan kosong sebagai petunjuk tindakan.

### Don't

- Jangan membulatkan tombol terisi.
- Jangan menambah bayangan pada kartu; pakai border `{colors.hairline-strong}`.
- Jangan memperpanjang `{balance-band}` ke tubuh halaman atau memakainya sebagai latar kartu, dan jangan memakainya di halaman selain Dashboard dan Login.
- Jangan memakai merah untuk pengeluaran, defisit, saldo negatif, atau `HOLD DULU`.
- Jangan memperkenalkan aksen hangat; palet berjalan dari hijau ke mint, dengan biru sebagai satu-satunya warna luar.
- Jangan menukar `{colors.link}` dan `{colors.primary}`.
- Jangan memakai lime sebagai warna teks di atas putih, atau `{colors.primary}` untuk teks kecil di atas `mint-100`/`lime-panel`.
- Jangan memberi `{text-input}` radius atau border sendiri.
- Jangan mempersempit jarak bobot antara teks berjalan (400) dan judul (700), kecuali `{typography.amount}`.
- Jangan menambah animasi masuk pada setiap kartu atau seksi.

## Catatan Adaptasi dari Sumber

| Aspek | NerdWallet | Arus Tenang | Alasan |
|---|---|---|---|
| Font | Gotham / GothamDisplay | Font proyek yang sudah ada (tidak diubah) | Menghindari perubahan global dan urusan lisensi; yang diadopsi hanya skala dan bobot |
| Serif editorial | Chronicle Display | Dihapus | Tidak ada konten editorial |
| Band hijau | Pembuka setiap halaman editorial | Hanya Dashboard dan Login | Aplikasi dipakai harian; band di tiap halaman terlalu berat |
| `lime-hero` | Nama merek di headline | Nama merek di band Login | Sama, satu kali per halaman |
| Merah | Validasi dan hapus | Ditambah anggaran terlampaui | Satu-satunya status keuangan yang harus langsung terlihat |
| Tabel perbandingan 5 kolom | Institusi, rating, rate, bonus, aksi | `{transaction-row}` dan pivot table Jan–Des | Konten aplikasi berbeda |
| `rate-card` | Tile perbandingan rate | `{budget-card}` | Struktur serupa: nama, bar, dua angka |
| `expert-tip-panel` | Saran editor | `{insight-panel}` Smart Insights | Peran serupa: panel lime berisi ringkasan dan stat |
| `award-ribbon`, `marquee-ribbon`, carousel produk | Dipakai | Tidak dipakai | Tidak ada padanan fungsi |
| Warna tipe transaksi, seri grafik, palet kategori | Tidak ada | Baru, diturunkan dari palet yang ada | Dibutuhkan 5 tipe, 4 seri garis, dan donut |
| Mode gelap | Tidak ada | Ditunda | Di luar cakupan v1 |

---

# Lampiran — Perubahan Tampilan yang Belum Tercatat di DESIGN.md Awal

> Lampiran ini ditambahkan pada 21 Desember 2026. Seluruh isi `DESIGN.md` awal di atas dipertahankan tanpa perubahan. Bagian berikut hanya mencatat keputusan tampilan dan pola implementasi yang muncul setelah dokumen awal ditulis — terutama alur OCR per item, pengelompokan transaksi per nota, halaman autentikasi, dialog bersama, serta pola loading/error. Bila ada perbedaan redaksi antara lampiran dan badan awal, badan awal tetap menjadi acuan token dan prinsip; lampiran menjelaskan perilaku yang kini berlaku di aplikasi.

## A. Kerangka aplikasi dan navigasi

- **Satu kerangka untuk halaman terproteksi.** Dashboard, Transaksi, Kategori, Anggaran, dan SPK memakai kerangka yang sama: nav-bar ponsel, sidebar desktop/tablet, dan tab bar bawah ponsel. Lebar konten maksimum tetap ±1200px.
- **Marka bersama.** Marka dua lengkung (24px, `{colors.logo-lime}`) kini menjadi satu komponen bersama yang dipakai wordmark sidebar, nav-bar ponsel, dan band autentikasi. Wordmark teks tetap memakai `{colors.primary}`.
- **Tautan lewati konten.** Di awal kerangka ada tautan “Lewati ke konten utama” yang hanya tampak saat fokus, menuju area konten utama. Area konten dapat menerima fokus (`tabindex="-1"`), sehingga urutan Tab sesudahnya mulai dari isi halaman.
- **Drawer tablet sebagai dialog lokal.** Pada rentang tablet, sidebar penuh yang dibuka adalah overlay dengan scrim. Saat terbuka, Tab tetap berada di dalam sidebar; Escape menutup dan mengembalikan fokus ke tombol buka/tutup menu. Konten di belakangnya tidak ikut terTab.
- **Menu ponsel.** Tombol “•••” membuka menu kecil berisi Kategori dan Keluar. Menu tertutup saat fokus berpindah keluar atau Escape ditekan. Alamat email pengguna boleh membungkus teks (`wrap-anywhere`) dan tidak boleh memaksa menu meluber; lebar menu dibatasi viewport.
- **Ruang bawah ponsel.** Konten utama diberi ruang bawah ekstra yang mengikuti safe-area perangkat, agar isi terakhir tidak tertutup tab bar bawah.
- **Navigasi samping dapat digulir sendiri** (`overflow-y-auto`) ketika tingginya terbatas, tanpa membuat seluruh halaman ikut bergerak.

## B. Dialog bersama, status muat, dan galat

### B.1 `{app-dialog}` — pola dialog yang dipakai ulang

- Seluruh dialog aplikasi kini memakai satu pola berbasis `<dialog>` modal natif, bukan susunan `<div>` manual per halaman: form transaksi, scanner OCR, pisah struk, preview nota, form/hapus kategori, form/hapus anggaran, impor CSV, dan konfirmasi hapus transaksi.
- Dialog diberi `aria-labelledby` ke judulnya, latar belakang halaman terkunci selama dialog modal terbuka, dan lebar dibatasi `calc(100% - 1.5rem)` dengan batas maksimum per jenis dialog.
- Escape menutup dialog **kecuali** ketika operasi sedang berjalan (`busy`): form yang sedang menyimpan, scanner yang sedang membaca, impor yang sedang berjalan, dan penghapusan yang sedang berlangsung tidak dapat ditutup paksa. Tombol Batal/Tutup pada keadaan itu juga dinonaktifkan.
- Permukaan dialog memakai `{colors.canvas}`, radius `{rounded.lg}`, border `{colors.hairline-strong}`, bayangan level overlay, dan backdrop `{colors.ink}` 30%. Padding dialog 16px di ponsel dan 24px di layar lebih besar.

### B.2 `{load-error}` — pola gagal memuat

- Kegagalan memuat daftar kini memakai kartu seragam: pesan galat dengan `role="alert"` dan tombol **Coba lagi**. Pola ini dipakai Transaksi, Kategori, Anggaran, dan Dashboard.
- Keadaan ini harus dibedakan dari keadaan kosong: data yang gagal dimuat tidak boleh ditampilkan seolah-olah kosong.
- **Dashboard mempertahankan data terakhir.** Saat periode berubah atau permintaan ulang gagal, band saldo dan visualisasi terakhir tetap tampil, disertai status “Memuat periode baru. Data terakhir masih ditampilkan.” atau pesan galat berantai “Data terakhir masih ditampilkan.” Ringkasan kategori di Dashboard mempunyai loading, error, dan kosongnya sendiri, terpisah dari analitik utama.
- **Dialog hapus mempertahankan galat di dalam dialog.** Transaksi, kategori, dan anggaran yang gagal dihapus tetap membuka dialog konfirmasi dengan pesan galat di dalamnya, bukan hanya toast. Setelah berhasil, fokus dikembalikan ke daftar.

### B.3 Keadaan kosong yang kini berlaku

- **Transaksi:** bila belum ada kategori, keadaan kosong mengarahkan ke **Kelola kategori**; bila kategori sudah ada, pesannya “Belum ada transaksi pada periode ini. Catat yang pertama atau pindai struk.” dengan tombol **Tambah transaksi** dan ilustrasi nota 64px.
- **Anggaran:** bila belum ada kategori Expense, pesannya meminta kategori pengeluaran dibuat lebih dahulu dan tombolnya **Kelola kategori**. Bila kategori ada tetapi anggaran periode kosong, pesannya memakai frasa “periode ini”, bukan selalu “bulan ini”.
- **Kategori:** keadaan kosong global kini mempunyai satu kalimat ajakan dan tombol **Tambah kategori**. Keadaan kosong per tipe di dalam seksi tetap satu baris teks muted.

## C. Autentikasi (Login dan Register)

- Kedua halaman kini memakai satu kerangka kartu yang sama di atas band hijau gradien forest → primary. Wordmark “Arus Tenang” pada band memakai `{colors.lime-hero}` (`{typography.display-xl}` pada layar lebar, lebih kecil di ponsel), diikuti tagline **“Arus kas pribadi, tanpa panik.”**
- Kartu formulir bertumpuk di atas band (radius `{rounded.lg}` / 8px, border `{colors.hairline-strong}`, padding 20px di ponsel dan 32px di layar lebih besar) dengan judul halaman `{heading-2}`: **“Masuk”** dan **“Buat akun”**, diikuti satu kalimat deskripsi.
- Urutan aksi: form email/kata sandi dengan `{button-primary}` (“Masuk” / “Daftar”), pemisah “atau”, lalu **“Masuk dengan Google” / “Daftar dengan Google”** sebagai `{button-outline}`. Di bawahnya tautan bergantian (“Daftar” / “Masuk”) setinggi sentuh 44px. Tautan memakai `{colors.link}` dan bergaris bawah saat hover.
- Status proses autentikasi Google tampil sebagai baris `{colors.mint-50}` dengan indikator berputar dan teks status; galat tampil sebagai alert berborder `{colors.error}`. Bila konfigurasi Firebase belum ada, tampil peringatan netral di atas kanvas lembut yang menyebut lokasi berkas lingkungan — pola ini bersifat pengembangan dan hanya muncul pada keadaan belum terkonfigurasi.
- **Keputusan implementasi yang perlu dicatat:** band autentikasi yang sama kini juga dipakai Register. Badan awal `DESIGN.md` membatasi band hijau pada Dashboard dan Login, tetapi deskripsi `{auth-card}` menyebut Login/Register di atas band. Sampai perbedaan redaksi itu diputuskan, perilaku aplikasi saat ini adalah: **band autentikasi dipakai pada Login dan Register.** `lime-hero` tetap hanya dipakai untuk tulisan wordmark pada band tersebut.

## D. Dashboard — perilaku tampilan kini

- **Band saldo dipertahankan selama memuat ulang.** Ketika pengguna mengganti tahun/bulan, band dan grafik terakhir tidak dikosongkan; status memuat tampil terpisah dan galat ditampilkan sebagai `{load-error}` di atas data terakhir.
- Judul halaman kini menyapa pengguna secara personal (“Selamat Datang, {email}”) dengan teks yang boleh membungkus. Email panjang tidak boleh memotong baris atau meluber.
- Pemilih tahun berada pada kotak berborder hairline-strong dengan label “Tahun” dan `select` setinggi 44px. Tautan **Kelola Transaksi** memakai `{button-primary}`; **SPK Belanja** memakai gaya outline terang.
- Label periode donut diturunkan dari bulan data yang benar-benar dikembalikan backend, bukan dari bulan yang baru dipilih pengguna selama data belum berubah.
- Donut tetap membawa legenda lengkap (nama kategori + persen + nominal); daftar legenda dapat digulir secara vertikal dan namanya membungkus.
- Di bawah judul tabel pivot terdapat petunjuk kecil “Geser tabel ke samping untuk melihat bulan lain.” pada lebar di bawah desktop viewport.
- Kartu profil kini berjudul **“Profil pengguna”** (bukan istilah sinkronisasi lama). UID tetap `truncate`, email membungkus, dan galat sinkronisasi tampil dengan tombol **Coba Sinkronisasi Ulang**.

## E. Transaksi — pengelompokan per nota

Perubahan ini adalah tambahan penting setelah `DESIGN.md` awal dan tidak boleh dibaca sebagai baris transaksi biasa.

- **Satu nota = satu grup.** Transaksi-transaksi yang menunjuk foto nota yang sama dikelompokkan menjadi satu grup nota di daftar. Grup selalu utuh pada halaman paginasi yang sama; paginasi menghitung **grup/baris tampilan**, sedangkan informasi total tetap dapat menyebut jumlah transaksi.
- **Kepala grup nota.** Kepala grup menampilkan:
  - satu checkbox untuk seluruh grup;
  - tanggal nota;
  - tombol lipat berlabel **“Nota — {nama merchant} · {N} transaksi”** (nama merchant dihilangkan bila kosong, menjadi “Nota · {N} transaksi”);
  - total bertanda grup: positif memakai `+` dan teks `{colors.primary}`, negatif memakai `−` dari formatter Rupiah dalam `{colors.ink}` — bukan merah;
  - satu tombol ikon nota untuk membuka Preview Nota yang sama untuk seluruh grup.
- **Keadaan awal grup: terbuka.** Rincian transaksi di dalam grup tampil secara default (*default jangan collapse*). Tombol kepala tetap dapat melipat/membuka rincian dengan `aria-expanded` dan `aria-controls`.
- **Baris di dalam grup** mempertahankan bentuk `{transaction-row}` penuh (kategori + chip tipe, nominal bertanda, detail/ubah/hapus), tetapi **tidak** mempunyai checkbox sendiri dan tidak mempunyai ikon nota per baris. Satu-satunya checkbox dan satu-satunya pintu preview nota adalah kepala grup.
- **Pemilihan massal bekerja per grup.** Bilah aksi menampilkan jumlah grup dipilih; bila jumlah transaksi berbeda, teksnya menjadi “{N grup} dipilih · {M} transaksi”. Tombol unduh di bilah ini menghitung **nota berbeda**, bukan transaksi: memilih grup berisi 8 transaksi menghasilkan label **“Unduh nota (1)”** dan arsip berisi satu foto nota.
- Tombol **Download Nota** di kepala halaman mengikuti aturan yang sama: yang dihitung adalah nota berbeda pada daftar terfilter. Backend juga mendeduplikasi file nota yang sama saat membuat ZIP.
- Hapus massal dibatasi 500 transaksi; bila pilihan grup melampauinya, tombol Hapus dinonaktifkan dan keterangan batasnya tampil di bilah aksi.

## F. Form transaksi — rincian kini

- Pemilih tipe memakai tombol toggle dengan `aria-pressed`; pilihan aktif memakai wash mint dan teks `{colors.forest}`, lalu baris kedua menunjukkan arah kas **“+ Saldo Kas” / “− Saldo Kas”**. Nama tipe mengikuti label spesifikasi yang dipakai aplikasi.
- Field nominal adalah contoh acuan `{field-container}` yang lengkap: prefix “Rp” di dalam pembungkus, input transparan rata kanan `tabular-nums`, pemisah ribuan otomatis dengan posisi kursor dipertahankan, dan ring fokus pada pembungkus.
- Pada mode ubah, field **“Minggu ke-”** tampil sebagai pilihan 1–5. Pada mode tambah, minggu hanya ditunjukkan sebagai teks otomatis di bawah tanggal.
- Tautan kecil **Kelola** di samping label kategori mengarah ke halaman Kategori. Bila kategori tersimpan tidak ada dalam daftar terfilter, pilihan itu tetap tampil sebagai opsi “(tersimpan)” agar nilainya tidak hilang diam-diam.
- Penghitung karakter catatan muncul mulai 401 karakter, rata kanan, `tabular-nums`, warna `{colors.muted}`.

## G. OCR — scanner, pisah per item, dan preview

### G.1 Scanner

- Dropzone tetap satu-satunya elemen putus-putus dan memuat dua tombol setinggi sentuh: **Pilih Gambar** dan **Ambil Foto Kamera**. Setelah gambar dipilih, pratinjau tampil dengan baris metadata: dimensi terkompresi, ukuran siap kirim, dan ukuran asli bila lebih kecil; aksinya **Ganti File** dan **Foto Ulang**.
- Selama membaca, pratinjau ditutup overlay kanvas lembut berisi kerangka abu dan teks “Membaca struk…”.
- Galat format/ukuran selalu menyebut penyebab dan batasnya; keadaan itu memakai wilayah alert berborder `{colors.error}`.

### G.2 Pisah struk per item — `{receipt-split}`

Alur OCR kini bercabang: setelah struk terbaca, pengguna meninjau hasil pada layar **Pisah struk per item**, bukan langsung mengisi form transaksi tunggal.

- Judul adalah nama tindakan itu sendiri: **“Pisah struk per item”**. Baris pembuka memuat nama merchant (tebal) bila ada, diikuti petunjuk bahwa kategori dipilih per item dan foto yang sama dilampirkan ke semua transaksi.
- Bagian atas berisi **Tanggal transaksi** dan **Total sesuai struk (Rp)**. Total awal adalah grand total OCR dan dapat dikoreksi pengguna.
- Setiap item adalah kartu berborder hairline-strong berisi checkbox pilihan massal (bila lebih dari satu item), nomor “Item {n}”, tombol **Hapus**, lalu tiga field: nama item, nominal Rupiah, dan kategori. Kategori yang tersedia adalah kategori bertipe `EXPENSE`.
- **Terapkan kategori massal lokal:** pengguna mencentang satu atau beberapa item, memilih kategori pada bilah mint-50, lalu **Terapkan ({n})**. Kategori terpilih diterapkan hanya ke baris yang dicentang dan centang baris itu dilepas.
- **Tambah item** menambah baris kosong; menghapus item tidak mengarang pengganti. Batas aman satu struk adalah 500 item.
- Ringkasan bawah selalu menampilkan **Total struk**, **Total item ({n})**, dan **Selisih** dalam angka tabular. Bila selisih bukan nol, pesan di bawahnya mengarahkan pengguna memeriksa item terlewat, diskon, atau pajak, dan memakai nominal akhir per item atau menambah baris biaya lain.
- Tombol akhir adalah **Simpan semua**. Penyimpanan ditolak di klien maupun server bila total item tidak sama dengan total struk, bila ada item tanpa nama/nominal/kategori yang valid, atau bila kategori bukan kategori Expense milik pengguna. Seluruh item disimpan sekaligus atau tidak sama sekali, dan seluruhnya menaut ke nota yang sama.

### G.3 Harga baris OCR

- Harga awal setiap baris pada layar pisah adalah **subtotal satu baris untuk seluruh kuantitas**, setelah diskon khusus barang bila tertera — bukan harga satuan dan bukan hasil membagi diskon/pajak tingkat struk secara proporsional.
- Karena itu, selisih antara subtotal baris dan grand total wajar adanya. Selisih tersebut diselesaikan pengguna secara eksplisit, bukan ditambal otomatis oleh sistem.

### G.4 Preview Nota — isi kini

- Judul dialog adalah **“Pratinjau nota — {nama merchant}”** bila merchant terbaca; tanpa merchant cukup “Pratinjau nota”.
- Baris di bawah judul **hanya timestamp nota**: tanggal terformat id-ID dan jam bila tersedia. Kategori dan harga transaksi yang membuka tidak lagi mengiringi timestamp.
- Bagian **Catatan** adalah daftar seluruh transaksi pada nota yang sama dengan format satu baris per transaksi:

  > `{catatan item} — {kategori} — {harga}`

  Daftar ini dapat digulir dengan keyboard, memakai pemisah hairline, dan tetap menampilkan item yang tersembunyi oleh filter daftar bila data dapat dimuat berdasarkan nota. Selama pemuatan tampil status “Memuat semua item nota…”; bila daftar lengkap gagal dimuat, tampil status bahwa item yang sudah dimuat tetap ditampilkan.
- Toolbar tetap berurutan: Perbesar, Perkecil, Atur ulang, Putar 90°, Buka di tab baru, Unduh nota — masing-masing ikon lingkaran mint-50 dengan label aksesibel dan tooltip. Persentase zoom tampil sebagai teks tabular di samping toolbar.
- Gambar nota privat dimuat sebagai blob dan ditampilkan dengan `<img>` biasa; pengecualian ini dicatat karena sumber gambar bukan berkas statis yang dapat dioptimalkan `next/image`.

### G.5 Panel detail — rincian kini

- Panel memakai permukaan `{colors.canvas}`, scrim `{colors.ink}` 30%, lebar penuh di ponsel dan maksimal 448px di atasnya, serta footer **Ubah transaksi** (`{button-primary}`) dan **Hapus transaksi** (`{button-danger}`) yang menempel di bawah.
- Baris atas menampilkan chip tipe dan nominal besar bertanda; daftar detail menampilkan Tanggal, Minggu, Kategori (titik warna + nama), Tipe, dan Catatan penuh yang membungkus.
- Bagian Nota menampilkan kerangka abu saat gambar dimuat, pesan + **Coba lagi** bila gagal, dan setelah berhasil tombol **Perbesar** serta **Unduh nota**. Alt gambar saat ini masih generik “Nota transaksi”.

## H. Kategori — aksi massal dan kartu kini

- Halaman mempunyai dua aksi kepala: **Tambah massal** sebagai aksi sekunder dan **+ Tambah Kategori** sebagai aksi primer. Judul memakai sentence case (“Kategori transaksi”), tanpa eyebrow.
- Tiap tipe transaksi adalah satu seksi dengan chip tipe (titik warna tipe + label), deskripsi tipe, dan tautan **+ Tambah di {tipe}**.
- Kartu kategori menampilkan checkbox pilihan massal, swatch warna, nama (dipotong satu baris), chip status **“Bisa diubah” / “Terkunci”**, switch `role="switch"`, lalu aksi Ubah/Hapus sebagai teks. Kategori terkunci memakai permukaan kanvas lembut; kategori aktif memakai kanvas putih.
- Bilah pilih massal hanya muncul bila ada kategori yang dapat diubah: checkbox **Pilih semua kategori yang bisa dihapus** (dengan state tidak tentu), hitungan “{n} dipilih”, dan **Hapus terpilih**.
- **Tambah kategori massal** membuka dialog berisi baris-baris kategori (nama, tipe, warna, hapus baris) dengan tombol **Tambah baris**. Kegagalan per baris ditampilkan pada barisnya; baris yang berhasil disimpan segera muncul di daftar dan baris gagal tertinggal untuk diperbaiki. Pemberitahuan hasil tampil sebagai status di halaman.
- **Hapus kategori terpilih** membuka konfirmasi yang mencantumkan nama kategori satu per satu. Kegagalan penghapusan dicantumkan di dalam dialog dan tombol berubah menjadi **Coba lagi**; kategori yang berhasil langsung hilang dari daftar.
- Kalimat konfirmasi perubahan nama/tipe pada form tetap: “Jika nama atau tipe diubah, transaksi dengan kategori ini ikut diperbarui.”

## I. Anggaran — rincian kini

- Pemilih periode adalah `{period-switcher}` berbentuk pill mint-50: tombol ‹ dan › lingkaran 44px mengapit **input bulan** yang dapat diketik/dipilih pengguna. Input itu sendiri berlabel aksesibel “Periode anggaran”. Ini adalah penyimpangan yang disengaja dari pola label+dropdown tahun di badan awal karena memudahkan pindah bulan jauh.
- Tombol **+ Tetapkan Anggaran** dinonaktifkan selama memuat, ketika ada galat muat, atau ketika belum ada kategori Expense. Pada keadaan kosong tanpa kategori Expense, ajakannya adalah **Kelola kategori**.
- Kartu anggaran memakai `{budget-card}` dengan nama kategori, label bulan, teks pemakaian terpakai dalam persen id-ID (“{x}% terpakai”) rata kanan, lalu bar progres: bagian sampai 100% memakai `{colors.primary}`; bagian lebihnya `{colors.error}`. Teks **“Melebihi batas Rp …”** selalu menyertai warna merah.
- Angka **Terpakai** dan **Batas** memakai ukuran stat 24px tebal dan boleh membungkus; keduanya tidak boleh terpotong pada kartu sempit.
- Grid kartu mengikuti kontainer: satu kolom kecil, dua kolom mulai `@2xl`, tiga kolom mulai `@5xl`.

## J. SPK Belanja — rincian kini

- Kepala halaman memakai judul **“SPK Belanja”** + satu kalimat penjelasan, tanpa eyebrow.
- Form berada pada kartu **“Rencana pembelian”**: Nama Barang, Harga Barang (Rp), dan pemilih urgensi.
- `{segmented-urgency}` kini memakai radio asli yang hanya tampil sebagai kotak angka 1–5 setinggi 44px. Keadaan terpilih adalah isian `{colors.primary}`. Label ujung **“Bisa ditunda”** dan **“Mendesak”** tampil di bawah kelompok, diikuti label penuh urgensi terpilih. Setiap radio mempunyai nama aksesibel lengkap (“1 — Sekadar keinginan / impulsif”, dst.).
- Aturan evaluasi berada dalam elemen `<details>` berjudul **“Aturan evaluasi”** agar ringkas secara default, dengan tiga kelompok: batas aman, skor berbobot, dan ambang putusan.
- Hasil evaluasi adalah satu kartu artikel. Kata putusan memakai `{display-lg}` di dalam `{verdict-beli}` (hijau tua, teks putih) atau `{verdict-hold}` (kanvas lembut berborder). Di bawahnya nama barang dan harga, lalu alasan — berjudul **“Alasan rekomendasi”** bila hard rules lolos, atau **“Batas aman yang tidak terpenuhi”** bila terkena hard rule.
- Tiap indikator menampilkan label, skor mentah “{x} / 100”, bar mint/primary, baris bobot dan poin tertimbang dalam tabular-nums, serta detail indikator. Blok **“Skor total (S)”** memakai permukaan kanvas lembut dengan angka 24px.
- Ringkasan arus kas memakai daftar `<dl>` dua kolom: Saldo Kas Total, Free Cashflow, Pemasukan Bulan Ini, Pengeluaran Bulan Ini, Investasi Bulan Ini, dan Hutang Aktif beserta persentasenya.
- Selama evaluasi ulang, hasil sebelumnya tetap terlihat dan status “Evaluasi sedang diproses…” tampil terpisah. Ringkasan keputusan untuk pembaca layar hanya diperbarui setelah proses selesai.

## K. Impor/Ekspor CSV

- Komponen yang sama dipakai di Dashboard dan Transaksi. Tombol **Export CSV** dan **Import CSV** adalah tombol utilitas terang setinggi 44px; dalam dialognya tersedia penjelasan header wajib, format nominal dan delimiter yang didukung, pilihan berkas, hasil impor, dan daftar kategori baru yang dibuat sebagai `EXPENSE`.
- Keberhasilan impor tampil sebagai status mint lembut; kegagalan tampil sebagai alert dialog. Ekspor yang gagal membuka dialog yang sama agar galatnya terlihat.

## L. Komponen/pola implementasi yang kini dipakai ulang

| Nama dalam kode | Peran tampilan |
|---|---|
| `AppDialog` | Satu pola dialog modal untuk seluruh aplikasi (lihat B.1). |
| `LoadError` | Kartu galat muat + **Coba lagi** (lihat B.2). |
| `AuthCard` / `BrandMark` | Kerangka Login/Register dan marka bersama (lihat C). |
| `ReceiptGroup` | Kepala grup satu-nota di daftar transaksi (lihat E). |
| `ReceiptSplitModal` | Layar tinjau pisah struk per item (lihat G.2). |
| `TransactionDetailPanel` | Panel geser detail transaksi (lihat G.5). |
| `BulkCategories` | Dialog tambah massal dan konfirmasi hapus massal kategori (lihat H). |
| `CsvImportExportBar` | Aksi dan dialog CSV bersama (lihat K). |

## M. Status implementasi per 21 Desember 2026 (bukan aturan baru)

Bagian ini mencatat kondisi kode saat lampiran dibuat agar `DESIGN-BARU.md` tidak dibaca sebagai klaim bahwa semua halaman sudah selesai. Item berikut masih menyimpang dari badan awal dan sebaiknya diperlakukan sebagai pekerjaan poles lanjutan, bukan pola yang harus ditiru:

- **Landing** `/` masih halaman status teknis bertoken lama, bukan landing bertoken Arus Tenang.
- **Smart Insights** masih memakai panel putih/slate, bayangan kartu, dan merah untuk defisit; belum menjadi `{insight-panel}` lime.
- **Badge ringkasan kategori di Dashboard** masih memakai kelas palet bawaan, termasuk nuansa rose untuk Expense.
- **Pola `{field-container}` dan galat per-field** belum diterapkan merata; banyak form masih memakai border langsung pada input dan satu alert umum di atas form.
- **Baris grup pivot** masih hanya dapat dibuka dengan klik mouse; belum ada tombol keyboard dengan `aria-expanded`.
- **Beberapa target sentuh** (tutup toast, switch kategori, swatch warna, teks Ubah/Hapus kategori) masih di bawah 44px.
- **Pemilih warna kategori** masih menyediakan color picker bebas di luar 10 swatch yang ditetapkan badan awal.
- **Grid ringkasan Transaksi** memakai breakpoint `@6xl` yang tidak tercapai pada lebar konten maksimum saat ini, sehingga lima kolom belum terjadi.
- **Komponen detail lama** (`TransactionDetails`) tidak lagi dipakai dan tidak boleh dijadikan acuan tampilan; panel aktif adalah `TransactionDetailPanel`.

## N. Aturan tambahan yang kini berlaku

- **Satu nota, satu pilihan.** Di daftar transaksi, checkbox dan unduhan selalu dihitung per nota berbeda, bukan per baris transaksi.
- **Grup nota terbuka secara default.** Rincian item nota langsung terlihat; pelipatan adalah pilihan pengguna, bukan keadaan awal.
- **Nama merchant adalah konteks utama nota.** Ia tampil pada kepala grup daftar dan judul Preview Nota; timestamp tetap menjadi satu-satunya metadata waktu di preview.
- **Harga item OCR adalah subtotal baris.** Jangan menyamarkan selisih diskon/pajak tingkat struk sebagai harga item.
- **Dialog yang gagal tidak hilang.** Form dan konfirmasi hapus tetap terbuka dengan galat di dalamnya agar pengguna dapat memperbaiki dan mencoba lagi tanpa kehilangan konteks.
- **Loading tidak menghapus data yang sudah ada** di Dashboard: data terakhir tetap tampil dengan status yang jujur.
- **Galat muat selalu mempunyai jalan keluar**: tombol **Coba lagi** tidak boleh digantikan oleh keadaan kosong.
