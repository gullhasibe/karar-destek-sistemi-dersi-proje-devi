// db.js

const mysql = require('mysql2/promise');
require('dotenv').config();

// MySQL bağlantı havuzu (pool) oluşturma
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, // .env dosyasında boş bırakıldıysa şifresiz bağlanır
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10, 
    queueLimit: 0
});

// Bağlantı durumunu test etme
// Bu blok, uygulamanın veritabanına erişim olmadan başlamamasını garanti eder.
pool.getConnection()
    .then(connection => {
        console.log('✅ MySQL Veritabanına Başarıyla Bağlanıldı!');
        connection.release(); // Bağlantıyı havuza geri bırak
    })
    .catch(err => {
        // Bağlantı hatası durumunda detaylı hata mesajını yazdır
        console.error('❌ KRİTİK VERİTABANI BAĞLANTI HATASI:', err.message);
        console.error('Lütfen .env dosyanızı ve MySQL sunucu durumunuzu kontrol edin.');
        process.exit(1); // Uygulamayı sonlandır (Bağlantı olmadan çalışmaya devam etme)
    });

// Bağlantı havuzunu (pool) diğer dosyalara (router'lara) erişim için dışa aktar
module.exports = pool;