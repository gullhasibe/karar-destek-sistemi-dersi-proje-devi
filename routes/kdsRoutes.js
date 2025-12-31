// routes/kdsRoutes.js
// ABC Araç Kiralama Karar Destek Sistemi - API Rotaları

const express = require('express');
const router = express.Router();
const db = require('../db');

// #############################################################
// 1. Performance Analysis (Segment Karşılaştırma ve Tablo Verileri)
// Uç Nokta: GET /api/kds/performans
// #############################################################
router.get('/performans', async (req, res) => {
    try {
        const query = `
            SELECT 
                A.arac_id,
                A.marka,
                A.model,
                A.segment,
                A.durum,
                A.gunluk_kiralama_ucreti,
                A.bakim_maliyeti AS toplam_bakim_maliyeti,
                COALESCE(SUM(DATEDIFF(K.iade_tarihi, K.kiralama_tarihi)), 0) AS toplam_kiralama_gunu,
                COALESCE(SUM(K.gelir), 0) AS toplam_gelir
            FROM Araclar A
            LEFT JOIN Kiralamalar K ON A.arac_id = K.arac_id
            GROUP BY A.arac_id, A.marka, A.model, A.segment, A.durum, A.gunluk_kiralama_ucreti, A.bakim_maliyeti
            ORDER BY toplam_gelir DESC;
        `;

        const [results] = await db.query(query);

        // KDS Metrik Hesaplaması ve Kritik Veri Tipi Düzeltmesi (String -> Number)
        const performansVerileri = results.map(arac => {
            // Veritabanından gelen string değerleri Sayı (Number) tipine çeviriyoruz:
            const gunlukUcret = parseFloat(arac.gunluk_kiralama_ucreti) || 0;
            const bakimMaliyeti = parseFloat(arac.toplam_bakim_maliyeti) || 0;
            const toplamGelir = parseFloat(arac.toplam_gelir) || 0;
            const kiralamaGunu = parseFloat(arac.toplam_kiralama_gunu) || 0;

            // 1. Doluluk Oranı (%)
            const dolulukOrani = (kiralamaGunu / 365 * 100);

            // 2. Ortalama Günlük Gelir (Kiralandığı gün bazında)
            const ortalamaGunlukGelir = kiralamaGunu > 0 ? (toplamGelir / kiralamaGunu) : 0;

            // 3. Net Kazanç (Toplam Gelir - Toplam Bakım Maliyeti)
            const netKazanc = toplamGelir - bakimMaliyeti;

            return {
                ...arac,
                // Düzeltilen Sayı değerlerini geri atıyoruz:
                gunluk_kiralama_ucreti: gunlukUcret,
                toplam_bakim_maliyeti: bakimMaliyeti,
                toplam_kiralama_gunu: kiralamaGunu,
                toplam_gelir: toplamGelir,

                // Hesaplanan metrikler
                doluluk_yuzdesi: parseFloat(dolulukOrani.toFixed(2)),
                ortalama_gunluk_gelir: parseFloat(ortalamaGunlukGelir.toFixed(2)),
                net_kazanc: parseFloat(netKazanc.toFixed(2))
            };
        });

        res.json(performansVerileri);

    } catch (error) {
        console.error('Performans Analizi Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası: Performans verileri alınamadı.' });
    }
});


// #############################################################
// 2. Fleet Status Tracking (Halka Grafik ve Özet Kartları)
// Uç Nokta: GET /api/kds/filo-durum
// #############################################################
router.get('/filo-durum', async (req, res) => {
    try {
        const query = `
            SELECT 
                arac_id,
                marka,
                model,
                segment,
                durum,
                bakim_maliyeti
            FROM Araclar
            ORDER BY durum DESC;
        `;

        const [results] = await db.query(query);

        // Duruma göre araçları grupla (Özet)
        const ozet = {
            kirada: results.filter(a => a.durum === 'kirada').length,
            bos: results.filter(a => a.durum === 'bos').length,
            bakim: results.filter(a => a.durum === 'bakim').length,
            toplam: results.length
        };

        res.json({
            ozet_durum: ozet,
            detayli_liste: results
        });

    } catch (error) {
        console.error('Filo Durum Analizi Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası: Filo durum verileri alınamadı.' });
    }
});


