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
    rounded: "{rounded.full}"
    padding: "{spacing.md}"
    hoverBackgroundColor: "{colors.primary-deep}"
    pressedBackgroundColor: "{colors.forest}"

  button-secondary:
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.full}"
    padding: "{spacing.md}"

  button-outline:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    borderColor: "{colors.hairline-strong}"
    hoverBackgroundColor: "{colors.mint-100}"
    hoverBorderColor: "{colors.primary}"
    hoverTextColor: "{colors.forest}"
    pressedBackgroundColor: "{colors.mint-200}"
    pressedBorderColor: "{colors.primary}"
    pressedTextColor: "{colors.forest}"

  button-outline-accent:
    backgroundColor: "{colors.lime-panel}"
    textColor: "{colors.primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    borderColor: "{colors.primary}"
    hoverBackgroundColor: "{colors.lime-hero}"
    hoverBorderColor: "{colors.primary}"
    hoverTextColor: "{colors.forest}"
    pressedBackgroundColor: "{colors.lime-accent}"
    pressedBorderColor: "{colors.primary-deep}"
    pressedTextColor: "{colors.forest}"

  button-danger:
    description: "Hapus transaksi, kategori, anggaran, atau nota. Outline merah di atas latar canvas; hover mengisi latar merah dengan teks putih."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.error}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    borderColor: "{colors.error}"
    hoverBackgroundColor: "{colors.error}"
    hoverTextColor: "{colors.on-primary}"
    pressedBackgroundColor: "{colors.error}"
    pressedTextColor: "{colors.on-primary}"

  button-edit:
    description: "Tombol ubah/edit. Outline primary di atas latar canvas; hover mengisi latar lime-accent, outline tetap primary."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    borderColor: "{colors.primary}"
    hoverBackgroundColor: "{colors.lime-accent}"
    hoverBorderColor: "{colors.primary}"
    hoverTextColor: "{colors.forest}"
    pressedBackgroundColor: "{colors.lime-hero}"
    pressedBorderColor: "{colors.primary}"
    pressedTextColor: "{colors.forest}"

  button-outline-on-dark:
    backgroundColor: "transparent"
    textColor: "{colors.on-primary}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    borderColor: "{colors.on-primary}"
    hoverBackgroundColor: "{colors.lime-hero}"
    hoverBorderColor: "{colors.lime-hero}"
    hoverTextColor: "{colors.forest}"
    pressedBackgroundColor: "{colors.lime-accent}"
    pressedBorderColor: "{colors.lime-accent}"
    pressedTextColor: "{colors.forest}"

  field-container:
    description: "Pembungkus input form. Chrome (border, radius) ada di sini, bukan di input."
    backgroundColor: "{colors.canvas}"
    borderColor: "{colors.hairline-strong}"
    focusBorderColor: "{colors.primary}"
    errorBorderColor: "{colors.error}"
    rounded: "{rounded.full}"
    padding: "{spacing.sm} {spacing.md}"

  text-input:
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.none}"

  balance-band:
    description: "Band hijau Dashboard: gradien horizontal forest (kiri, tempat teks) ke primary (kanan). Memuat eyebrow SALDO KAS, stat-hero, dan baris stat-chip-light. Band saldo hanya di Dashboard; band hijau kata merek muncul terpisah pada Login, Register, dan Landing."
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
    description: "USANG: Label 'Diisi dari struk' di samping field hasil OCR. Alur utama kini Pisah struk per item; komponen lama hanya dipertahankan untuk dukungan draf OCR lama."
    backgroundColor: "{colors.lime-panel}"
    textColor: "{colors.forest}"
    typography: "{typography.eyebrow}"
    rounded: "{rounded.xl}"
    padding: "4px 10px"

  pagination-button:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.ui-sm}"
    rounded: "{rounded.full}"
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
    rounded: "{rounded.full}"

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

  app-dialog:
    description: "Dialog modal natif bersama untuk seluruh aplikasi. Tampil di top layer, menahan fokus, mengunci scroll halaman, dan tidak dapat ditutup paksa saat operasi berjalan."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.md}"

  load-error:
    description: "Kartu galat muat seragam: pesan role alert dan tombol Coba lagi. Berbeda dari keadaan kosong."
    backgroundColor: "{colors.canvas}"
    borderColor: "{colors.hairline-strong}"
    textColor: "{colors.error}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"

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

  auth-band:
    description: "Band hijau kata merek pada Login, Register, dan Landing: gradien forest ke primary dengan wordmark lime-hero dan tagline. Berbeda dari balance-band saldo di Dashboard."
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-md}"
    padding: "{spacing.xxl}"

  receipt-group:
    description: "Kepala grup transaksi yang menunjuk satu nota sama: satu checkbox, label Nota dan merchant, total bertanda, dan satu tombol preview. Rincian item terbuka secara default."
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.sm} {spacing.md}"

  receipt-split:
    description: "Dialog Pisah struk per item: total struk, daftar item yang dapat dikoreksi per kategori, ringkasan selisih, dan Simpan semua hanya bila total sama."
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    borderColor: "{colors.hairline-strong}"
    padding: "{spacing.xl}"

  bulk-action-bar:
    description: "Bilah aksi pilihan massal yang menempel di atas daftar: jumlah pilihan, Unduh nota per nota berbeda, Batal, dan Hapus."
    backgroundColor: "{colors.canvas}"
    borderColor: "{colors.hairline-strong}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: "{spacing.sm}"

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

