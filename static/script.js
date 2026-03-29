let currentSymbol = null;
let currentPeriod = '1mo';
let currentChart = null;
let allCompanies = [];
let chartDataCache = null;

// DOM Elements
const companiesListEl = document.getElementById('companiesList');
const searchInput = document.getElementById('searchInput');
const compareSelect = document.getElementById('compareStock');
const stockTitle = document.getElementById('stockTitle');
const currentPriceBadge = document.getElementById('currentPriceBadge');
const metricsGrid = {
    high52: document.getElementById('high52'),
    low52: document.getElementById('low52'),
    avgClose: document.getElementById('avgClose'),
    volatility: document.getElementById('volatility')
};
const filterBtns = document.querySelectorAll('.filter-btn');
const predictBtn = document.getElementById('predictBtn');
const chartLoading = document.getElementById('chartLoading');
const toastEl = document.getElementById('toast');
const compareStats = document.getElementById('compareStats');
const correlationValue = document.getElementById('correlationValue');

// Theme colors for Chart.js
Chart.defaults.color = '#94a3b8';
Chart.defaults.font.family = 'Inter';

function showToast(message, isError = false) {
    toastEl.textContent = message;
    toastEl.style.borderLeft = `4px solid ${isError ? '#ef4444' : '#10b981'}`;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 3000);
}

// Initialize
async function init() {
    try {
        const res = await fetch('/api/companies');
        allCompanies = await res.json();
        
        renderCompanies(allCompanies);
        populateCompareSelect(allCompanies);
        
        if (allCompanies.length > 0) {
            selectCompany(allCompanies[0].symbol, allCompanies[0].name);
        }
    } catch (error) {
        showToast('Failed to load companies', true);
        companiesListEl.innerHTML = '<p style="color:red;text-align:center;">Failed to load data</p>';
    }
}

// Render the sidebar list
function renderCompanies(companies) {
    companiesListEl.innerHTML = '';
    companies.forEach(company => {
        const div = document.createElement('div');
        div.className = `company-item ${company.symbol === currentSymbol ? 'active' : ''}`;
        div.onclick = () => selectCompany(company.symbol, company.name);
        div.innerHTML = `
            <span class="symbol">${company.symbol}</span>
            <span class="name">${company.name}</span>
        `;
        companiesListEl.appendChild(div);
    });
}

function populateCompareSelect(companies) {
    compareSelect.innerHTML = '<option value="">Compare with...</option>';
    companies.forEach(c => {
        const option = document.createElement('option');
        option.value = c.symbol;
        option.textContent = `${c.symbol} - ${c.name}`;
        compareSelect.appendChild(option);
    });
}

// Search functionality
searchInput.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const filtered = allCompanies.filter(c => 
        c.symbol.toLowerCase().includes(term) || c.name.toLowerCase().includes(term)
    );
    renderCompanies(filtered);
});

// Period filter logic
filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        filterBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentPeriod = e.target.dataset.period;
        
        if (compareSelect.value) {
            fetchCompareData();
        } else {
            fetchStockData();
        }
    });
});

async function selectCompany(symbol, name) {
    currentSymbol = symbol;
    stockTitle.textContent = `${name} (${symbol})`;
    compareSelect.value = ''; // Reset compare
    compareStats.style.display = 'none';
    
    // Update active class in sidebar
    document.querySelectorAll('.company-item').forEach(el => {
        el.classList.toggle('active', el.querySelector('.symbol').textContent === symbol);
    });

    fetchStockData();
    fetchSummaryData();
}

async function fetchSummaryData() {
    try {
        const res = await fetch(`/api/summary/${currentSymbol}`);
        const data = await res.json();
        
        if(res.ok) {
            metricsGrid.high52.textContent = `$${data.high_52_week}`;
            metricsGrid.low52.textContent = `$${data.low_52_week}`;
            metricsGrid.avgClose.textContent = `$${data.average_close}`;
            metricsGrid.volatility.textContent = `${data.volatility_percentage}%`;
        }
    } catch (e) {
        console.error(e);
    }
}

