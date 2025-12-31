// public/script.js
// ABC Araç Kiralama Karar Destek Sistemi Frontend Script

const API_BASE_URL = 'http://localhost:3000/api/kds';

// Chart.js chart references
let statusDistributionChartInstance = null;
let segmentComparisonChartInstance = null;
let monthlyTrendChartInstance = null;
let performanceRadarChartInstance = null;
let simulationChartInstance = null;

let allVehiclePerformanceData = [];

// ===================================================
// A. CORE UPDATE AND DRAWING FUNCTIONS
// ===================================================

function updateSummaryCards(ozetData) {
    document.getElementById('total-vehicles-count').textContent = ozetData.toplam || '0';
    document.getElementById('in-rental-count').textContent = ozetData.kirada || '0';
    document.getElementById('idle-count').textContent = ozetData.bos || '0';
    document.getElementById('maintenance-count').textContent = ozetData.bakim || '0';
}

/**
 * Boş Grafik Durumu Kontrolü ve Grafik Çizimi
 */
function checkAndDrawChart(hasData, chartId, drawFn, data) {
    const canvas = document.getElementById(chartId);
    const noDataMessage = document.getElementById(`${chartId.replace('Chart', '')}-no-data`);
    
    canvas.style.display = 'block';
    if (noDataMessage) noDataMessage.classList.add('hidden');

    if (hasData) {
        drawFn(data);
    } else {
        const instance = window[`${chartId}Instance`];
        if (instance) instance.destroy();
        
        canvas.style.display = 'none';
        if (noDataMessage) noDataMessage.classList.remove('hidden');
    }
}


/**
 * Grafik 2: Filo Durum Dağılımı (Halka Grafiği)
 */
function drawStatusDistributionChart(ozetData) {
    const ctx = document.getElementById('statusDistributionChart').getContext('2d');
    if (statusDistributionChartInstance) statusDistributionChartInstance.destroy();

    const data = [ozetData.kirada, ozetData.bos, ozetData.bakim];
    const labels = [`Kirada (${ozetData.kirada})`, `Boşta (${ozetData.bos})`, `Bakımda (${ozetData.bakim})`];

    statusDistributionChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                backgroundColor: ['#dc3545', '#28a745', '#ffc107'],
                data: data,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } }
        }
    });
}

/**
 * Grafik 3: Aylık Gelir Trendi ve Ortalama Kiralama Süresi (Çizgi Grafiği)
 */
function drawMonthlyTrendChart(trendData) {
    const ctx = document.getElementById('monthlyTrendChart').getContext('2d');
    if (monthlyTrendChartInstance) monthlyTrendChartInstance.destroy();
    
    const ayIsimleri = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    const trendMap = new Map(trendData.map(d => [d.ay, d]));
    
    const labels = ayIsimleri;
    const gelirData = Array.from({ length: 12 }, (_, i) => parseFloat(trendMap.get(i + 1)?.gelir || 0));
    const sureData = Array.from({ length: 12 }, (_, i) => parseFloat(trendMap.get(i + 1)?.sure || 0));

    monthlyTrendChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Aylık Brüt Gelir (TL)',
                    borderColor: '#0056b3',
                    backgroundColor: 'rgba(0, 86, 179, 0.1)',
                    data: gelirData,
                    yAxisID: 'y1',
                    fill: true,
                    tension: 0.3
                },
                {
                    label: 'Ortalama Kiralama Süresi (Gün)',
                    borderColor: '#ffc107',
                    backgroundColor: 'transparent',
                    data: sureData,
                    yAxisID: 'y2',
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: { display: true, text: 'Gelir (TL)' },
                    min: 0
                },
                y2: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    title: { display: true, text: 'Ort. Süre (Gün)' },
                    min: 0
                }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        title: (items) => ayIsimleri[items[0].dataIndex],
                        label: (context) => {
                            const value = context.parsed.y.toFixed(2);
                            if (context.datasetIndex === 0) {
                                return `Gelir: ${value} TL`;
                            } else {
                                return `Süre: ${value} Gün`;
                            }
                        }
                    }
                }
            }
        }
    });
}

/**
 * Grafik 1: Segment Bazında Gelir ve Kiralanma Sıklığı (Çubuk Grafiği - Karşılaştırma)
 */