Arus Tenang mewarisi bahasa visual NerdWallet: satu hijau spruce, tangga mint, sudut hampir persegi, tanpa bayangan, dan pemisah hairline. Bedanya ada di pekerjaan yang dilakukan. NerdWallet membandingkan produk di halaman editorial; Arus Tenang dipakai setiap hari untuk mencatat, mengecek saldo, dan memutuskan. Jadi ritme "band hijau lalu dokumen putih yang panjang" dipersempit: band hijau saldo hanya membuka **Dashboard**, band hijau kata merek membuka **Login**, **Register**, dan **Landing**, dan semua halaman aplikasi lain langsung berupa kanvas putih dengan tabel, kartu, dan panel mint.

Nama dan nada produk menentukan sisanya. "Tenang" artinya angka dibaca tanpa alarm: tidak ada merah untuk defisit, tidak ada animasi yang berteriak, dan keputusan "HOLD DULU" tampil netral, bukan sebagai kegagalan. Merah (`{colors.error}`) hanya muncul pada tiga hal: validasi form, aksi hapus, dan anggaran yang terlampaui.

**Ciri utama:**
- Satu hijau, `{colors.primary}`, mengisi setiap aksi dan status aktif.
- Tangga mint (`{colors.mint-50}` → `{colors.mint-100}` → `{colors.mint-200}`) membawa permukaan terluas dan menggantikan elevasi.
- Kontrol berradius 2px, kartu 8px; hanya panel dekoratif yang mencapai 16px.
- Hampir tanpa bayangan. Pemisahan lewat hairline dan wash mint.
- Keluarga lime menjadi emphasis di tempat hijau tidak terbaca (di atas band hijau) dan untuk panel Smart Insights.
- Seluruh angka Rupiah memakai angka tabular supaya kolom lurus.
- Tema terang adalah bawaan; tersedia 10 tema gelap (lihat Tema).

> Dokumen ini diadaptasi dari analisis bahasa desain NerdWallet sebagai referensi gaya. Arus Tenang tidak berafiliasi dengan NerdWallet dan tidak memakai logo atau namanya. Font frontend tidak diubah (lihat bagian Tipografi). Wordmark dan marka Arus Tenang harus orisinal.

## Identitas Merek

- **Nama:** Arus Tenang. Arus = arus kas; Tenang = tidak panik soal uang.
- **Wordmark:** "Arus Tenang" dalam `{colors.primary}` pada `{typography.heading-4}` (bobot 500, font proyek), didahului marka kecil berwarna `{colors.logo-lime}`. Saran marka: dua lengkung landai (gelombang tenang) dalam kotak 24px. Marka lime muncul kecil di setiap halaman dan tidak dipakai untuk hal lain.
- **`{colors.lime-hero}`** hanya dipakai untuk tulisan wordmark pada band kata merek di halaman yang bersangkutan (Login, Register, atau Landing). Tidak dipakai untuk menyorot kata dalam headline.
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

Bila `color_code` tersimpan berada di luar palet tersebut, pemilih tetap menawarkan 10 swatch dan menampilkan swatch tambahan berlabel **“Warna saat ini”** untuk warna tersimpan itu; warna di luar palet tidak dijadikan color picker bebas.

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

## Tema

Pilihan ada di **Pengaturan → Tampilan**: Terang (bawaan), Monokai, Night Owl, Everforest, Dracula, Nord, Tokyo Night, Gruvbox, Catppuccin Mocha, Rosé Pine, One Dark. Palet tema gelap terinspirasi dari tema editor bernama sama; beberapa nilai diterangkan agar kontras teks memadai.

- Setiap tema menimpa token warna yang sama di `frontend/src/app/globals.css` lewat `data-theme` pada `<html>`. Komponen hanya memakai token, tidak pernah hex.
- Band hijau memakai `band-from`, `band-to`, dan `on-band`; scrim dialog memakai `scrim`. Jangan memakai `ink` atau `forest` sebagai latar, karena di tema gelap keduanya terang.
- Daftar tema ada di `frontend/src/lib/themes.ts`. Tema baru perlu entri di sana dan satu blok warna di `globals.css`.
- Warna kategori milik pengguna (`color_code`) tidak diubah oleh tema.

## Profil dan Pengaturan

Satu halaman `/settings` dengan dua kartu: **Profil** (foto, nama tampilan, bio) dan **Tampilan** (tema). Tanpa foto, avatar menampilkan inisial. Tautan Pengaturan ada di bagian bawah sidebar dan di menu "•••" ponsel.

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

