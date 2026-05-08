'use strict';

async function renderCustomers(el) {
  let customers = await api.get('/customers');

  function render(list) {
    el.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Customers</div><div class="page-sub">${list.length} total customers</div></div>
        <button class="btn btn-primary" onclick="openAddCustomer()">➕ Add Customer</button>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-search"><input type="text" placeholder="Search by name, phone, email..." id="custSearch" value=""></div>
          <div class="toolbar-filters">
            <select id="memberFilter">
              <option value="">All Memberships</option>
              <option>none</option><option>silver</option><option>gold</option><option>platinum</option>
            </select>
          </div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>#</th><th>Customer</th><th>Phone</th><th>Email</th><th>Vehicles</th><th>Membership</th><th>Points</th><th>Actions</th></tr></thead>
          <tbody>${list.map(c=>`
            <tr>
              <td>#${c.id}</td>
              <td><div style="display:flex;align-items:center;gap:.5rem"><div class="avatar">${initials(c.full_name)}</div><strong>${c.full_name}</strong></div></td>
              <td>${c.phone||'—'}</td>
              <td>${c.email||'—'}</td>
              <td><span class="badge badge-approved">${c.vehicle_count||0} vehicle${c.vehicle_count!==1?'s':''}</span></td>
              <td>${memberBadge(c.membership_type)}</td>
              <td>⭐ ${c.loyalty_points||0}</td>
              <td>
                <button class="btn btn-ghost btn-sm" onclick="viewCustomer(${c.id})">👁 View</button>
                <button class="btn btn-outline btn-sm" onclick="openEditCustomer(${c.id})">✏️</button>
                <button class="btn btn-danger btn-sm" onclick="deleteCustomer(${c.id},'${c.full_name.replace(/'/g,"\\'")}')">🗑</button>
              </td>
            </tr>
          `).join('')||'<tr class="empty-row"><td colspan="8">No customers found</td></tr>'}</tbody>
        </table></div>
      </div>`;

    document.getElementById('custSearch').addEventListener('input', async e => {
      const search = e.target.value.trim();
      const members = document.getElementById('memberFilter').value;
      customers = await api.get('/customers' + (search ? `?search=${encodeURIComponent(search)}` : ''));
      let filtered = customers;
      if (members) filtered = filtered.filter(c => c.membership_type === members);
      render(filtered);
    });
    document.getElementById('memberFilter').addEventListener('change', e => {
      const members = e.target.value;
      let filtered = customers;
      if (members) filtered = filtered.filter(c => c.membership_type === members);
      render(filtered);
    });
  }
  render(customers);
}

async function viewCustomer(id) {
  const c = await api.get(`/customers/${id}`);
  openModal(`Customer: ${c.full_name}`, `
    <div class="detail-grid" style="margin-bottom:1.25rem">
      <div class="detail-item"><label>Full Name</label><span>${c.full_name}</span></div>
      <div class="detail-item"><label>Phone</label><span>${c.phone||'—'}</span></div>
      <div class="detail-item"><label>Email</label><span>${c.email||'—'}</span></div>
      <div class="detail-item"><label>Address</label><span>${c.address||'—'}</span></div>
      <div class="detail-item"><label>Membership</label><span>${memberBadge(c.membership_type)}</span></div>
      <div class="detail-item"><label>Loyalty Points</label><span>⭐ ${c.loyalty_points||0}</span></div>
      <div class="detail-item"><label>Member Since</label><span>${fmtDate(c.created_at)}</span></div>
    </div>
    <h4 style="margin-bottom:.75rem;font-size:.9rem">Vehicles (${c.vehicles.length})</h4>
    ${c.vehicles.length ? `<div style="display:flex;flex-direction:column;gap:.5rem">${c.vehicles.map(v=>`
      <div style="padding:.6rem .875rem;background:var(--bg);border-radius:var(--radius-sm);display:flex;align-items:center;gap.5rem">
        🚗 <strong>${v.plate_number}</strong> — ${v.model||''} (${v.vehicle_type}) ${v.color?'• '+v.color:''}
      </div>`).join('')}</div>` : '<p style="color:var(--gray);font-size:.875rem">No vehicles registered</p>'}
    <h4 style="margin:1.25rem 0 .75rem;font-size:.9rem">Recent Bookings</h4>
    <div style="max-height:200px;overflow-y:auto">
      ${c.bookings.length ? c.bookings.map(b=>`
        <div style="padding:.6rem;border-bottom:1px solid var(--border);font-size:.85rem;display:flex;justify-content:space-between">
          <span>${b.service_name||'—'} • ${b.booking_date}</span>${statusBadge(b.status)}
        </div>`).join('') : '<p style="color:var(--gray);font-size:.875rem">No bookings</p>'}
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Close</button>
     <button class="btn btn-primary" onclick="closeModal();openEditCustomer(${c.id})">Edit</button>`, true);
}

function openAddCustomer() {
  openModal('Add New Customer', customerForm(), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveCustomer()">Save Customer</button>`);
}

async function openEditCustomer(id) {
  const c = await api.get(`/customers/${id}`);
  openModal('Edit Customer', customerForm(c), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveCustomer(${id})">Update Customer</button>`);
}

function customerForm(c = {}) {
  return `
    <form id="customerForm">
      <div class="form-row">
        <div class="form-group"><label>Full Name *</label><input name="full_name" required value="${c.full_name||''}" placeholder="John Doe"></div>
        <div class="form-group"><label>Phone</label><input name="phone" value="${c.phone||''}" placeholder="+254700000000"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Email</label><input type="email" name="email" value="${c.email||''}" placeholder="john@example.com"></div>
        <div class="form-group"><label>Membership</label>
          <select name="membership_type">
            ${['none','silver','gold','platinum'].map(m=>`<option value="${m}"${(c.membership_type||'none')===m?' selected':''}>${m}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group"><label>Address</label><input name="address" value="${c.address||''}" placeholder="Street, City"></div>
      ${c.id ? `<div class="form-group"><label>Loyalty Points</label><input type="number" name="loyalty_points" value="${c.loyalty_points||0}" min="0"></div>` : ''}
    </form>`;
}

async function saveCustomer(id) {
  const form = document.getElementById('customerForm');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const body = formToObj(form);
  try {
    if (id) await api.put(`/customers/${id}`, body);
    else     await api.post('/customers', body);
    closeModal(); toast(id ? 'Customer updated' : 'Customer added', 'success');
    renderCustomers(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}

async function deleteCustomer(id, name) {
  confirmAction(`Delete customer <strong>${name}</strong>? This will also remove all their vehicles.`, async () => {
    try {
      await api.delete(`/customers/${id}`);
      toast('Customer deleted', 'success');
      renderCustomers(document.getElementById('pageContent'));
    } catch(e) { toast(e.message, 'error'); }
  });
}
