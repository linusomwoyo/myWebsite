'use strict';

async function renderBookings(el, user) {
  let bookings = await api.get('/bookings');
  const isStaff = ['admin','manager','cashier'].includes((user||window._user||{}).role);

  function render(list) {
    el.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Bookings</div><div class="page-sub">${list.length} bookings</div></div>
        <button class="btn btn-primary" onclick="openAddBooking()">➕ New Booking</button>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-search"><input type="text" id="bookSearch" placeholder="Search customer, plate, service..."></div>
          <div class="toolbar-filters">
            <select id="statusFilter">
              <option value="">All Status</option>
              ${['pending','approved','in_progress','completed','cancelled'].map(s=>`<option value="${s}">${s.replace('_',' ')}</option>`).join('')}
            </select>
            <input type="date" id="dateFilter" style="padding:.5rem .75rem;border:1.5px solid var(--border);border-radius:var(--radius-sm);font-size:.85rem">
          </div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>#</th><th>Customer</th><th>Vehicle</th><th>Service</th><th>Date/Time</th><th>Employee</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${list.map(b=>`
            <tr>
              <td>#${b.id}</td>
              <td>${b.customer_name||'—'}</td>
              <td><small>${b.plate_number||'—'}</small>${b.model?`<br><small style="color:var(--gray)">${b.model}</small>`:''}</td>
              <td>${b.service_name||'—'}<br><small style="color:var(--gray)">${fmtCurrency(b.service_price)}</small></td>
              <td>${b.booking_date}<br><small style="color:var(--gray)">${b.booking_time||'—'}</small></td>
              <td>${b.employee_name||'<span style="color:var(--gray)">Unassigned</span>'}</td>
              <td>${statusBadge(b.status)}</td>
              <td style="white-space:nowrap">
                <button class="btn btn-ghost btn-sm" onclick="viewBooking(${b.id})">👁</button>
                ${isStaff?`<button class="btn btn-outline btn-sm" onclick="quickStatus(${b.id},'${b.status}')">📝</button>`:''}
                ${isStaff&&b.status==='completed'&&!b.payment?`<button class="btn btn-success btn-sm" onclick="recordPayment(${b.id},${b.service_price||0})">💰</button>`:''}
              </td>
            </tr>
          `).join('')||'<tr class="empty-row"><td colspan="8">No bookings found</td></tr>'}</tbody>
        </table></div>
      </div>`;

    document.getElementById('bookSearch').addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      render(bookings.filter(b => [b.customer_name,b.plate_number,b.service_name].some(f=>(f||'').toLowerCase().includes(q))));
    });
    document.getElementById('statusFilter').addEventListener('change', e => {
      const s = e.target.value;
      render(s ? bookings.filter(b=>b.status===s) : bookings);
    });
    document.getElementById('dateFilter').addEventListener('change', e => {
      const d = e.target.value;
      render(d ? bookings.filter(b=>b.booking_date===d) : bookings);
    });
  }
  render(bookings);
}

async function viewBooking(id) {
  const b = await api.get(`/bookings/${id}`);
  openModal(`Booking #${b.id}`, `
    <div class="detail-grid" style="margin-bottom:1.25rem">
      <div class="detail-item"><label>Customer</label><span>${b.customer_name||'—'}</span></div>
      <div class="detail-item"><label>Vehicle</label><span>${b.plate_number||'—'} ${b.model?'('+b.model+')':''}</span></div>
      <div class="detail-item"><label>Service</label><span>${b.service_name||'—'}</span></div>
      <div class="detail-item"><label>Price</label><span>${fmtCurrency(b.service_price)}</span></div>
      <div class="detail-item"><label>Date</label><span>${b.booking_date} ${b.booking_time||''}</span></div>
      <div class="detail-item"><label>Status</label><span>${statusBadge(b.status)}</span></div>
      <div class="detail-item"><label>Assigned To</label><span>${b.employee_name||'Unassigned'}</span></div>
      <div class="detail-item"><label>Booked On</label><span>${fmtDateTime(b.created_at)}</span></div>
    </div>
    ${b.notes?`<div class="alert alert-info">📝 Notes: ${b.notes}</div>`:''}
    ${b.payment?`<div class="alert alert-success">💰 Paid: ${fmtCurrency(b.payment.amount)} via ${b.payment.payment_method} — Receipt: ${b.payment.receipt_number}</div>`:''}`,
    `<button class="btn btn-ghost" onclick="closeModal()">Close</button>
     <button class="btn btn-outline" onclick="closeModal();quickStatus(${b.id},'${b.status}')">Update Status</button>
     ${!b.payment&&b.status==='completed'?`<button class="btn btn-success" onclick="closeModal();recordPayment(${b.id},${b.service_price||0})">Record Payment</button>`:''}`, true);
}