- Kontainer konten maksimum ±1200px; sidebar 240px (64px saat dilipat). Navigasi samping dapat digulir sendiri ketika tingginya terbatas.
- Elemen pertama dalam kerangka aplikasi adalah tautan **“Lewati ke konten utama”** yang hanya tampak saat fokus dan memindahkan fokus ke area konten utama.
- Halaman aplikasi selain Dashboard dibuka dengan kepala biasa di kanvas putih: hanya judul `{typography.heading-2}` (tanpa eyebrow di kepala halaman) dan satu aksi utama di kanan. Eyebrow hanya dipakai sebagai label seksi/kartu, misalnya “SALDO KAS” pada band atau “DETAIL TRANSAKSI” pada panel detail.
- Di ponsel, konten utama diberi ruang bawah ekstra yang mengikuti safe-area perangkat agar isi terakhir tidak tertutup tab bar bawah.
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
| `xs` | 2px | `{field-container}`, `{segmented-urgency}` |
| `sm` | 4px | `{sidebar-row}`, blok kecil |
| `lg` | 8px | `{card}`, `{button-outline}`, `{button-danger}`, `{insight-panel}`, `{stat-block-dark}`, `{stat-chip-light}`, `{verdict-beli}`, `{verdict-hold}`, `{modal-card}`, `{toast}`, `{dropzone}` |
| `xl` | 10px | `{type-chip}`, `{ocr-chip}` |
| `xxl` | 12px | `{category-card}`, `{budget-card}` |
| `xxxl` | 16px | `{section-panel-mint}` |
| `tooltip` | 20px | Popover bantuan ("?") saja |
| `full` | 9999px | Tombol primer/sekunder, `{icon-circle-active}`, `{toggle-switch}`, `{progress-bar}`, avatar |

Tombol terisi tidak dibulatkan; 2px adalah pilihan sengaja.

## Komponen

### Tombol

**Aturan hover tombol outline:** saat hover, latar diisi dengan warna garis tepi tombol itu, dan warna teks serta ikon berpindah ke warna yang kontras dengan latar tersebut (>= 4,5:1). Teks tidak boleh tetap berwarna sama dengan latar hover. Transisi warna 150ms (tanpa transisi bila `prefers-reduced-motion`). Hover hanya berlaku di perangkat yang mendukung hover dan tidak berlaku pada tombol nonaktif. Ikon memakai `currentColor` agar ikut berganti warna.

- **`{button-primary}`**: aksi utama ("Simpan transaksi", "Hitung", "Scan struk"). Hover `{colors.primary-deep}`, pressed `{colors.forest}`. Satu tombol primer per area.
- **`{button-secondary}`**: pasangan tenang ("Batal").
- **`{button-outline}`** (netral): utilitas ringkas ("Ekspor CSV", "Impor CSV", filter, tombol periode). Diam: latar `{colors.canvas}`, garis `{colors.hairline-strong}`, teks `{colors.ink}`. Hover: latar `{colors.mint-100}`, garis `{colors.primary}`, teks `{colors.forest}`. Pressed: latar `{colors.mint-200}`, garis `{colors.primary}`, teks `{colors.forest}`. Warna muncul saat hover/pressed agar tombol tetap tenang saat diam, tetapi jelas merespons interaksi.
- **`{button-outline-accent}`**: aksi sekunder yang ditonjolkan ("Scan struk (OCR)"). Diam: latar `{colors.lime-panel}`, garis dan teks `{colors.primary}`. Hover: latar `{colors.lime-hero}`, garis `{colors.primary}`, teks `{colors.forest}`. Pressed: latar `{colors.lime-accent}`, garis `{colors.primary-deep}`, teks `{colors.forest}`.
- **`{button-danger}`**: hanya untuk "Hapus"; selalu didahului konfirmasi untuk hapus massal. Diam: latar `{colors.canvas}`, garis dan teks `{colors.error}`. Hover/pressed: latar `{colors.error}`, garis `{colors.error}`, teks `{colors.on-primary}` (4,73:1).
- **`{button-outline-on-dark}`**: tombol outline di atas `{balance-band}` dan band Login/Landing. Diam: transparan, garis dan teks `{colors.on-primary}`. Hover: latar `{colors.lime-hero}`, garis `{colors.lime-hero}`, teks `{colors.forest}`. Pressed: latar `{colors.lime-accent}`, garis `{colors.lime-accent}`, teks `{colors.forest}`.
- **`{button-edit}`**: aksi ubah/edit. Diam: latar `{colors.canvas}`, garis dan teks `{colors.primary}`. Hover: latar `{colors.lime-accent}`, garis tetap `{colors.primary}`, teks `{colors.forest}`. Pressed: latar `{colors.lime-hero}`, garis `{colors.primary}`, teks `{colors.forest}`. Dipakai berdampingan dengan tombol detail netral dan `{button-danger}` agar ketiga aksi baris mudah dibedakan.
- Disabled: latar `{colors.hairline}`, teks `{colors.faint}`, tanpa bayangan, dan tanpa efek hover.

### Form

- **`{field-container}`** membungkus `{text-input}`. Label `{typography.caption}` di atas field. Fokus: border `{colors.primary}` 2px. Galat: border `{colors.error}` + pesan caption `{colors.error}` di bawah field yang menyebut cara memperbaikinya.
- Input nominal: awalan "Rp" di dalam container, rata kanan, `tabular-nums`, pemisah ribuan otomatis saat mengetik.
- Pemilih tipe transaksi memakai `radiogroup` berisi radio native yang digayakan sebagai chip tombol: satu pilihan terpilih dalam kelompok, dapat dipilih dengan keyboard, dan arah kasnya ditunjukkan lewat teks "+ Saldo Kas" / "− Saldo Kas".
- USANG: `{ocr-chip}` “Diisi dari struk” dan alur form terisi dari struk hanya dipertahankan untuk dukungan draf OCR lama. Alur utama OCR kini Pisah struk per item (lihat OCR dan Preview Nota).
- Catatan: batas 500 karakter, penghitung karakter `{colors.muted}` muncul saat > 400.