async function fetchStockData() {
    chartLoading.style.display = 'flex';
    try {
        predictBtn.disabled = false;
        
        const res = await fetch(`/api/data/${currentSymbol}?period=${currentPeriod}`);
        const data = await res.json();
        
        if(res.ok && data.length > 0) {
            chartDataCache = data;
            const latest = data[data.length - 1];
            // Fix ID lookup issue if necessary, use document.querySelector
            const priceBadge = document.querySelector('.price-badge');
            priceBadge.textContent = `$${parseFloat(latest.close).toFixed(2)}`;
            
            const prev = data.length > 1 ? data[data.length - 2] : null;
            if(prev) {
                const change = latest.close - prev.close;
                priceBadge.style.color = change >= 0 ? 'var(--green)' : 'var(--red)';
            }
            
            renderChart(
                data.map(d => d.date), 
                [{
                    label: `${currentSymbol} Price`,
                    data: data.map(d => d.close),
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.1
                }]
            );
        }
    } catch (e) {
        showToast('Error loading chart data', true);
    } finally {
        chartLoading.style.display = 'none';
    }
}

compareSelect.addEventListener('change', () => {
    if (compareSelect.value) {
        fetchCompareData();
    } else {
        compareStats.style.display = 'none';
        fetchStockData();
    }
});

async function fetchCompareData() {
    const compareSymbol = compareSelect.value;
    if (!compareSymbol) return;
    
    chartLoading.style.display = 'flex';
    try {
        predictBtn.disabled = true; // Disable predict when comparing
        
        const res = await fetch(`/api/compare?symbol1=${currentSymbol}&symbol2=${compareSymbol}&period=${currentPeriod}`);
        const result = await res.json();
        
        if (res.ok) {
            const merged = result.data;
            compareStats.style.display = 'block';
            correlationValue.textContent = result.correlation;
            correlationValue.style.color = result.correlation > 0.5 ? 'var(--green)' : (result.correlation < -0.5 ? 'var(--red)' : '#fbbf24');
            
            renderChart(
                merged.map(d => d.date),
                [
                    {
                        label: currentSymbol,
                        data: merged.map(d => d[`close_${currentSymbol}`]),
                        borderColor: '#3b82f6',
                        backgroundColor: 'transparent',
                        tension: 0.1
                    },
                    {
                        label: compareSymbol,
                        data: merged.map(d => d[`close_${compareSymbol}`]),
                        borderColor: '#10b981',
                        backgroundColor: 'transparent',
                        tension: 0.1
                    }
                ]
            );
        } else {
            showToast('Could not compare these assets for the selected timeframe.', true);
        }
    } catch (e) {
        showToast('Error fetching comparison data', true);
    } finally {
        chartLoading.style.display = 'none';
    }
}

predictBtn.addEventListener('click', async () => {
    if(!currentSymbol) return;
    chartLoading.style.display = 'flex';
    predictBtn.disabled = true;
    try {
        const res = await fetch(`/api/predict/${currentSymbol}`);
        const data = await res.json();
        
        if (res.ok && chartDataCache) {
            // merge future predictions into the chart
            const labels = chartDataCache.map(d => d.date);
            const currentData = chartDataCache.map(d => d.close);
            
            // pad predictions to align properly
            const predictionData = new Array(labels.length - 1).fill(null);
            predictionData.push(currentData[currentData.length - 1]); // Connect last point
            
            data.predictions.forEach(p => {
                labels.push(p.date);
                predictionData.push(p.predicted_close);
            });
            
            renderChart(labels, [
                {
                    label: `${currentSymbol} Historical`,
                    data: currentData.concat(new Array(data.predictions.length).fill(null)),
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.1
                },
                {
                    label: `AI Prediction (Confidence: ${data.confidence_percentage}%)`,
                    data: predictionData,
                    borderColor: '#8b5cf6',
                    borderDash: [5, 5],
                    backgroundColor: 'transparent',
                    tension: 0.1
                }
            ]);
            
            showToast(`Prediction generated successfully. Model confidence: ${data.confidence_percentage}%`);
        }
    } catch (e) {
        showToast('Prediction failed', true);
        predictBtn.disabled = false;
    } finally {
        chartLoading.style.display = 'none';
    }
});

function renderChart(labels, datasets) {
    const ctx = document.getElementById('stockChart').getContext('2d');
    
    if (currentChart) {
        currentChart.destroy();
    }
    
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: datasets.map(ds => ({
                ...ds,
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 6,
                pointHitRadius: 10
            }))
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: { usePointStyle: true, boxWidth: 8 }
                },
                tooltip: {
                    backgroundColor: 'rgba(11, 15, 25, 0.9)',
                    titleColor: '#e2e8f0',
                    bodyColor: '#e2e8f0',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 12
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)', display: false },
                    ticks: { maxTicksLimit: 8 }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                }
            }
        }
    });
}

// Start app
init();