async function openAddBooking() {
  const [customers, vehicles, services, employees] = await Promise.all([
    api.get('/customers').catch(()=>[]),
    api.get('/vehicles').catch(()=>[]),
    api.get('/services?active=1').catch(()=>[]),
    api.get('/employees').catch(()=>[]),
  ]);
  const today = new Date().toISOString().split('T')[0];
  openModal('New Booking', `
    <form id="bookingForm">
      <div class="form-row">
        <div class="form-group"><label>Customer *</label>
          <select name="customer_id" required onchange="filterVehicles(this.value)">
            <option value="">-- Select customer --</option>
            ${customers.map(c=>`<option value="${c.id}">${c.full_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Vehicle *</label>
          <select name="vehicle_id" required id="vehicleDropdown">
            <option value="">-- Select vehicle --</option>
            ${vehicles.map(v=>`<option value="${v.id}" data-cust="${v.customer_id}">${v.plate_number} (${v.customer_name})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Service *</label>
          <select name="service_id" required>
            <option value="">-- Select service --</option>
            ${services.map(s=>`<option value="${s.id}">${s.service_name} — KES ${s.price.toLocaleString()}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Assign Employee</label>
          <select name="assigned_employee_id">
            <option value="">-- Unassigned --</option>
            ${employees.filter(e=>e.status==='active').map(e=>`<option value="${e.id}">${e.name} (${e.role})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Booking Date *</label><input type="date" name="booking_date" required value="${today}"></div>
        <div class="form-group"><label>Time Slot</label>
          <select name="booking_time">
            <option value="">-- Any --</option>
            ${['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'].map(t=>`<option>${t}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group"><label>Notes</label><textarea name="notes" placeholder="Special requests..."></textarea></div>
    </form>`,
    `<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
     <button class="btn btn-primary" onclick="saveBooking()">Create Booking</button>`);
}

function filterVehicles(customerId) {
  const sel = document.getElementById('vehicleDropdown');
  if (!sel) return;
  Array.from(sel.options).forEach(opt => {
    opt.hidden = customerId ? (opt.dataset.cust && opt.dataset.cust !== customerId) : false;
  });
  sel.value = '';
}

async function saveBooking(id) {
  const form = document.getElementById('bookingForm');
  if (!form || !form.checkValidity()) { form && form.reportValidity(); return; }
  const body = formToObj(form);
  try {
    if (id) await api.put(`/bookings/${id}`, body);
    else     await api.post('/bookings', body);
    closeModal(); toast('Booking saved', 'success');
    renderBookings(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}

function quickStatus(id, current) {
  const statuses = ['pending','approved','in_progress','completed','cancelled'];
  openModal('Update Booking Status', `
    <p style="color:var(--gray);margin-bottom:1rem">Current: ${statusBadge(current)}</p>
    <div style="display:flex;flex-direction:column;gap:.5rem">
      ${statuses.map(s=>`
        <button class="btn ${s===current?'btn-primary':'btn-ghost'}" style="justify-content:flex-start" onclick="setStatus(${id},'${s}')">
          ${statusBadge(s)} ${s===current?'(current)':''}
        </button>
      `).join('')}
    </div>`,
    `<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>`);
}

async function setStatus(id, status) {
  try {
    await api.patch(`/bookings/${id}/status`, { status });
    closeModal(); toast(`Status updated to ${status}`, 'success');
    renderBookings(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}

function recordPayment(bookingId, amount) {
  openModal('Record Payment', `
    <form id="paymentForm">
      <div class="form-group"><label>Amount (KES) *</label><input type="number" name="amount" required value="${amount}" min="0"></div>
      <div class="form-group"><label>Payment Method *</label>
        <select name="payment_method" required>
          <option value="cash">Cash</option>
          <option value="mobile_money">Mobile Money</option>
          <option value="credit_card">Credit Card</option>
          <option value="bank_transfer">Bank Transfer</option>
        </select>
      </div>
    </form>`,
    `<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
     <button class="btn btn-success" onclick="submitPayment(${bookingId})">Record Payment</button>`);
}

async function submitPayment(bookingId) {
  const form = document.getElementById('paymentForm');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const body = formToObj(form);
  body.booking_id = bookingId;
  try {
    await api.post('/payments', body);
    closeModal(); toast('Payment recorded successfully!', 'success');
    renderBookings(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}