### Dialog, status muat, dan galat

- **`{app-dialog}`:** seluruh dialog aplikasi memakai dialog modal natif (`<dialog>`) yang tampil di **top layer**. Dialog diberi label aksesibel ke judulnya, mengunci scroll halaman di belakangnya, dan batas lebar mengikuti jenis dialog. Dialog yang dibuka dari dalam dialog lain (bertumpuk) kembali ke dialog di bawahnya saat tertutup; fokus tidak boleh bocor ke halaman di belakang top layer.
- **Top layer dan toast:** karena dialog modal natif berada di top layer, toast tidak boleh dipicu saat dialog apa pun sedang terbuka. Galat validasi, galat simpan, dan galat hapus ditampilkan **di dalam dialog yang bersangkutan** dan dialog tetap terbuka agar dapat diperbaiki. Toast sukses hanya dipicu setelah dialog terkait tertutup.
- **Escape dan keadaan sibuk:** Escape menutup dialog kecuali saat operasi berjalan (menyimpan, memindai, mengimpor, menghapus); tombol Batal/Tutup pada keadaan itu dinonaktifkan. Dialog yang gagal tidak hilang: pesan galat tetap di dalamnya dan fokus dikembalikan secara wajar setelah dialog berhasil ditutup.
- **`{load-error}`:** kegagalan memuat memakai kartu seragam berisi pesan `role="alert"` dan tombol **Coba lagi**. Keadaan gagal muat tidak boleh ditampilkan sebagai keadaan kosong. Di Dashboard, data terakhir tetap tampil selama memuat ulang atau gagal memuat ulang, dengan status yang menjelaskan bahwa data lama masih ditampilkan.

### Navigasi

- **`{sidebar-row}`** (desktop) dan **`{bottom-tab-bar}`** (mobile). Item aktif memakai `{colors.primary}`.
- **Rel ikon (768–1023px):** lebar 64px, hanya ikon (label disembunyikan secara visual tetapi tetap ada untuk pembaca layar, plus `title`). Tombol hamburger 44px di bagian atas rel membuka sidebar penuh (240px) sebagai **overlay** di atas konten (elevation level 4) dengan scrim di belakangnya; konten tidak bergeser. Sidebar penuh menutup lewat tombol tutup (ikon X), klik scrim, tombol Esc, atau memilih menu. Tombol memakai `aria-expanded`, `aria-controls`, dan label "Buka menu" / "Tutup menu". Selama drawer tablet terbuka, Tab tetap berada di dalam sidebar dan Escape mengembalikan fokus ke tombol pemicunya. Menu ponsel menutup saat fokus berpindah keluar atau Escape ditekan.
- **Desktop (≥ 1024px):** sidebar penuh secara bawaan, dengan tombol lipat di bagian atasnya (`aria-label` "Ciutkan sidebar" / "Perluas sidebar", `aria-expanded`). Saat dilipat ia menjadi rel ikon 64px dengan perilaku item yang sama seperti rel di tablet, dan konten **bergeser** mengikuti lebar sidebar (bukan overlay, tanpa scrim). Tidak ada transisi lebar di ≥ 1024px agar grafik tidak menghitung ulang ukuran terus-menerus. Pilihan lipat tidak disimpan antar kunjungan pada v1. Hamburger dan overlay hanya berlaku di 768–1023px.
- Tombol "+" Tambah transaksi di tengah tab bar memakai `{icon-circle-active}` 48px.
- **`{period-switcher}`**: panah mint-50 berbentuk lingkaran mengapit pemilih periode. Pada Anggaran, pemilih periode adalah input bulan yang dapat diketik/dipilih pengguna di dalam pill tersebut dan tetap berlabel aksesibel “Periode anggaran”.

### Ringkasan dan insight

- **`{balance-band}`**: eyebrow "SALDO KAS", `{typography.stat-hero}` putih, di bawahnya baris `{stat-chip-light}` (Total Income, Total Expenses, Investment; Free Cashflow ditambahkan bila backend menyediakan nilainya). Label caption di atas angka. Jumlah kolom mengikuti jumlah chip yang punya data, tanpa satu chip yatim selebar penuh.
- **`{insight-panel}`**: label berawalan panah "→ Insight bulan ini", teks `{typography.body-md}`, `{stat-block-dark}` untuk angka utama (mis. rasio tabungan/investasi) dan `{stat-chip-light}` untuk pembandingnya (kategori terbesar, naik/turun vs bulan lalu). Isinya deterministik, bukan AI. Kartu perubahan pengeluaran berjudul "Pengeluaran Bulan Ini" dengan chip selisih terhadap bulan lalu (mis. "Turun 17,0% vs Nov 2026"), karena angka besarnya adalah total, bukan selisih.
- **Sapaan Dashboard:** judul menyapa dengan nama tampilan pengguna, “Halo, ‹nama›”; bila nama tampilan tidak tersedia, judul cukup “Halo”. Email pengguna tidak ditampilkan di judul.
- **Band saldo selama memuat ulang:** `{balance-band}` dan visualisasi terakhir tetap tampil saat periode dimuat ulang atau gagal dimuat ulang, disertai status pemuatan/galat yang jujur (lihat `{load-error}`). Ringkasan kategori pada Dashboard mempunyai loading, error, dan kosongnya sendiri.