function drawSegmentComparisonChart(perfData) {
    const ctx = document.getElementById('segmentComparisonChart').getContext('2d');
    if (segmentComparisonChartInstance) segmentComparisonChartInstance.destroy();

    const segmentSummary = perfData.reduce((acc, arac) => {
        const segment = arac.segment;
        acc[segment] = acc[segment] || { totalGelir: 0, totalKiralama: 0 };
        acc[segment].totalGelir += arac.toplam_gelir;
        acc[segment].totalKiralama += arac.toplam_kiralama_gunu;
        return acc;
    }, {});

    const labels = Object.keys(segmentSummary);
    const gelirData = labels.map(s => segmentSummary[s].totalGelir);
    const kiralamaData = labels.map(s => segmentSummary[s].totalKiralama);

    segmentComparisonChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Toplam Gelir (TL)',
                    backgroundColor: '#007bff', 
                    data: gelirData,
                    yAxisID: 'y1'
                },
                {
                    label: 'Toplam Kiralama Süresi (Gün)', 
                    backgroundColor: '#28a745', 
                    data: kiralamaData,
                    yAxisID: 'y2'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: { display: true, text: 'Toplam Gelir (TL)' },
                    min: 0
                },
                y2: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    title: { display: true, text: 'Kiralama Günü' },
                    min: 0
                }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const value = context.parsed.y.toFixed(2);
                            if (context.datasetIndex === 0) {
                                return `Gelir: ${value} TL`;
                            } else {
                                return `Kiralama Süresi: ${value} Gün`;
                            }
                        }
                    }
                }
            }
        }
    });
}

/**
 * Grafik 4: Araç Performans Karnesi (Radar Grafiği)
 */
function drawPerformanceRadarChart(selectedVehicle) {
    const ctx = document.getElementById('performanceRadarChart').getContext('2d');
    if (performanceRadarChartInstance) performanceRadarChartInstance.destroy();

    const maxGelir = Math.max(...allVehiclePerformanceData.map(v => v.ortalama_gunluk_gelir));
    const maxDoluluk = 100; 
    const maxMaliyet = Math.max(...allVehiclePerformanceData.map(v => v.toplam_bakim_maliyeti));
    
    const normalizedData = [
        (selectedVehicle.ortalama_gunluk_gelir / maxGelir) * 100, 
        (selectedVehicle.doluluk_yuzdesi / maxDoluluk) * 100,     
        maxMaliyet > 0 ? (1 - (selectedVehicle.toplam_bakim_maliyeti / maxMaliyet)) * 100 : 100 
    ];
    
    const chartData = normalizedData.map(d => Math.min(Math.max(d, 0), 100));


    performanceRadarChartInstance = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: ['Ort. Günlük Gelir', 'Doluluk Oranı (%)', 'Bakım Maliyeti (Ters KPI)'],
            datasets: [{
                label: `${selectedVehicle.marka} ${selectedVehicle.model} KPI Karnesi`,
                data: chartData,
                backgroundColor: 'rgba(253, 126, 20, 0.4)', 
                borderColor: '#ffc107', 
                pointBackgroundColor: '#ffc107',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: '#ffc107'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            elements: { line: { borderWidth: 3 } },
            scales: {
                r: {
                    angleLines: { display: true },
                    suggestedMin: 0,
                    suggestedMax: 100,
                    pointLabels: { font: { size: 14 } },
                    ticks: { beginAtZero: true, stepSize: 25 }
                }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.label;
                            if (label === 'Ort. Günlük Gelir') {
                                return `Ort. Gelir: ${selectedVehicle.ortalama_gunluk_gelir.toFixed(2)} TL`;
                            } else if (label === 'Doluluk Oranı (%)') {
                                return `Doluluk: ${selectedVehicle.doluluk_yuzdesi.toFixed(2)} %`;
                            } else if (label === 'Bakım Maliyeti (Ters KPI)') {
                                return `Toplam Maliyet: ${selectedVehicle.toplam_bakim_maliyeti.toFixed(2)} TL`;
                            }
                            return `${label}: ${context.parsed.r.toFixed(2)} puan`;
                        }
                    }
                }
            }
        }
    });
}

/**
 * Grafik 5: Simülasyon Sonucu Çubuk Grafiği
 */
function drawSimulationChart(currentIncome, simulatedIncome) {
    const ctx = document.getElementById('simulationChart').getContext('2d');
    if (simulationChartInstance) simulationChartInstance.destroy();

    simulationChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Mevcut Toplam Gelir (TL)', 'Simüle Edilmiş Gelir (TL)'],
            datasets: [{
                label: 'Toplam Gelir',
                data: [parseFloat(currentIncome), parseFloat(simulatedIncome)],
                backgroundColor: ['#007bff', '#4169e1'], // Mavi ve Lacivert
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    title: { display: true, text: 'Gelir (TL)' }
                }
            },
            plugins: { legend: { display: false } }
        }
    });
}


