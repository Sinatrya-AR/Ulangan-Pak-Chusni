require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const sheetsService = require('./services/sheetsService');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Pastikan folder data ada
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dataFile = path.join(dataDir, 'mbg_data.json');
if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
}

// Helper: baca data lokal
function readLocalData() {
  try {
    const raw = fs.readFileSync(dataFile, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

// Helper: simpan data lokal
function saveLocalData(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

// ─── ROUTES ───────────────────────────────────────────────────────────────────

// GET semua data
app.get('/api/data', (req, res) => {
  try {
    const data = readLocalData();
    // Filter berdasarkan tanggal jika ada query
    const { tanggal, sekolah } = req.query;
    let filtered = data;
    if (tanggal) filtered = filtered.filter(d => d.tanggal === tanggal);
    if (sekolah) filtered = filtered.filter(d =>
      d.nama_sekolah.toLowerCase().includes(sekolah.toLowerCase())
    );
    res.json({ success: true, data: filtered.reverse() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET statistik ringkasan
app.get('/api/statistik', (req, res) => {
  try {
    const data = readLocalData();
    const today = new Date().toISOString().split('T')[0];

    const totalEntri = data.length;
    const hariIni = data.filter(d => d.tanggal === today).length;
    const totalPorsi = data.reduce((sum, d) => sum + (parseInt(d.jumlah_porsi) || 0), 0);
    const totalPorsiHariIni = data
      .filter(d => d.tanggal === today)
      .reduce((sum, d) => sum + (parseInt(d.jumlah_porsi) || 0), 0);

    // Sekolah unik
    const sekolahSet = new Set(data.map(d => d.nama_sekolah));

    res.json({
      success: true,
      statistik: {
        total_entri: totalEntri,
        entri_hari_ini: hariIni,
        total_porsi: totalPorsi,
        porsi_hari_ini: totalPorsiHariIni,
        jumlah_sekolah: sekolahSet.size
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST tambah data baru
app.post('/api/data', async (req, res) => {
  try {
    const {
      tanggal,
      nama_sekolah,
      jenjang,
      jumlah_siswa,
      jumlah_porsi,
      menu_makanan,
      nama_penerima,
      waktu_pengambilan,
      keterangan
    } = req.body;

    // Validasi field wajib
    if (!tanggal || !nama_sekolah || !jenjang || !jumlah_porsi || !nama_penerima) {
      return res.status(400).json({
        success: false,
        message: 'Field wajib: tanggal, nama_sekolah, jenjang, jumlah_porsi, nama_penerima'
      });
    }

    const newEntry = {
      id: uuidv4(),
      tanggal,
      nama_sekolah,
      jenjang,
      jumlah_siswa: parseInt(jumlah_siswa) || 0,
      jumlah_porsi: parseInt(jumlah_porsi) || 0,
      menu_makanan: menu_makanan || '-',
      nama_penerima,
      waktu_pengambilan: waktu_pengambilan || new Date().toLocaleTimeString('id-ID'),
      keterangan: keterangan || '-',
      created_at: new Date().toISOString()
    };

    // Simpan ke lokal
    const data = readLocalData();
    data.push(newEntry);
    saveLocalData(data);

    // Sinkron ke Google Sheets (jika dikonfigurasi)
    let sheetsStatus = 'tidak dikonfigurasi';
    if (process.env.GOOGLE_SPREADSHEET_ID && process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL) {
      try {
        await sheetsService.appendRow(newEntry);
        sheetsStatus = 'berhasil disinkron';
      } catch (sheetsErr) {
        sheetsStatus = `gagal: ${sheetsErr.message}`;
        console.error('Google Sheets error:', sheetsErr.message);
      }
    }

    res.json({
      success: true,
      message: 'Data berhasil disimpan',
      data: newEntry,
      sheets_status: sheetsStatus
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE hapus data
app.delete('/api/data/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = readLocalData();
    const index = data.findIndex(d => d.id === id);

    if (index === -1) {
      return res.status(404).json({ success: false, message: 'Data tidak ditemukan' });
    }

    data.splice(index, 1);
    saveLocalData(data);

    res.json({ success: true, message: 'Data berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST sinkron semua data ke Google Sheets
app.post('/api/sync', async (req, res) => {
  try {
    if (!process.env.GOOGLE_SPREADSHEET_ID || !process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL) {
      return res.status(400).json({
        success: false,
        message: 'Google Sheets belum dikonfigurasi. Isi file .env terlebih dahulu.'
      });
    }

    const data = readLocalData();
    await sheetsService.syncAllData(data);

    res.json({
      success: true,
      message: `Berhasil sinkron ${data.length} data ke Google Sheets`
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET export CSV
app.get('/api/export/csv', (req, res) => {
  try {
    const data = readLocalData();
    const headers = [
      'ID', 'Tanggal', 'Nama Sekolah', 'Jenjang', 'Jumlah Siswa',
      'Jumlah Porsi', 'Menu Makanan', 'Nama Penerima',
      'Waktu Pengambilan', 'Keterangan', 'Dibuat Pada'
    ];

    const rows = data.map(d => [
      d.id, d.tanggal, d.nama_sekolah, d.jenjang, d.jumlah_siswa,
      d.jumlah_porsi, d.menu_makanan, d.nama_penerima,
      d.waktu_pengambilan, d.keterangan, d.created_at
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="data_mbg_${new Date().toISOString().split('T')[0]}.csv"`);
    res.send('\uFEFF' + csv); // BOM untuk Excel
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Serve halaman utama
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🍱 Platform MBG berjalan di http://localhost:${PORT}`);
  console.log(`📊 Google Sheets: ${process.env.GOOGLE_SPREADSHEET_ID ? '✅ Dikonfigurasi' : '⚠️  Belum dikonfigurasi'}\n`);
});
