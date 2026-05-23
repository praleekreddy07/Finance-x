const API_BASE = 'http://localhost:8000/api';
let mainChartInstance = null;
let predictionChartInstance = null;

// DOM Elements
const tickerInput = document.getElementById('tickerInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const predictBtn = document.getElementById('predictBtn');
const currentPriceEl = document.getElementById('currentPrice');
const startPriceEl = document.getElementById('startPrice');
const priceTrendEl = document.getElementById('priceTrend');
const overallTrendEl = document.getElementById('overallTrend');
const predictionResultEl = document.getElementById('predictionResult');
const predictionChartPanel = document.getElementById('predictionChartPanel');

// Chart global defaults
Chart.defaults.color = '#94a3b8';
Chart.defaults.font.family = "'Outfit', sans-serif";

async function fetchStockData(ticker) {
    try {
        const response = await fetch(`${API_BASE}/stock?ticker=${ticker}`);
        if (!response.ok) throw new Error('Data not found');
        return await response.json();
    } catch (error) {
        console.error(error);
        alert('Error fetching data for ticker: ' + ticker);
        return null;
    }
}

async function fetchPrediction(ticker) {
    try {
        const response = await fetch(`${API_BASE}/predict?ticker=${ticker}`);
        if (!response.ok) throw new Error('Prediction failed');
        return await response.json();
    } catch (error) {
        console.error(error);
        alert('Error running prediction model');
        return null;
    }
}

function updateKPIs(data) {
    const { current_price, start_price, percent_change, trend } = data.analysis;
    
    currentPriceEl.innerText = `$${current_price.toFixed(2)}`;
    startPriceEl.innerText = `$${start_price.toFixed(2)}`;
    
    const isPositive = percent_change >= 0;
    priceTrendEl.innerText = `${isPositive ? '+' : ''}${percent_change.toFixed(2)}%`;
    priceTrendEl.className = `trend ${isPositive ? 'positive' : 'negative'}`;
    
    overallTrendEl.innerText = trend;
}

function renderMainChart(data) {
    const ctx = document.getElementById('mainChart').getContext('2d');
    
    if (mainChartInstance) {
        mainChartInstance.destroy();
    }

    mainChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.dates,
            datasets: [
                {
                    label: 'Close Price',
                    data: data.prices,
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHitRadius: 10
                },
                {
                    label: 'SMA 20',
                    data: data.sma20,
                    borderColor: '#8b5cf6',
                    borderWidth: 1.5,
                    borderDash: [5, 5],
                    tension: 0.4,
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: 'SMA 50',
                    data: data.sma50,
                    borderColor: '#10b981',
                    borderWidth: 1.5,
                    borderDash: [5, 5],
                    tension: 0.4,
                    pointRadius: 0,
                    fill: false
                }
            ]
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
                    labels: { usePointStyle: true }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#cbd5e1',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 10
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { maxTicksLimit: 10 }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    beginAtZero: false
                }
            }
        }
    });
}

function renderPredictionChart(data) {
    const ctx = document.getElementById('predictionChart').getContext('2d');
    predictionChartPanel.style.display = 'block';

    if (predictionChartInstance) {
        predictionChartInstance.destroy();
    }

    const allDates = [...data.context_dates, ...data.future_dates];
    // Fill historical data with nulls for the future part, and future data with nulls for the historical part
    const historicalPrices = [...data.context_prices, ...Array(data.future_dates.length).fill(null)];
    const futurePrices = [...Array(data.context_dates.length - 1).fill(null), data.context_prices[data.context_prices.length - 1], ...data.predictions];

    predictionChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: allDates,
            datasets: [
                {
                    label: 'Historical Close',
                    data: historicalPrices,
                    borderColor: '#94a3b8',
                    borderWidth: 2,
                    tension: 0.1,
                    pointRadius: 0
                },
                {
                    label: 'AI Forecast (Linear Reg)',
                    data: futurePrices,
                    borderColor: '#f59e0b',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    tension: 0.1,
                    fill: true,
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top' },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { maxTicksLimit: 10 }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                }
            }
        }
    });
}

async function analyze() {
    const ticker = tickerInput.value.trim().toUpperCase();
    if (!ticker) return;
    
    analyzeBtn.innerText = 'Loading...';
    analyzeBtn.disabled = true;
    predictionChartPanel.style.display = 'none';
    predictionResultEl.style.display = 'none';

    const data = await fetchStockData(ticker);
    if (data) {
        updateKPIs(data);
        renderMainChart(data);
    }

    analyzeBtn.innerText = 'Analyze';
    analyzeBtn.disabled = false;
}

async function runPrediction() {
    const ticker = tickerInput.value.trim().toUpperCase();
    if (!ticker) return;

    predictBtn.style.display = 'none';
    predictionResultEl.style.display = 'block';
    predictionResultEl.innerHTML = '<span class="gradient-text">Running model...</span>';

    const data = await fetchPrediction(ticker);
    if (data) {
        const lastPred = data.predictions[data.predictions.length - 1];
        predictionResultEl.innerHTML = `Target (30d): <span style="color:#10b981; font-weight:bold">$${lastPred.toFixed(2)}</span>`;
        renderPredictionChart(data);
    } else {
        predictBtn.style.display = 'block';
        predictionResultEl.style.display = 'none';
    }
}

// Event Listeners
analyzeBtn.addEventListener('click', analyze);
tickerInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') analyze();
});
predictBtn.addEventListener('click', runPrediction);

// Initial Load
analyze();
