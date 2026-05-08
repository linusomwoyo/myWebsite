'use strict';

async function renderDashboard(el, user) {
  const data = await api.get('/dashboard/stats');

  const isAdmin   = ['admin','manager'].includes(user.role);
  const isCashier = user.role === 'cashier';
  const isEmp     = user.role === 'employee';
  const isCust    = user.role === 'customer';

  if (isEmp) {
    renderEmployeeDashboard(el, data);
    return;
  }
  if (isCust) {
    renderCustomerDashboard(el, data, user);
    return;
  }

  // Admin / Manager / Cashier dashboard
  el.innerHTML = `
    <div class="stats-grid" id="statsGrid"></div>
    <div class="section-grid">
      <div class="card">
        <div class="card-header"><span class="card-title">📈 Revenue (Last 30 Days)</span></div>
        <div class="chart-container"><canvas id="revenueChart" height="200"></canvas></div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title">🏆 Top Services</span></div>
        <div class="chart-container"><canvas id="servicesChart" height="200"></canvas></div>
      </div>
    </div>
    <div class="card">
      <div class="card-header">
        <span class="card-title">📋 Recent Bookings</span>
        <button class="btn btn-primary btn-sm" onclick="navigate('bookings')">View All</button>
      </div>
      <div class="table-wrap" id="recentBookings"></div>
    </div>
  `;

  // Stats cards
  const stats = isAdmin ? [
    { icon: '👥', color: 'blue',   label: 'Total Customers',  val: data.totalCustomers },
    { icon: '🚗', color: 'cyan',   label: 'Total Vehicles',   val: data.totalVehicles },
    { icon: '📋', color: 'purple', label: 'Total Bookings',   val: data.totalBookings },
    { icon: '⏳', color: 'amber',  label: 'Pending Bookings', val: data.pendingBookings },
    { icon: '💰', color: 'green',  label: "Today's Revenue",  val: fmtCurrency(data.todayRevenue) },
    { icon: '📅', color: 'blue',   label: 'Month Revenue',    val: fmtCurrency(data.monthRevenue) },
    { icon: '👤', color: 'green',  label: 'Active Employees', val: data.totalEmployees },
    { icon: '✅', color: 'green',  label: 'Completed Today',  val: data.completedToday },
  ] : [
    { icon: '📋', color: 'blue',   label: 'Total Bookings',   val: data.totalBookings },
    { icon: '⏳', color: 'amber',  label: 'Pending',          val: data.pendingBookings },
    { icon: '💰', color: 'green',  label: "Today's Revenue",  val: fmtCurrency(data.todayRevenue) },
    { icon: '✅', color: 'green',  label: 'Completed Today',  val: data.completedToday },
  ];

  document.getElementById('statsGrid').innerHTML = stats.map(s => `
    <div class="stat-card">
      <div class="stat-icon ${s.color}">${s.icon}</div>
      <div><div class="stat-val">${s.val}</div><div class="stat-label">${s.label}</div></div>
    </div>
  `).join('');

  // Revenue chart
  const chartDays = data.revenueChart || [];
  const labels = chartDays.map(d => new Date(d.day).toLocaleDateString('en-KE',{month:'short',day:'numeric'}));
  const values = chartDays.map(d => d.total);

  new Chart(document.getElementById('revenueChart'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Revenue (KES)',
        data: values,
        fill: true,
        backgroundColor: 'rgba(37,99,235,.1)',
        borderColor: '#2563eb',
        borderWidth: 2,
        tension: 0.4,
        pointRadius: 3,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { callback: v => 'KES ' + (v/1000).toFixed(0)+'k' } },
        x: { ticks: { maxTicksLimit: 10 } }
      }
    }
  });

  // Top services chart
  const topSvcs = data.topServices || [];
  new Chart(document.getElementById('servicesChart'), {
    type: 'doughnut',
    data: {
      labels: topSvcs.map(s => s.service_name),
      datasets: [{
        data: topSvcs.map(s => s.count),
        backgroundColor: ['#2563eb','#16a34a','#d97706','#dc2626','#7c3aed','#0891b2'],
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }
    }
  });

  // Recent bookings table
  document.getElementById('recentBookings').innerHTML = `
    <table>
      <thead><tr><th>#</th><th>Customer</th><th>Vehicle</th><th>Service</th><th>Date</th><th>Status</th></tr></thead>
      <tbody>${(data.recentBookings||[]).map(b => `
        <tr>
          <td>#${b.id}</td>
          <td>${b.full_name||'—'}</td>
          <td>${b.plate_number||'—'}</td>
          <td>${b.service_name||'—'}</td>
          <td>${b.booking_date} ${b.booking_time||''}</td>
          <td>${statusBadge(b.status)}</td>
        </tr>
      `).join('') || '<tr class="empty-row"><td colspan="6">No recent bookings</td></tr>'}</tbody>
    </table>`;
}

function renderEmployeeDashboard(el, data) {
  el.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-icon blue">📋</div><div><div class="stat-val">${data.totalBookings||0}</div><div class="stat-label">Total Jobs</div></div></div>
      <div class="stat-card"><div class="stat-icon amber">⏳</div><div><div class="stat-val">${data.pendingBookings||0}</div><div class="stat-label">Pending</div></div></div>
      <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-val">${data.completedToday||0}</div><div class="stat-label">Done Today</div></div></div>
    </div>
    <div class="card"><div class="card-header"><span class="card-title">📋 My Assigned Jobs</span><button class="btn btn-primary btn-sm" onclick="navigate('bookings')">View All</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>Customer</th><th>Vehicle</th><th>Service</th><th>Date</th><th>Status</th></tr></thead>
      <tbody>${(data.recentBookings||[]).map(b=>`
        <tr><td>#${b.id}</td><td>${b.full_name||'—'}</td><td>${b.plate_number||'—'}</td>
        <td>${b.service_name||'—'}</td><td>${b.booking_date}</td><td>${statusBadge(b.status)}</td></tr>
      `).join('')||'<tr class="empty-row"><td colspan="6">No jobs assigned</td></tr>'}</tbody>
    </table></div></div>`;
}

async function renderCustomerDashboard(el, data, user) {
  const bookings = await api.get('/bookings').catch(()=>[]);
  el.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-icon blue">📋</div><div><div class="stat-val">${bookings.length}</div><div class="stat-label">Total Bookings</div></div></div>
      <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-val">${bookings.filter(b=>b.status==='completed').length}</div><div class="stat-label">Completed</div></div></div>
      <div class="stat-card"><div class="stat-icon amber">⏳</div><div><div class="stat-val">${bookings.filter(b=>b.status==='pending').length}</div><div class="stat-label">Pending</div></div></div>
    </div>
    <div class="card"><div class="card-header"><span class="card-title">📋 Recent Bookings</span><button class="btn btn-primary btn-sm" onclick="navigate('bookings')">View All</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>Service</th><th>Vehicle</th><th>Date</th><th>Status</th></tr></thead>
      <tbody>${bookings.slice(0,8).map(b=>`
        <tr><td>#${b.id}</td><td>${b.service_name||'—'}</td><td>${b.plate_number||'—'}</td>
        <td>${b.booking_date}</td><td>${statusBadge(b.status)}</td></tr>
      `).join('')||'<tr class="empty-row"><td colspan="5">No bookings yet. <a href="/booking.html" style="color:var(--primary)">Book now!</a></td></tr>'}</tbody>
    </table></div></div>
    <div style="margin-top:1.5rem">
      <a href="/booking.html" class="btn btn-primary">➕ Book a New Wash</a>
    </div>`;
}