// #############################################################
// 3. Monthly Income and Rental Trend (Çizgi Grafik Trend Verisi)
// Uç Nokta: GET /api/kds/aylik-trend
// #############################################################
router.get('/aylik-trend', async (req, res) => {
    try {
        // Aylık Brüt Gelir ve Ortalama Kiralama Süresini Hesaplama
        const query = `
            SELECT
                MONTH(kiralama_tarihi) AS ay,
                SUM(gelir) AS aylik_brut_gelir,
                AVG(DATEDIFF(iade_tarihi, kiralama_tarihi)) AS ortalama_kiralama_suresi
            FROM Kiralamalar
            -- Örnek verilerin 2025 yılında olduğunu varsayarak filtreleme yapıldı
            WHERE YEAR(kiralama_tarihi) = 2025 
            GROUP BY ay
            ORDER BY ay ASC;
        `;

        const [results] = await db.query(query);

        // 12 aylık veriyi hazırlama, eksik ayları 0 ile doldurma
        const labels = Array.from({ length: 12 }, (_, i) => i + 1);
        const trendData = labels.map(ay => {
            const found = results.find(r => r.ay === ay) || {};

            // FIX: Gelen string değerleri sayıya çevir
            const gelir = parseFloat(found.aylik_brut_gelir || 0);
            const sure = parseFloat(found.ortalama_kiralama_suresi || 0);

            return {
                ay: ay,
                gelir: gelir.toFixed(2), // Frontend'e iki ondalıklı sayı olarak gönder
                sure: sure.toFixed(2)
            };
        });

        res.json(trendData);

    } catch (error) {
        console.error('Aylık Trend Analizi Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası: Aylık trend verileri alınamadı.' });
    }
});


// #############################################################
// 4. PRICE SIMULATION (Fiyat Simülasyonu) - SUNUCU HATASI DÜZELTİLDİ
// Uç Nokta: GET /api/kds/simulasyon
// #############################################################
router.get('/simulasyon', async (req, res) => {
    try {
        const { segment, yuzde } = req.query;

        if (!segment || !yuzde) {
            return res.status(400).json({ message: 'Segment ve yüzde parametreleri gereklidir.' });
        }

        const yuzdeDegisim = parseFloat(yuzde) / 100;

        // 1. Simülasyon verilerini çek: Kiralanan gün sayısı ve araçların mevcut günlük ücreti
        const query = `
            SELECT 
                A.arac_id,
                A.segment,
                A.gunluk_kiralama_ucreti,
                COALESCE(SUM(DATEDIFF(K.iade_tarihi, K.kiralama_tarihi)), 0) AS toplam_kiralama_gunu
            FROM Araclar A
            LEFT JOIN Kiralamalar K ON A.arac_id = K.arac_id
            GROUP BY A.arac_id, A.segment, A.gunluk_kiralama_ucreti;
        `;
        const [rentalData] = await db.query(query);

        let simuleEdilmisToplamGelir = 0;
        let mevcutHesaplananToplamGelir = 0; // Mevcut fiyatlara göre toplam gelir (Karşılaştırma temeli)

        // Simülasyon: Geçmiş kiralanma günlerinin yeni fiyattan ne kadar gelir getireceğini hesapla
        rentalData.forEach(arac => {
            const kiralamaGunu = parseFloat(arac.toplam_kiralama_gunu) || 0;
            const eskiGunlukUcret = parseFloat(arac.gunluk_kiralama_ucreti) || 0;

            // Mevcut fiyat üzerinden hesaplanan geliri bul
            const mevcutGelir = eskiGunlukUcret * kiralamaGunu;
            mevcutHesaplananToplamGelir += mevcutGelir;

            if (arac.segment === segment) {
                // Simüle edilen segment: Yeni ücreti hesapla
                const yeniGunlukUcret = eskiGunlukUcret * (1 + yuzdeDegisim);
                simuleEdilmisToplamGelir += (yeniGunlukUcret * kiralamaGunu);
            } else {
                // Diğer segmentler: Eski ücret üzerinden gelire ekle
                simuleEdilmisToplamGelir += mevcutGelir;
            }
        });

        const degisimMiktari = simuleEdilmisToplamGelir - mevcutHesaplananToplamGelir;

        // Kritik Koruma: Sıfıra bölme kontrolü
        const currentBase = mevcutHesaplananToplamGelir > 0 ? mevcutHesaplananToplamGelir : 1;
        const changePercentage = (mevcutHesaplananToplamGelir === 0) ? 0 : (degisimMiktari / mevcutHesaplananToplamGelir * 100);

        res.json({
            current_total_income: mevcutHesaplananToplamGelir.toFixed(2), // Mevcut fiyata göre hesaplanan eski gelir
            simulated_total_income: simuleEdilmisToplamGelir.toFixed(2),
            change_amount: degisimMiktari.toFixed(2),
            change_percentage: changePercentage.toFixed(2)
        });

    } catch (error) {
        // Hata durumunda konsola yazdır
        console.error('Simülasyon Hata Detayı:', error);
        res.status(500).json({ message: 'Sunucu hatası: Simülasyon verileri alınamadı.' });
    }
});


module.exports = router;