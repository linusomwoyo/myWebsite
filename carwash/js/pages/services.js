'use strict';

async function renderServices(el) {
  let services = await api.get('/services');

  function render(list) {
    el.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Services</div><div class="page-sub">${list.length} services available</div></div>
        <button class="btn btn-primary" onclick="openAddService()">➕ Add Service</button>
      </div>
      <div class="stats-grid" style="margin-bottom:1.5rem">
        <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-val">${list.filter(s=>s.active).length}</div><div class="stat-label">Active Services</div></div></div>
        <div class="stat-card"><div class="stat-icon blue">💰</div><div><div class="stat-val">${fmtCurrency(list.reduce((a,s)=>a+s.price,0)/list.length||0)}</div><div class="stat-label">Avg Price</div></div></div>
        <div class="stat-card"><div class="stat-icon amber">⏱</div><div><div class="stat-val">${Math.round(list.reduce((a,s)=>a+s.duration_minutes,0)/list.length||0)} min</div><div class="stat-label">Avg Duration</div></div></div>
      </div>
      <div class="services-card-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:1.25rem">
        ${list.map((s,i) => {
          const icons = ['🧼','🪣','✨','🔧','💎','🌟','⭕','🏆'];
          return `
          <div class="card" style="padding:0">
            <div style="padding:1.25rem;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">
              <div style="display:flex;align-items:center;gap:.75rem">
                <div style="width:2.5rem;height:2.5rem;background:var(--primary-light);border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:center;font-size:1.2rem">${icons[i%icons.length]}</div>
                <div><div style="font-weight:700">${s.service_name}</div><div style="font-size:.78rem;color:var(--gray)">${s.duration_minutes} minutes</div></div>
              </div>
              ${s.active ? '<span class="badge badge-active">Active</span>' : '<span class="badge badge-inactive">Inactive</span>'}
            </div>
            <div style="padding:1.25rem">
              <p style="color:var(--gray);font-size:.875rem;margin-bottom:1rem">${s.description||'Professional car wash service.'}</p>
              <div style="display:flex;align-items:center;justify-content:space-between">
                <div style="font-size:1.4rem;font-weight:800;color:var(--primary)">KES ${s.price.toLocaleString()}</div>
                <div style="display:flex;gap:.4rem">
                  <button class="btn btn-outline btn-sm" onclick="openEditService(${s.id})">✏️</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteService(${s.id},'${s.service_name.replace(/'/g,"\\'")}')">🗑</button>
                </div>
              </div>
            </div>
          </div>`;
        }).join('')||'<div style="text-align:center;padding:3rem;color:var(--gray);grid-column:1/-1">No services found</div>'}
      </div>`;
  }
  render(services);
}

function openAddService() {
  openModal('Add New Service', serviceForm(), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveService()">Save Service</button>`);
}

async function openEditService(id) {
  const services = await api.get('/services');
  const s = services.find(x=>x.id===id);
  if (!s) return toast('Service not found', 'error');
  openModal('Edit Service', serviceForm(s), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveService(${id})">Update Service</button>`);
}

function serviceForm(s = {}) {
  return `
    <form id="serviceForm">
      <div class="form-group"><label>Service Name *</label><input name="service_name" required value="${s.service_name||''}" placeholder="e.g. Full Wash"></div>
      <div class="form-row">
        <div class="form-group"><label>Price (KES) *</label><input type="number" name="price" required value="${s.price||''}" min="0" placeholder="1200"></div>
        <div class="form-group"><label>Duration (minutes)</label><input type="number" name="duration_minutes" value="${s.duration_minutes||30}" min="5"></div>
      </div>
      <div class="form-group"><label>Description</label><textarea name="description" placeholder="Describe what's included...">${s.description||''}</textarea></div>
      ${s.id ? `<div class="form-group"><label>Status</label><select name="active"><option value="1"${s.active?' selected':''}>Active</option><option value="0"${!s.active?' selected':''}>Inactive</option></select></div>` : ''}
    </form>`;
}

async function saveService(id) {
  const form = document.getElementById('serviceForm');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const body = formToObj(form);
  body.price = parseFloat(body.price);
  body.duration_minutes = parseInt(body.duration_minutes);
  if (body.active !== undefined) body.active = parseInt(body.active);
  try {
    if (id) await api.put(`/services/${id}`, body);
    else     await api.post('/services', body);
    closeModal(); toast(id ? 'Service updated' : 'Service added', 'success');
    renderServices(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}

async function deleteService(id, name) {
  confirmAction(`Delete service <strong>${name}</strong>?`, async () => {
    try {
      await api.delete(`/services/${id}`);
      toast('Service deleted', 'success');
      renderServices(document.getElementById('pageContent'));
    } catch(e) { toast(e.message, 'error'); }
  });
}
