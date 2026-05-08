'use strict';

async function renderPayments(el) {
  let payments = await api.get('/payments');

  const totalRevenue = payments.reduce((a,p) => a + (p.amount||0), 0);
  const byMethod = {};
  payments.forEach(p => { byMethod[p.payment_method] = (byMethod[p.payment_method]||0) + p.amount; });

  function render(list) {
    el.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Payments</div><div class="page-sub">${list.length} transactions</div></div>
        <button class="btn btn-primary" onclick="openRecordPayment()">💰 Record Payment</button>
      </div>
      <div class="stats-grid" style="margin-bottom:1.5rem">
        <div class="stat-card"><div class="stat-icon green">💰</div><div><div class="stat-val">${fmtCurrency(totalRevenue)}</div><div class="stat-label">Total Revenue</div></div></div>
        <div class="stat-card"><div class="stat-icon blue">🧾</div><div><div class="stat-val">${payments.length}</div><div class="stat-label">Transactions</div></div></div>
        <div class="stat-card"><div class="stat-icon amber">💵</div><div><div class="stat-val">${fmtCurrency(totalRevenue/Math.max(payments.length,1))}</div><div class="stat-label">Avg Transaction</div></div></div>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-search"><input type="text" id="paySearch" placeholder="Search customer, receipt number..."></div>
          <div class="toolbar-filters">
            <select id="methodFilter">
              <option value="">All Methods</option>
              <option value="cash">Cash</option>
              <option value="mobile_money">Mobile Money</option>
              <option value="credit_card">Credit Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Receipt #</th><th>Customer</th><th>Service</th><th>Amount</th><th>Method</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${list.map(p=>`
            <tr>
              <td><strong>${p.receipt_number||'—'}</strong></td>
              <td>${p.customer_name||'—'}</td>
              <td>${p.service_name||'—'}</td>
              <td><strong>${fmtCurrency(p.amount)}</strong></td>
              <td><span class="badge badge-approved">${(p.payment_method||'').replace('_',' ')}</span></td>
              <td>${fmtDate(p.payment_date)}</td>
              <td>${statusBadge(p.status||'paid')}</td>
              <td><button class="btn btn-ghost btn-sm" onclick="viewReceipt(${p.id})">🧾 Receipt</button></td>
            </tr>
          `).join('')||'<tr class="empty-row"><td colspan="8">No payments found</td></tr>'}</tbody>
        </table></div>
      </div>`;

    document.getElementById('paySearch').addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      render(payments.filter(p => [p.customer_name,p.receipt_number].some(f=>(f||'').toLowerCase().includes(q))));
    });
    document.getElementById('methodFilter').addEventListener('change', e => {
      const m = e.target.value;
      render(m ? payments.filter(p => p.payment_method === m) : payments);
    });
  }
  render(payments);
}

async function viewReceipt(id) {
  const payments = await api.get('/payments');
  const p = payments.find(x=>x.id===id);
  if (!p) return toast('Payment not found','error');
  openModal('Receipt — ' + (p.receipt_number||'—'), `
    <div style="text-align:center;margin-bottom:1.5rem">
      <div style="font-size:2rem">🧾</div>
      <h2 style="font-size:1.3rem;font-weight:800;margin:.5rem 0">SparkleWash</h2>
      <div style="font-size:.85rem;color:var(--gray)">123 Westlands Road, Nairobi</div>
      <div style="font-size:.85rem;color:var(--gray)">+254 700 123 456</div>
    </div>
    <div style="border:1px dashed var(--border);border-radius:var(--radius-sm);padding:1rem;margin-bottom:1rem">
      <div style="display:flex;justify-content:space-between;margin-bottom:.5rem"><span style="color:var(--gray)">Receipt #</span><strong>${p.receipt_number||'—'}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:.5rem"><span style="color:var(--gray)">Date</span><strong>${fmtDate(p.payment_date)}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:.5rem"><span style="color:var(--gray)">Customer</span><strong>${p.customer_name||'—'}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:.5rem"><span style="color:var(--gray)">Service</span><strong>${p.service_name||'—'}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:.5rem"><span style="color:var(--gray)">Method</span><strong>${(p.payment_method||'').replace('_',' ')}</strong></div>
      <hr style="border:none;border-top:1px dashed var(--border);margin:.75rem 0">
      <div style="display:flex;justify-content:space-between;font-size:1.1rem"><span style="font-weight:700">TOTAL</span><strong style="color:var(--success)">${fmtCurrency(p.amount)}</strong></div>
    </div>
    <p style="text-align:center;font-size:.8rem;color:var(--gray)">Thank you for choosing SparkleWash! ⭐</p>`,
    `<button class="btn btn-ghost" onclick="closeModal()">Close</button>
     <button class="btn btn-primary" onclick="window.print()">🖨 Print</button>`);
}

async function openRecordPayment() {
  const bookings = await api.get('/bookings').catch(()=>[]);
  const unpaid = bookings.filter(b => b.status !== 'cancelled');
  openModal('Record Payment', `
    <form id="paymentFormNew">
      <div class="form-group"><label>Booking *</label>
        <select name="booking_id" required onchange="fillAmount(this)">
          <option value="">-- Select booking --</option>
          ${unpaid.map(b=>`<option value="${b.id}" data-price="${b.service_price||0}">#${b.id} — ${b.customer_name||'?'} — ${b.service_name||'?'} (${b.booking_date})</option>`).join('')}
        </select>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Amount (KES) *</label><input type="number" name="amount" required min="0" id="payAmount" placeholder="0"></div>
        <div class="form-group"><label>Payment Method *</label>
          <select name="payment_method" required>
            <option value="cash">Cash</option>
            <option value="mobile_money">Mobile Money</option>
            <option value="credit_card">Credit Card</option>
            <option value="bank_transfer">Bank Transfer</option>
          </select>
        </div>
      </div>
    </form>`,
    `<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
     <button class="btn btn-success" onclick="submitNewPayment()">Record Payment</button>`);
}

function fillAmount(sel) {
  const opt = sel.selectedOptions[0];
  if (opt && opt.dataset.price) document.getElementById('payAmount').value = opt.dataset.price;
}

async function submitNewPayment() {
  const form = document.getElementById('paymentFormNew');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const body = formToObj(form);
  body.amount = parseFloat(body.amount);
  try {
    await api.post('/payments', body);
    closeModal(); toast('Payment recorded!', 'success');
    renderPayments(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}
