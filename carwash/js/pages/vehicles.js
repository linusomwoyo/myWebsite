'use strict';

async function renderVehicles(el) {
  const [vehicles, customers] = await Promise.all([api.get('/vehicles'), api.get('/customers').catch(()=>[])]);

  function render(list) {
    el.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Vehicles</div><div class="page-sub">${list.length} registered vehicles</div></div>
        <button class="btn btn-primary" onclick="openAddVehicle()">➕ Add Vehicle</button>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-search"><input type="text" id="vehSearch" placeholder="Search plate, model, owner..."></div>
          <div class="toolbar-filters">
            <select id="typeFilter">
              <option value="">All Types</option>
              ${['sedan','suv','truck','motorcycle','bus'].map(t=>`<option>${t}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>#</th><th>Plate Number</th><th>Model</th><th>Type</th><th>Color</th><th>Owner</th><th>Actions</th></tr></thead>
          <tbody>${list.map(v=>`
            <tr>
              <td>#${v.id}</td>
              <td><strong>${v.plate_number}</strong></td>
              <td>${v.model||'—'}</td>
              <td><span class="badge badge-approved">${v.vehicle_type||'sedan'}</span></td>
              <td>${v.color ? `<span style="display:inline-flex;align-items:center;gap:.3rem"><span style="width:.8rem;height:.8rem;border-radius:50%;background:${colorToHex(v.color)};border:1px solid var(--border)"></span>${v.color}</span>` : '—'}</td>
              <td>${v.customer_name||'—'}</td>
              <td>
                <button class="btn btn-outline btn-sm" onclick="openEditVehicle(${v.id})">✏️ Edit</button>
                <button class="btn btn-danger btn-sm" onclick="deleteVehicle(${v.id},'${v.plate_number}')">🗑</button>
              </td>
            </tr>
          `).join('')||'<tr class="empty-row"><td colspan="7">No vehicles found</td></tr>'}</tbody>
        </table></div>
      </div>`;

    document.getElementById('vehSearch').addEventListener('input', async e => {
      const search = e.target.value;
      const filtered = search
        ? list.filter(v => [v.plate_number,v.model,v.customer_name].some(f=>(f||'').toLowerCase().includes(search.toLowerCase())))
        : list;
      render(applyTypeFilter(filtered));
    });
    document.getElementById('typeFilter').addEventListener('change', () => {
      render(applyTypeFilter(list));
    });
    function applyTypeFilter(arr) {
      const t = document.getElementById('typeFilter').value;
      return t ? arr.filter(v => v.vehicle_type === t) : arr;
    }
  }
  render(vehicles);
}

function colorToHex(name) {
  const map = {white:'#fff',black:'#111',silver:'#c0c0c0',gray:'#808080',blue:'#2563eb',red:'#dc2626',green:'#16a34a',yellow:'#f59e0b',orange:'#f97316',brown:'#92400e',purple:'#7c3aed',pink:'#ec4899'};
  return map[(name||'').toLowerCase()] || '#94a3b8';
}

async function openAddVehicle() {
  const customers = await api.get('/customers').catch(()=>[]);
  openModal('Add New Vehicle', vehicleForm({}, customers), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveVehicle()">Save Vehicle</button>`);
}

async function openEditVehicle(id) {
  const [vehicles, customers] = await Promise.all([api.get('/vehicles'), api.get('/customers').catch(()=>[])]);
  const v = vehicles.find(x=>x.id===id);
  if (!v) return toast('Vehicle not found','error');
  openModal('Edit Vehicle', vehicleForm(v, customers), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveVehicle(${id})">Update Vehicle</button>`);
}

function vehicleForm(v = {}, customers = []) {
  return `
    <form id="vehicleForm">
      <div class="form-group">
        <label>Owner (Customer) *</label>
        <select name="customer_id" required>
          <option value="">-- Select customer --</option>
          ${customers.map(c=>`<option value="${c.id}"${v.customer_id===c.id?' selected':''}>${c.full_name} (${c.phone||c.email||'—'})</option>`).join('')}
        </select>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Plate Number *</label><input name="plate_number" required value="${v.plate_number||''}" placeholder="KCA 001A" style="text-transform:uppercase"></div>
        <div class="form-group"><label>Vehicle Type *</label>
          <select name="vehicle_type">
            ${['sedan','suv','truck','motorcycle','bus'].map(t=>`<option value="${t}"${(v.vehicle_type||'sedan')===t?' selected':''}>${t.charAt(0).toUpperCase()+t.slice(1)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Model / Make</label><input name="model" value="${v.model||''}" placeholder="Toyota Camry"></div>
        <div class="form-group"><label>Color</label><input name="color" value="${v.color||''}" placeholder="White"></div>
      </div>
    </form>`;
}

async function saveVehicle(id) {
  const form = document.getElementById('vehicleForm');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const body = formToObj(form);
  try {
    if (id) await api.put(`/vehicles/${id}`, body);
    else     await api.post('/vehicles', body);
    closeModal(); toast(id ? 'Vehicle updated' : 'Vehicle added', 'success');
    renderVehicles(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}

async function deleteVehicle(id, plate) {
  confirmAction(`Delete vehicle <strong>${plate}</strong>?`, async () => {
    try {
      await api.delete(`/vehicles/${id}`);
      toast('Vehicle deleted', 'success');
      renderVehicles(document.getElementById('pageContent'));
    } catch(e) { toast(e.message, 'error'); }
  });
}
