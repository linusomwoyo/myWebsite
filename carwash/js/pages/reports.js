'use strict';

let _revenueChart, _serviceChart, _statusChart, _methodChart;

async function renderReports(el) {
  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Reports & Analytics</div><div class="page-sub">Business performance insights</div></div>
      <div style="display:flex;gap:.5rem;align-items:center">
        <select id="periodSelect" style="padding:.5rem .75rem;border:1.5px solid var(--border);border-radius:var(--radius-sm);font-size:.875rem">
          <option value="7">Last 7 Days</option>
          <option value="30" selected>Last 30 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="365">Last Year</option>
        </select>
        <button class="btn btn-primary" onclick="loadReports()">Refresh</button>
      </div>
    </div>
    <div id="reportSummaryStats" class="stats-grid" style="margin-bottom:1.5rem"></div>
    <div class="section-grid" style="margin-bottom:1.5rem">
      <div class="card">
        <div class="card-header"><span class="card-title">📈 Daily Revenue</span></div>
        <div class="chart-container"><canvas id="rptRevenueChart" height="220"></canvas></div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">🟣 Booking Status Breakdown</span></div>
        <div class="chart-container"><canvas id="rptStatusChart" height="220"></canvas></div>
      </div>
    </div>
    <div class="section-grid" style="margin-bottom:1.5rem">
      <div class="card">
        <div class="card-header"><span class="card-title">⚙️ Revenue by Service</span></div>
        <div class="chart-container"><canvas id="rptServiceChart" height="220"></canvas></div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">💳 Payment Methods</span></div>
        <div class="chart-container"><canvas id="rptMethodChart" height="220"></canvas></div>
      </div>
    </div>
    <div class="section-grid">
      <div class="card" id="topCustomersCard">
        <div class="card-header"><span class="card-title">👥 Top Customers</span></div>
        <div class="card-body" id="topCustomersList">Loading...</div>
      </div>
      <div class="card" id="empPerfCard">
        <div class="card-header"><span class="card-title">👤 Employee Performance</span></div>
        <div class="card-body" id="empPerfList">Loading...</div>
      </div>
    </div>`;

  document.getElementById('periodSelect').addEventListener('change', loadReports);
  await loadReports();
}

async function loadReports() {
  const period = document.getElementById('periodSelect')?.value || 30;
  const data = await api.get(`/reports/overview?period=${period}`);

  // Summary stats
  document.getElementById('reportSummaryStats').innerHTML = `
    <div class="stat-card"><div class="stat-icon green">💰</div><div><div class="stat-val">${fmtCurrency(data.summary?.total_revenue||0)}</div><div class="stat-label">Total Revenue</div></div></div>
    <div class="stat-card"><div class="stat-icon blue">🧾</div><div><div class="stat-val">${data.summary?.total_payments||0}</div><div class="stat-label">Transactions</div></div></div>
    <div class="stat-card"><div class="stat-icon amber">📋</div><div><div class="stat-val">${data.byStatus?.reduce((a,s)=>a+s.count,0)||0}</div><div class="stat-label">Total Bookings</div></div></div>
    <div class="stat-card"><div class="stat-icon cyan">💵</div><div><div class="stat-val">${fmtCurrency((data.summary?.total_revenue||0)/Math.max(data.summary?.total_payments||1,1))}</div><div class="stat-label">Avg Transaction</div></div></div>
  `;

  // Destroy old charts
  [_revenueChart,_serviceChart,_statusChart,_methodChart].forEach(c => { try { c && c.destroy(); } catch{} });

  // Revenue chart
  const rev = data.revenue || [];
  _revenueChart = new Chart(document.getElementById('rptRevenueChart'), {
    type: 'bar',
    data: {
      labels: rev.map(d => new Date(d.day).toLocaleDateString('en-KE',{month:'short',day:'numeric'})),
      datasets: [{
        label: 'Revenue (KES)',
        data: rev.map(d => d.total),
        backgroundColor: 'rgba(37,99,235,.7)',
        borderColor: '#2563eb',
        borderWidth: 1,
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { callback: v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v } },
        x: { ticks: { maxTicksLimit: 12 } }
      }
    }
  });

  // Status chart
  const byStatus = data.byStatus || [];
  const statusColors = { pending:'#f59e0b', approved:'#2563eb', in_progress:'#0891b2', completed:'#16a34a', cancelled:'#dc2626' };
  _statusChart = new Chart(document.getElementById('rptStatusChart'), {
    type: 'pie',
    data: {
      labels: byStatus.map(s => s.status.replace('_',' ')),
      datasets: [{ data: byStatus.map(s => s.count), backgroundColor: byStatus.map(s => statusColors[s.status]||'#94a3b8') }]
    },
    options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } } }
  });

  // Service chart
  const byService = data.byService || [];
  _serviceChart = new Chart(document.getElementById('rptServiceChart'), {
    type: 'bar',
    data: {
      labels: byService.map(s => s.service_name.length > 15 ? s.service_name.substring(0,13)+'…' : s.service_name),
      datasets: [{
        label: 'Revenue (KES)',
        data: byService.map(s => s.revenue),
        backgroundColor: ['#2563eb','#16a34a','#d97706','#dc2626','#7c3aed','#0891b2','#f59e0b','#ec4899'],
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, ticks: { callback: v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v } } }
    }
  });

  // Method chart
  const byMethod = data.byMethod || [];
  const methodColors = { cash:'#16a34a', mobile_money:'#2563eb', credit_card:'#7c3aed', bank_transfer:'#0891b2' };
  _methodChart = new Chart(document.getElementById('rptMethodChart'), {
    type: 'doughnut',
    data: {
      labels: byMethod.map(m => m.payment_method.replace('_',' ')),
      datasets: [{ data: byMethod.map(m => m.total), backgroundColor: byMethod.map(m => methodColors[m.payment_method]||'#94a3b8') }]
    },
    options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } } }
  });

  // Top customers
  document.getElementById('topCustomersList').innerHTML = (data.topCustomers||[]).length
    ? (data.topCustomers||[]).map((c,i) => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:.6rem 0;border-bottom:1px solid var(--border)">
        <div style="display:flex;align-items:center;gap:.6rem">
          <div style="width:1.6rem;height:1.6rem;border-radius:50%;background:var(--primary);color:#fff;font-size:.7rem;font-weight:700;display:flex;align-items:center;justify-content:center">${i+1}</div>
          <div><div style="font-weight:600;font-size:.85rem">${c.full_name}</div><div style="font-size:.75rem;color:var(--gray)">${c.visits} visit${c.visits!==1?'s':''} • ${memberBadge(c.membership_type)}</div></div>
        </div>
        <strong style="color:var(--success);font-size:.9rem">${fmtCurrency(c.spent)}</strong>
      </div>
    `).join('')
    : '<p style="color:var(--gray);text-align:center">No data for this period</p>';

  // Employee performance
  document.getElementById('empPerfList').innerHTML = (data.empPerformance||[]).length
    ? (data.empPerformance||[]).map(e => `
      <div style="padding:.6rem 0;border-bottom:1px solid var(--border)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:.3rem">
          <div style="display:flex;align-items:center;gap:.5rem">
            <div class="avatar" style="width:1.75rem;height:1.75rem;font-size:.7rem">${initials(e.name)}</div>
            <div><div style="font-weight:600;font-size:.85rem">${e.name}</div><div style="font-size:.75rem;color:var(--gray)">${e.role}</div></div>
          </div>
          <span style="font-size:.8rem;font-weight:700">${e.jobs} job${e.jobs!==1?'s':''}</span>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100,e.jobs*10)}%"></div></div>
      </div>
    `).join('')
    : '<p style="color:var(--gray);text-align:center">No data for this period</p>';
}
