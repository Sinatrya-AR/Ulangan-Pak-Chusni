# 🍱 Platform Data MBG – Makan Bergizi Gratis

Platform web untuk mencatat data pengambilan MBG (Makan Bergizi Gratis) setiap hari, dengan sinkronisasi otomatis ke Google Spreadsheet.

---

## ✨ Fitur

- **Form input** data pengambilan MBG harian (sekolah, jenjang, porsi, menu, penerima)
- **Tabel riwayat** dengan filter tanggal dan pencarian sekolah
- **Statistik ringkasan** (total entri, porsi hari ini, jumlah sekolah)
- **Export CSV** untuk analisis offline
- **Sinkronisasi Google Sheets** otomatis setiap kali data disimpan
- **Penyimpanan lokal** sebagai backup (file JSON)

---

## 🚀 Cara Menjalankan

### 1. Install dependencies

```bash
npm install
```

### 2. Konfigurasi environment

Salin file `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

### 3. Jalankan server

```bash
npm start
```

Buka browser di **http://localhost:3000**

> Tanpa konfigurasi Google Sheets, aplikasi tetap berjalan dan menyimpan data secara lokal.

---

## 📊 Konfigurasi Google Sheets (Opsional)

### Langkah 1: Buat Google Cloud Project

1. Buka [Google Cloud Console](https://console.cloud.google.com)
2. Buat project baru atau pilih yang sudah ada
3. Aktifkan **Google Sheets API** dan **Google Drive API**

### Langkah 2: Buat Service Account

1. Buka **IAM & Admin → Service Accounts**
2. Klik **Create Service Account**
3. Isi nama, klik **Create and Continue**
4. Klik **Done**
5. Klik service account yang baru dibuat
6. Tab **Keys → Add Key → Create new key → JSON**
7. Download file JSON

### Langkah 3: Isi file .env

Dari file JSON yang didownload, salin nilai berikut ke `.env`:

```env
GOOGLE_SERVICE_ACCOUNT_EMAIL=nama-akun@project-id.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

### Langkah 4: Setup Spreadsheet

Jalankan script setup untuk membuat spreadsheet secara otomatis:

```bash
node scripts/setup-spreadsheet.js
```

Script ini akan:
- Membuat spreadsheet baru dengan 3 sheet (Data MBG, Rekap Harian, Rekap Sekolah)
- Mengatur format header dan kolom
- Menampilkan `GOOGLE_SPREADSHEET_ID` yang perlu ditambahkan ke `.env`

### Langkah 5: Tambahkan Spreadsheet ID ke .env

```env
GOOGLE_SPREADSHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms
```

Restart server, dan data akan otomatis tersinkron ke Google Sheets.

---

## 📁 Struktur Spreadsheet

| Sheet | Isi |
|-------|-----|
| **Data MBG** | Semua data pengambilan (raw data) |
| **Rekap Harian** | Ringkasan per tanggal (total porsi, sekolah) |
| **Rekap Sekolah** | Ringkasan per sekolah (total pengambilan, porsi) |

---

## 🗂️ Struktur Proyek

```
mbg-platform/
├── server.js              # Server Express utama
├── services/
│   └── sheetsService.js   # Integrasi Google Sheets
├── scripts/
│   └── setup-spreadsheet.js  # Script setup spreadsheet
├── public/
│   ├── index.html         # Halaman utama
│   ├── style.css          # Styling
│   └── app.js             # JavaScript frontend
├── data/
│   └── mbg_data.json      # Penyimpanan data lokal
├── .env                   # Konfigurasi (buat dari .env.example)
└── package.json
```

---

## 🔌 API Endpoints

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/data` | Ambil semua data (query: `tanggal`, `sekolah`) |
| POST | `/api/data` | Tambah data baru |
| DELETE | `/api/data/:id` | Hapus data |
| GET | `/api/statistik` | Statistik ringkasan |
| POST | `/api/sync` | Sinkron semua data ke Google Sheets |
| GET | `/api/export/csv` | Export data ke CSV |