/**
 * Tabloyu Verilerle Doldurur ve Filtreleme İşlemini Yapar
 */
function populatePerformanceTable(performansVerileri, filterStatus = 'all') {
    const tbody = document.getElementById('performanceTable').querySelector('tbody');
    tbody.innerHTML = ''; 
    
    if (!Array.isArray(performansVerileri) || performansVerileri.length === 0) {
         const row = tbody.insertRow();
         row.innerHTML = `<td colspan="9">Gösterilecek araç verisi bulunamadı.</td>`;
         return;
    }

    const filteredData = performansVerileri.filter(arac => 
        filterStatus === 'all' || arac.durum === filterStatus
    );

    if (filteredData.length === 0) {
         const row = tbody.insertRow();
         row.innerHTML = `<td colspan="9">Seçilen kritere uygun araç bulunamadı.</td>`;
         return;
    }

    filteredData.forEach(arac => {
        const row = tbody.insertRow();
        
        let durumClass = '';
        if (arac.durum === 'kirada') { durumClass = 'status-kirada'; } 
        else if (arac.durum === 'bakim') { durumClass = 'status-bakim'; } 
        else { durumClass = 'status-bos'; } 

        row.innerHTML = `
            <td>${arac.arac_id}</td>
            <td>${arac.marka} ${arac.model}</td>
            <td>${arac.segment}</td>
            <td class="${durumClass}">${arac.durum.toUpperCase()}</td>
            <td>${arac.gunluk_kiralama_ucreti.toFixed(2)} TL</td>
            <td>${arac.toplam_gelir.toFixed(2)} TL</td>
            <td>${arac.toplam_kiralama_gunu} Gün</td>
            <td>${arac.doluluk_yuzdesi.toFixed(2)}%</td>
            <td>${arac.net_kazanc.toFixed(2)} TL</td>
        `;
    });
}


/**
 * Navigasyon Mantığı: Menü seçimlerine göre görünümü değiştirir.
 */
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');
    
    const initialHash = window.location.hash.substring(1) || 'genel';
    showView(initialHash);
    
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetViewId = e.currentTarget.getAttribute('data-view');
            
            showView(targetViewId);
            window.location.hash = targetViewId;
        });
    });
}

/**
 * Belirli bir görünümü gösterir ve menü durumunu ayarlar.
 */
function showView(viewId) {
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');

    // Menü aktif durumunu güncelle
    navItems.forEach(nav => {
        nav.classList.remove('active');
        if (nav.getAttribute('data-view') === viewId) {
            nav.classList.add('active');
        }
    });

    // Görünümü değiştir
    views.forEach(view => view.classList.add('hidden'));
    const targetView = document.getElementById(viewId);
    if (targetView) {
        targetView.classList.remove('hidden');

        // Tablo görünümüne geçişte filtrelemeyi tetikle
        if (viewId === 'filo') {
            const allBtn = document.getElementById('filter-all');
            document.querySelectorAll('#filo .filter-btn').forEach(btn => btn.classList.remove('active'));
            allBtn.classList.add('active');
            populatePerformanceTable(allVehiclePerformanceData, 'all');
        }
    }
}

function setupVehicleSelector(perfData) {
    const selector = document.getElementById('vehicleSelector');
    selector.innerHTML = '<option value="">-- Bir Araç Seçin (KPI Karnesi) --</option>'; 
    
    const sortedPerfData = [...perfData].sort((a, b) => a.marka.localeCompare(b.marka));

    sortedPerfData.forEach(arac => {
        const option = document.createElement('option');
        option.value = arac.arac_id;
        option.textContent = `${arac.marka} ${arac.model} (ID: ${arac.arac_id})`;
        selector.appendChild(option);
    });

    selector.addEventListener('change', (e) => {
        const selectedId = parseInt(e.target.value);
        const selectedVehicle = allVehiclePerformanceData.find(v => v.arac_id === selectedId);
        
        if (selectedVehicle) {
            drawPerformanceRadarChart(selectedVehicle);
        } else if (performanceRadarChartInstance) {
            performanceRadarChartInstance.destroy(); 
        }
    });
    
    if (sortedPerfData.length > 0) {
        selector.value = sortedPerfData[0].arac_id;
        drawPerformanceRadarChart(sortedPerfData[0]);
    }
}