### Transaksi

- **Kartu ringkasan** di atas daftar (Saldo Kas, Total Income, Total Expenses, Investment, Hutang/Piutang): `{card}` putih tanpa latar berwarna dan tanpa teks berwarna. Label `{typography.caption}` `{colors.muted}` dengan titik 8px warna tipe, nilai `{typography.stat-value}` `{colors.ink}`. Kartu Hutang/Piutang memuat dua baris dengan tanda + dan −. Saldo Kas di sini harus sama dengan Saldo Kas di Dashboard (termasuk saldo awal) atau diberi label yang membedakannya. Jumlah kolom mengikuti lebar kontainer: 5 kolom mulai `@5xl` dengan nilai `text-xl`, 3 kolom di bawahnya, dan di ponsel angka tidak boleh terpotong.

- **`{transaction-row}`**: tanggal `{colors.muted}`, kolom **Kategori** (titik warna `color_code` + nama) dan kolom **Tipe** (`{type-chip}`) yang terpisah pada tampilan tabel, catatan satu baris, nominal `{typography.amount}` rata kanan dengan tanda +/−. Transaksi ber-nota menampilkan ikon nota 16px yang membuka Preview Nota.
- **`{receipt-group}`:** transaksi-transaksi yang menunjuk satu nota sama dikelompokkan menjadi satu grup. Kepala grup menampilkan satu checkbox untuk seluruh grup, tanggal nota, tombol lipat berlabel “Nota — ‹merchant› · ‹n› transaksi” (nama merchant dihilangkan bila kosong), total grup bertanda (positif memakai `{colors.primary}`, negatif memakai `{colors.ink}` — bukan merah), dan satu tombol ikon nota untuk membuka Preview Nota yang sama. Rincian item di dalam grup **terbuka secara default** dan dapat dilipat/dibuka dengan tombol kepala (`aria-expanded`).
- Baris di dalam `{receipt-group}` mempertahankan bentuk `{transaction-row}` penuh dengan Detail/Ubah/Hapus, tetapi tidak mempunyai checkbox sendiri dan tidak mempunyai ikon nota per baris; satu-satunya checkbox dan pintu preview nota adalah kepala grup.
- Mode pilih massal: checkbox muncul di kiri baris/grup; `{bulk-action-bar}` menempel di atas daftar (“‹n› dipilih · Unduh nota · Hapus”). Bila jumlah grup terpilih berbeda dari jumlah transaksi, bilah aksi juga menyebut jumlah transaksi. Unduhan selalu dihitung per nota berbeda: memilih satu grup berisi 8 transaksi menghasilkan label **“Unduh nota (1)”** dan satu berkas nota.
- Filter tipe dan periode memakai `{button-outline}` dan `{type-chip}` yang bisa dipilih.
- **Tabel:** urutan kolom checkbox | Tanggal | Kategori (titik warna + nama) | Tipe (`{type-chip}`) | Catatan | Nominal | Aksi. Kategori dan Tipe tidak digabung dalam satu kolom. Pada tampilan kartu di kontainer sempit, chip tipe tetap berdekatan dengan nama kategori.
- **Paginasi (gaya datatable, per grup nota):** halaman berisi grup nota, bukan baris transaksi lepas; satu grup tidak pernah dipotong oleh batas halaman dan selalu utuh pada satu halaman. Urutan grup mengikuti transaksi terbaru. Di bawah daftar: info rentang grup pada halaman berjalan beserta total grup dan total transaksi (`{typography.caption}` `{colors.muted}`, angka id-ID), pemilih "Baris per halaman" (25 / 50 / 100; bawaan 100), dan tombol pertama / sebelumnya / nomor halaman (dengan elipsis) / berikutnya / terakhir bergaya `{pagination-button}`; halaman aktif memakai `aria-current="page"`. Di kontainer sempit cukup sebelumnya, berikutnya, dan "Halaman 1 dari 12". Mengubah filter atau jumlah baris kembali ke halaman 1. Kartu ringkasan dihitung dari seluruh data (terfilter), bukan dari halaman yang tampil. Checkbox header memilih semua grup **di halaman ini**, dan pilihan dikosongkan saat halaman, filter, atau jumlah baris berubah. TODO: verifikasi — redaksi persis label total grup vs. total transaksi pada info paginasi perlu diselaraskan dengan implementasi.
- **Detail transaksi (panel geser, `{detail-panel}`):** klik pada baris (tabel maupun kartu) di bagian mana pun selain checkbox dan kolom Aksi membuka panel dari kanan. Kolom Aksi memiliki tombol **Detail** (ikon mata) di samping Ubah dan Hapus; tombol ini adalah jalur aksesibel untuk keyboard dan pembaca layar, sedangkan klik baris adalah kemudahan untuk mouse dan sentuh. Isi panel: eyebrow "DETAIL TRANSAKSI", tombol Tutup, `{type-chip}` dan nominal (`{typography.stat-value}`, tanda +/−, tanpa merah), lalu daftar Tanggal, Minggu, Kategori, Tipe, dan Catatan penuh. Jika transaksi punya nota, bagian **Nota** menampilkan pratinjau gambar dengan tombol "Perbesar" (membuka Preview Nota) dan "Unduh nota"; tanpa nota, bagian itu tidak tampil. Footer menempel di bawah: "Ubah transaksi" (`{button-primary}`) dan "Hapus transaksi" (`{button-danger}`). Panel menutup lewat tombol Tutup, klik scrim, atau Esc, lalu bergeser keluar ke kanan; fokus kembali ke pemicunya. Ia berperilaku sebagai dialog modal (`role="dialog"`, fokus dibatasi di dalam panel, scroll halaman dikunci). Selama panel atau dialog modal natif apa pun terbuka, toast tidak boleh dipicu (lihat `{app-dialog}`); hasil proses ditampilkan di dalam panel/dialog atau setelahnya tertutup. Gambar nota dalam panel menampilkan kerangka saat memuat dan pesan + **Coba lagi** bila gagal dimuat.
- **Latar halaman:** pembungkus halaman Transaksi tidak berlatar putih. Hanya kartu (ringkasan, filter, daftar) yang putih, dan berada langsung di atas latar aplikasi.

