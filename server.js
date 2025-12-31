// server.js

const express = require('express');
const dotenv = require('dotenv');
const path = require('path'); // Yeni eklenen modül: Dosya yollarını yönetmek için
// const cors = require('cors'); 

const kdsRoutes = require('./routes/kdsRoutes'); 
require('./db'); // db.js modülünü dahil et

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// **********************************************
// YENİ EKLENEN KISIM: Statik Dosya Sunumu
// Tarayıcıdan gelen istekleri (HTML, CSS, JS) public klasörüne yönlendirir.
app.use(express.static(path.join(__dirname, 'public'))); 
// **********************************************

// Middleware'ler
app.use(express.json()); // JSON formatındaki istek gövdelerini (body) ayrıştır
// app.use(cors()); // Frontend entegrasyonu için aktif edin

// API Yönlendirmesi
// /api/kds ile başlayan tüm istekler kdsRoutes tarafından işlenecek
app.use('/api/kds', kdsRoutes);

// Temel Test API Uç Noktası (Artık ana sayfa /public/index.html tarafından yönetilecek)
app.get('/', (req, res) => {
    // / isteği geldiğinde index.html dosyasını gönder.
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});


// Sunucuyu Başlatma
app.listen(PORT, () => {
    console.log(`🚀 Sunucu http://localhost:${PORT} adresinde çalışıyor...`);
    console.log(`🔥 Dashboard: http://localhost:${PORT}/`);
    console.log(`🔥 Performans API: http://localhost:${PORT}/api/kds/performans`);
    console.log(`🔥 Filo Durum API: http://localhost:${PORT}/api/kds/filo-durum`);
});