/**
 * Simülasyon mantığını yönetir
 */
function setupSimulation() {
    const btn = document.getElementById('runSimulationBtn');
    const segmentSelect = document.getElementById('simSegment');
    const percentageInput = document.getElementById('simPercentage');
    const resultDiv = document.getElementById('simResult');
    const messageP = document.getElementById('simMessage');

    btn.addEventListener('click', async () => {
        const segment = segmentSelect.value;
        const percentage = percentageInput.value;

        if (!percentage || isNaN(parseFloat(percentage))) {
            messageP.innerHTML = 'Lütfen geçerli bir yüzde değişim miktarı girin.';
            return;
        }

        btn.disabled = true;
        messageP.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Simülasyon çalıştırılıyor...`;

        try {
            const response = await fetch(`${API_BASE_URL}/simulasyon?segment=${segment}&yuzde=${percentage}`);
            const data = await response.json();

            btn.disabled = false;

            if (response.ok && data.simulated_total_income) {
                const isIncrease = parseFloat(data.change_amount) >= 0;
                const changeColor = isIncrease ? '#28a745' : '#dc3545';
                const action = parseFloat(percentage) >= 0 ? 'artırmak' : 'azaltmak';

                let message = `
                    <p>
                        <strong>${segment}</strong> segmenti fiyatını %${Math.abs(parseFloat(percentage))} ${action} simülasyonu:
                    </p>
                    <ul>
                        <li>Mevcut Tahmini Toplam Gelir: ${data.current_total_income} TL</li>
                        <li>Yeni Tahmini Toplam Gelir: <strong>${data.simulated_total_income} TL</strong></li>
                        <li>Fark: <span style="color: ${changeColor}; font-weight: bold;">${data.change_amount} TL (${data.change_percentage}%)</span></li>
                    </ul>
                `;
                messageP.innerHTML = message;

                // Grafiği çiz
                drawSimulationChart(data.current_total_income, data.simulated_total_income);
            } else {
                messageP.innerHTML = `Hata: ${data.message || 'Simülasyon sonucu alınamadı.'}`;
            }

        } catch (error) {
            btn.disabled = false;
            messageP.innerHTML = 'Kritik sunucu hatası oluştu.';
            console.error('Simülasyon hatası:', error);
        }
    });
}


function setupFilterListeners() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    
    filterButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const filterValue = e.target.getAttribute('data-filter');
            
            filterButtons.forEach(btn => btn.classList.remove('active'));
            e.target.classList.add('active');
            
            populatePerformanceTable(allVehiclePerformanceData, filterValue);
        });
    });
}


// ===================================================
// B. MAIN DATA LOADING FUNCTION
// ===================================================

async function loadKdsData() {
    try {
        const [statusResponse, perfResponse, trendResponse] = await Promise.all([
            fetch(`${API_BASE_URL}/filo-durum`),
            fetch(`${API_BASE_URL}/performans`),
            fetch(`${API_BASE_URL}/aylik-trend`)
        ]);

        const statusData = await statusResponse.json();
        const perfData = await perfResponse.json();
        const trendData = await trendResponse.json();

        if (statusResponse.ok && perfResponse.ok && trendResponse.ok) {
            
            allVehiclePerformanceData = perfData;

            updateSummaryCards(statusData.ozet_durum);
            drawStatusDistributionChart(statusData.ozet_durum); 
            
            // Boş Veri Kontrolü ve Çizimi: Aylık Trend
            const hasTrendData = trendData.some(d => parseFloat(d.gelir) > 0);
            checkAndDrawChart(hasTrendData, 'monthlyTrendChart', drawMonthlyTrendChart, trendData); 

            // Boş Veri Kontrolü ve Çizimi: Segment Performansı
            const hasSegmentData = perfData.some(d => d.toplam_gelir > 0);
            checkAndDrawChart(hasSegmentData, 'segmentComparisonChart', drawSegmentComparisonChart, perfData);
            
            setupVehicleSelector(perfData); 
            
            setupFilterListeners();
            populatePerformanceTable(perfData, 'all'); 
            
            setupSimulation(); 
            setupNavigation();
            
        } else {
            console.error('API Veri Çekme Hatası:', statusData.message || perfData.message || trendData.message);
             populatePerformanceTable([], 'all');
        }

    } catch (error) {
        console.error('KDS Verisi Yüklenirken Kritik Hata Oluştu:', error);
             populatePerformanceTable([], 'all');
    }
}

// Start data loading when the page is loaded
window.onload = loadKdsData;