### Kategori

- **`{category-card}`**: swatch warna, nama, `{type-chip}`, `{toggle-switch}` berlabel "Bisa diubah" (On = `is_default: true`) atau "Terkunci" (Off).
- Saat terkunci, tombol Ubah dan Hapus nonaktif dan menampilkan tooltip: "Kategori terkunci. Aktifkan 'Bisa diubah' untuk mengedit atau menghapus."
- Kalimat konfirmasi saat mengubah nama/tipe: "Transaksi dengan kategori ini ikut diperbarui."
- Halaman mempunyai aksi **Tambah massal** di samping **+ Tambah Kategori**. Tiap tipe transaksi adalah satu seksi dengan chip tipe, deskripsi tipe, dan tautan "+ Tambah di ‹tipe›".
- Pilihan massal hanya mencakup kategori yang dapat diubah. Bilah pilih massalnya menawarkan "Pilih semua kategori yang bisa dihapus", hitungan terpilih, dan **Hapus terpilih**. Konfirmasi hapus massal mencantumkan nama kategori; kegagalan per kategori tetap tampil di dalam dialog untuk dicoba lagi.
- Dialog **Tambah kategori massal** berisi baris-baris nama/tipe/warna dengan tambah/hapus baris. Baris yang berhasil langsung tersimpan dan muncul di daftar; baris yang gagal tetap tertinggal dengan galatnya untuk diperbaiki (keberhasilan parsial bersifat eksplisit, bukan atomik).

### Anggaran

- **`{budget-card}`**: nama kategori, `{progress-bar}`, baris "Terpakai" dan "Batas" (label caption di atas angka `{typography.stat-value}`).
- Di bawah 100%: isi `{colors.primary}`. Melampaui 100%: bagian lebihnya `{colors.error}` dan muncul teks "Melebihi batas Rp …" — selalu disertai teks, bukan warna saja.
- Hanya kategori bertipe `EXPENSE` yang bisa dianggarkan, karena realisasi dihitung dari transaksi `EXPENSE` saja. Kategori yang sudah punya anggaran di bulan itu tidak muncul di pilihan "Tambah" dan diubah lewat tombol "Ubah" (backend meng-upsert per kategori dan bulan).
- Nominal batas harus lebih dari Rp 0 di UI, walau backend menerima 0.
- Backend mencocokkan anggaran dengan transaksi lewat **nama kategori** (tanpa huruf besar/kecil), bukan ID. Mengganti nama kategori yang punya anggaran bisa memutus kaitannya sampai ada penanganan khusus.
- Angka "Terpakai" dan "Batas" memakai `{typography.stat-value}` (700); bobot 500 `{typography.amount}` hanya untuk angka di tabel dan daftar.
- Pemilih periode Anggaran menerima input bulan yang dapat diketik (format `YYYY-MM`) di dalam `{period-switcher}`, selain tombol ‹ ›; tombol **+ Tetapkan Anggaran** nonaktif selama memuat, ketika ada galat muat, atau ketika belum ada kategori Expense. Pemakaian ditunjukkan juga sebagai teks persen terpakai.

### SPK Barang Tersier

- Form berada pada kartu **“Rencana pembelian”**: nama barang, harga, dan `{segmented-urgency}` 1–5 (label ujung: "Bisa ditunda" / "Mendesak"). Pemilih urgensi memakai radio native yang digayakan sebagai kotak chip 44px; label penuh urgensi terpilih tampil di bawah kelompok dan setiap radio mempunyai nama aksesibel lengkap.
- Aturan evaluasi berada dalam elemen `<details>` berjudul **“Aturan evaluasi”**: batas aman, skor berbobot, dan ambang putusan.
- Hasil: `{verdict-beli}` atau `{verdict-hold}` dengan kata putusan `{typography.display-lg}`, lalu empat `{score-row}` (Rasio harga vs free cashflow 35%, Rasio tabungan/investasi 25%, Urgensi 20%, Buffer sisa kas 20%) dan skor total S. Tiap indikator menampilkan skor mentah, bobot, poin tertimbang, dan detail; blok skor total memakai permukaan kanvas lembut.
- Bila terkena Hard Rule, daftar aturan yang terkena ditampilkan di bawah kata putusan dalam bahasa Indonesia di bawah judul **“Batas aman yang tidak terpenuhi”**; bila lolos, judul alasannya **“Alasan rekomendasi”**. Skor tetap ditampilkan sebagai informasi.
- Putusan hanya menampilkan satu kartu hasil per evaluasi; evaluasi baru menggantikan yang lama. Selama evaluasi ulang, hasil sebelumnya tetap terlihat dengan status proses terpisah, dan ringkasan hasil untuk pembaca layar hanya diperbarui setelah proses selesai.
- Ringkasan arus kas hasil evaluasi memakai daftar definisi dua kolom (Saldo Kas Total, Free Cashflow, Pemasukan/Pengeluaran/Investasi Bulan Ini, Hutang Aktif beserta persentasenya).

