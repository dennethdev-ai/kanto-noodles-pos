document.addEventListener('DOMContentLoaded', () => {
    
    // ==========================================
    // 1. MOCK DATA (Replace with real data later)
    // ==========================================
    
    // Fake Transactions for the Table
    const transactions = [
        { date: 'Oct 24, 2023 - 10:30 AM', id: '#1048', items: '2x Pork Mami, 1x Coke', method: 'cash', total: 250.00 },
        { date: 'Oct 24, 2023 - 11:15 AM', id: '#1049', items: '1x Beef Mami, 1x Lumpia', method: 'gcash', total: 170.00 },
        { date: 'Oct 23, 2023 - 06:45 PM', id: '#1047', items: '3x Pancit Canton', method: 'maya', total: 285.00 },
        { date: 'Oct 23, 2023 - 12:20 PM', id: '#1046', items: '1x Batchoy, 1x Fried Rice', method: 'cash', total: 135.00 },
        { date: 'Oct 22, 2023 - 07:10 PM', id: '#1045', items: '2x Lomi, 2x Water', method: 'cash', total: 250.00 }
    ];

    
    const weekData = {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        data: [1200, 1900, 1500, 2200, 2800, 3500, 3100]
    };

    const monthData = {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        data: [8500, 11200, 9500, 14000]
    };

    // ==========================================
    // 2. RENDER TRANSACTION TABLE
    // ==========================================
    const tableBody = document.getElementById('transactionList');
    let totalSales = 0;

    transactions.forEach(t => {
        totalSales += t.total;
        const row = document.createElement('tr');
        
        // Format Payment Badge
        let badgeClass = 'badge-cash';
        if (t.method === 'gcash') badgeClass = 'badge-gcash';
        if (t.method === 'maya') badgeClass = 'badge-maya';

        row.innerHTML = `
            <td>${t.date}</td>
            <td><strong>${t.id}</strong></td>
            <td>${t.items}</td>
            <td><span class="badge ${badgeClass}">${t.method.toUpperCase()}</span></td>
            <td><strong>₱${t.total.toFixed(2)}</strong></td>
        `;
        tableBody.appendChild(row);
    });

    // Update Summary Cards
    document.getElementById('totalSales').innerText = `₱${totalSales.toFixed(2)}`;
    document.getElementById('totalTransactions').innerText = transactions.length;
    document.getElementById('averageOrder').innerText = `₱${(totalSales / transactions.length).toFixed(2)}`;


    // ==========================================
    // 3. INITIALIZE CHART.JS
    // ==========================================
    const ctx = document.getElementById('salesChart').getContext('2d');
    
    // Create a gradient for the line chart
    let gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(242, 101, 34, 0.5)');   
    gradient.addColorStop(1, 'rgba(242, 101, 34, 0.0)');

    const salesChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: weekData.labels,
            datasets: [{
                label: 'Sales (₱)',
                data: weekData.data,
                borderColor: '#F26522', 
                backgroundColor: gradient,
                borderWidth: 3,
                pointBackgroundColor: '#FFFFFF',
                pointBorderColor: '#F26522',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6,
                fill: true,
                tension: 0.3 
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: '#E5E7EB' },
                    ticks: {
                        callback: function(value) {
                            return '₱' + value;
                        }
                    }
                },
                x: {
                    grid: { display: false }
                }
            }
        }
    });

    // ==========================================
    // 4. CHART TOGGLE LOGIC
    // ==========================================
    window.updateChart = function(timeframe, btnElement) {
        // Update active button styling
        document.querySelectorAll('.chart-toggles .toggle-btn').forEach(btn => btn.classList.remove('active'));
        btnElement.classList.add('active');

        // Update chart data
        if (timeframe === 'week') {
            salesChart.data.labels = weekData.labels;
            salesChart.data.datasets[0].data = weekData.data;
        } else {
            salesChart.data.labels = monthData.labels;
            salesChart.data.datasets[0].data = monthData.data;
        }
        
        salesChart.update(); 
    };
});