### Dashboard visual

- **Line graph (Recharts):** `type="monotone"`, `strokeWidth` 2.5, titik hanya saat hover. Empat seri: Total Income `{colors.chart-income}` (solid), Net Income `{colors.chart-net-income}` (putus-putus), Total Expenses `{colors.chart-expense}` (solid), Surplus/Defisit `{colors.chart-surplus}` (solid). Perbedaan gaya garis menjaga keterbacaan walau dua warna sama-sama hijau/gelap. Grid horizontal saja dengan `{colors.hairline}`; sumbu `{typography.caption}` `{colors.muted}`; legenda selalu tampil. Tick sumbu Y dalam juta dengan koma desimal id-ID (`9 jt`, `6,5 jt`).
- **Donut (Recharts):** irisan memakai `color_code` kategori, celah putih 2px antar irisan, legenda berisi nama + persen + nominal (jangan bergantung warna saja). Tengah donut: total pengeluaran periode.
- **Tooltip grafik:** `{colors.canvas}`, border `{colors.hairline-strong}`, radius 8px, `{typography.caption}`.
- **Pivot table:** header `{pivot-header}`; grup (INCOME, EXPENSE, INVESTMENT, DEBT_IN, DEBT_OUT) dengan `{pivot-group-row}`; baris kunci Surplus/Defisit dan Saldo dengan `{pivot-key-row}`; sel `{pivot-cell}` rata kanan; kolom Total dengan bobot 700. Pada lebar sempit, petunjuk kecil mengingatkan bahwa tabel dapat digeser ke samping.
- **Periode donut:** label periode donut diturunkan dari bulan data yang benar-benar dikembalikan; legenda kategori dapat digulir secara vertikal dan namanya membungkus tanpa memotong.
- **Profil pengguna (Dashboard):** kartu profil berjudul “Profil pengguna” tanpa istilah sinkronisasi lama; email boleh membungkus dan galat sinkronisasi tampil dengan tindakan **Coba Sinkronisasi Ulang**.

### OCR dan Preview Nota

- **Alur utama — Pisah struk per item:** `{dropzone}` ("Seret foto struk ke sini atau pilih file · JPG, PNG, WebP, maks 2 MB") → status memproses (kerangka abu `{colors.hairline}` + "Membaca struk…") → dialog `{receipt-split}` **“Pisah struk per item”**. USANG: alur lama “form terisi dari struk” dengan `{ocr-chip}` bukan lagi alur utama; dukungan draf OCR lama pada form transaksi bersifat kompatibilitas, bukan jalur yang ditawarkan setelah scan.
- Harga awal tiap item pada layar pisah adalah subtotal satu baris untuk seluruh kuantitas setelah diskon khusus barang bila tertera, bukan harga satuan dan bukan hasil membagi diskon/pajak tingkat struk. Selisih terhadap grand total diselesaikan pengguna secara eksplisit.
- Pada `{receipt-split}`, pengguna mengoreksi nama, nominal akhir, dan kategori tiap item; dapat menerapkan satu kategori ke beberapa item terpilih, menambah/menghapus baris, dan melihat **Total struk**, **Total item (‹n›)**, serta **Selisih**. Tombol **Simpan semua** hanya berhasil bila total item sama dengan total struk; seluruh item disimpan sekaligus atau tidak sama sekali, dan seluruhnya menaut ke foto nota yang sama.
- Galat unggah menyebut penyebab: "Ukuran file 3,4 MB. Maksimum 2 MB."
- **`{modal-card}` Preview Nota:** judul “Pratinjau nota — ‹merchant›” bila merchant terbaca; baris waktu hanya menampilkan timestamp nota (tanggal dan jam bila tersedia) tanpa kategori/harga transaksi pemicu. Bagian **Catatan** mencantumkan seluruh transaksi pada nota yang sama dalam format ‹item› — ‹kategori› — ‹harga›, termasuk item yang tersembunyi oleh filter daftar, dengan daftar yang dapat digulir lewat keyboard. Toolbar `{icon-circle-inactive}` berurutan: Perbesar, Perkecil, Atur ulang, Putar 90°, Buka di tab baru, Unduh nota. Latar area gambar `{colors.canvas-soft}`. Setiap tombol ikon punya label aksesibel dan tooltip.
- Unduh massal nota (`.zip`) ada di bilah aksi mode pilih massal dan selalu dihitung per nota berbeda (satu berkas per nota), bukan per transaksi.

### Keadaan umum

- **`{empty-state}`:** ilustrasi vektor datar 64px, satu kalimat, satu `{button-primary}`. Bila prasyarat belum ada (mis. belum ada kategori), keadaan kosong mengarahkan pengguna ke prasyarat itu terlebih dahulu (mis. tombol **Kelola kategori**) alih-alih menampilkan aksi yang tidak dapat dijalankan.
- **`{load-error}`:** galat muat memakai kartu seragam berisi pesan dan tombol **Coba lagi**; tidak boleh tampil sebagai keadaan kosong. Dialog yang gagal mempertahankan galatnya di dalam dialog (lihat `{app-dialog}`).
- **Impor/Ekspor CSV:** aksi yang sama dipakai di Dashboard dan Transaksi. Dialog impor memakai `{app-dialog}` dengan penjelasan header/format, pilihan berkas, status berhasil mint-lembut (termasuk kategori baru yang dibuat), dan alert di dalam dialog bila gagal; ekspor yang gagal membuka dialog yang sama agar galatnya terlihat. Tombol utilitasnya setinggi sentuh dan mengikuti pola tombol outline/primer yang berlaku.
- **`{toast}`:** kanan bawah di ≥ 768px (agar tidak menimpa sidebar di kiri), atas pada ponsel di bawah nav-bar; hilang dalam 4 detik, bisa ditutup. Kata kerja mengikuti tombol ("Transaksi disimpan"). Toast tidak dipicu saat dialog modal terbuka.
- **Landing (`/`):** band hijau `{auth-band}` dengan wordmark “Arus Tenang” dalam `{colors.lime-hero}` dan tagline “Arus kas pribadi, tanpa panik.”, diikuti tombol **Masuk** (`{button-primary}`) dan **Daftar** (`{button-outline}`). Tidak ada panel health/status backend atau konfigurasi di halaman ini.
- **`{auth-card}`:** Login dan Register memakai `{auth-band}` yang sama (bukan `{balance-band}` saldo) yang memuat wordmark (tulisan "Arus Tenang" dalam `{colors.lime-hero}`) dan tagline; kartu bertumpuk di atas band. Tombol "Masuk dengan Google" / "Daftar dengan Google" memakai `{button-outline}`, tombol email memakai `{button-primary}`. Judul halaman adalah “Masuk” / “Buat akun” tanpa eyebrow.
- Status implementasi dan log penyimpangan yang masih terbuka dicatat terpisah di `docs/design-status.md`.

## Interaksi dan Aksesibilitas

- **Fokus:** semua kontrol interaktif punya ring 2px `{colors.primary}` dengan offset 2px. Pada latar hijau ringnya putih.
- **Gerak:** hanya untuk menjelaskan perubahan, 150ms ease-out (hover, buka/tutup, toast). Satu gerak halaman: isi `{progress-bar}` tumbuh sekali saat dimuat. Panel detail transaksi bergeser dari kanan (200ms ease-out) dan menutup ke kanan; tanpa transisi bila `prefers-reduced-motion`. Hormati `prefers-reduced-motion`.
- **Warna bukan satu-satunya sinyal:** tipe transaksi (titik + label + tanda), anggaran terlampaui (teks), irisan donut (legenda).
- **Tabel:** `<th scope>` benar, kolom nominal rata kanan, dan pivot table dapat discroll dengan keyboard.
- **Ikon:** semua tombol ikon punya `aria-label` berbahasa Indonesia.
- **Kontras:** ikuti tabel kontras di atas; teks kecil di atas mint/lime memakai `{colors.forest}`.
- **Dialog top layer:** dialog modal natif tampil di top layer di atas halaman dan toast. Dialog bertumpuk kembali ke dialog di bawahnya saat tertutup; fokus tidak berpindah ke halaman di belakang top layer. Selama dialog apa pun terbuka, tidak ada toast baru yang dipicu — galat dan status proses tampil di dalam dialog yang bersangkutan, dan toast sukses hanya muncul setelah dialog terkait tertutup.
- **Lewati konten:** tautan “Lewati ke konten utama” adalah kontrol fokus pertama dalam kerangka aplikasi terproteksi dan memindahkan fokus ke area konten utama.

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
- Jangan memperpanjang `{balance-band}` saldo ke tubuh halaman atau memakainya sebagai latar kartu. Band kata merek `{auth-band}` hanya dipakai pada Login, Register, dan Landing.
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
| Band hijau | Pembuka setiap halaman editorial | Saldo hanya Dashboard; kata merek pada Login, Register, dan Landing | Aplikasi dipakai harian; band saldo di tiap halaman terlalu berat |
| `lime-hero` | Nama merek di headline | Nama merek di band kata merek halaman yang bersangkutan | Sama, satu kali per halaman |
| Merah | Validasi dan hapus | Ditambah anggaran terlampaui | Satu-satunya status keuangan yang harus langsung terlihat |
| Tabel perbandingan 5 kolom | Institusi, rating, rate, bonus, aksi | `{transaction-row}` dan pivot table Jan–Des | Konten aplikasi berbeda |
| `rate-card` | Tile perbandingan rate | `{budget-card}` | Struktur serupa: nama, bar, dua angka |
| `expert-tip-panel` | Saran editor | `{insight-panel}` Smart Insights | Peran serupa: panel lime berisi ringkasan dan stat |
| `award-ribbon`, `marquee-ribbon`, carousel produk | Dipakai | Tidak dipakai | Tidak ada padanan fungsi |
| Warna tipe transaksi, seri grafik, palet kategori | Tidak ada | Baru, diturunkan dari palet yang ada | Dibutuhkan 5 tipe, 4 seri garis, dan donut |
| Mode gelap | Tidak ada | 10 tema gelap pilihan pengguna | Personalisasi |
