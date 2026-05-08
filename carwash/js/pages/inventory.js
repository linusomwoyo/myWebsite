'use strict';

async function renderInventory(el) {
  let items = await api.get('/inventory');

  function render(list) {
    const lowStock = list.filter(i => i.quantity <= i.min_quantity);
    el.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Inventory</div><div class="page-sub">${list.length} items tracked</div></div>
        <button class="btn btn-primary" onclick="openAddInventory()">➕ Add Item</button>
      </div>
      ${lowStock.length ? `<div class="alert alert-error" style="margin-bottom:1.5rem">⚠️ <strong>${lowStock.length} item${lowStock.length>1?'s':''} running low:</strong> ${lowStock.map(i=>i.item_name).join(', ')}</div>` : ''}
      <div class="stats-grid" style="margin-bottom:1.5rem">
        <div class="stat-card"><div class="stat-icon blue">📦</div><div><div class="stat-val">${list.length}</div><div class="stat-label">Total Items</div></div></div>
        <div class="stat-card"><div class="stat-icon red">⚠️</div><div><div class="stat-val">${lowStock.length}</div><div class="stat-label">Low Stock Alerts</div></div></div>
        <div class="stat-card"><div class="stat-icon green">💰</div><div><div class="stat-val">${fmtCurrency(list.reduce((a,i)=>a+(i.quantity*(i.price_per_unit||0)),0))}</div><div class="stat-label">Total Stock Value</div></div></div>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-search"><input type="text" id="invSearch" placeholder="Search item, category, supplier..."></div>
          <div class="toolbar-filters">
            <select id="catFilter">
              <option value="">All Categories</option>
              ${['soap','wax','supplies','equipment'].map(c=>`<option>${c}</option>`).join('')}
            </select>
            <select id="stockFilter">
              <option value="">All Stock</option>
              <option value="low">Low Stock Only</option>
            </select>
          </div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Item Name</th><th>Category</th><th>Quantity</th><th>Unit</th><th>Min Qty</th><th>Value/Unit</th><th>Supplier</th><th>Last Restocked</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${list.map(i => {
            const isLow = i.quantity <= i.min_quantity;
            return `
            <tr>
              <td><strong>${i.item_name}</strong></td>
              <td><span class="badge badge-approved">${i.category||'—'}</span></td>
              <td>
                <div style="display:flex;align-items:center;gap:.5rem">
                  ${i.quantity}
                  <div class="progress-bar" style="width:60px"><div class="progress-fill" style="width:${Math.min(100,(i.quantity/Math.max(i.min_quantity*2,1))*100)}%;background:${isLow?'var(--danger)':'var(--success)'}"></div></div>
                </div>
              </td>
              <td>${i.unit||'pcs'}</td>
              <td>${i.min_quantity}</td>
              <td>${i.price_per_unit?fmtCurrency(i.price_per_unit):'—'}</td>
              <td>${i.supplier||'—'}</td>
              <td>${fmtDate(i.last_restocked)}</td>
              <td>${isLow ? '<span class="badge badge-low">Low</span>' : '<span class="badge badge-ok">OK</span>'}</td>
              <td>
                <button class="btn btn-outline btn-sm" onclick="openEditInventory(${i.id})">✏️</button>
                <button class="btn btn-danger btn-sm" onclick="deleteInventory(${i.id},'${i.item_name.replace(/'/g,"\\'")}')">🗑</button>
              </td>
            </tr>`;
          }).join('')||'<tr class="empty-row"><td colspan="10">No inventory items found</td></tr>'}</tbody>
        </table></div>
      </div>`;

    document.getElementById('invSearch').addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      render(applyFilters(list, q, document.getElementById('catFilter').value, document.getElementById('stockFilter').value));
    });
    document.getElementById('catFilter').addEventListener('change', e => {
      render(applyFilters(list, document.getElementById('invSearch').value.toLowerCase(), e.target.value, document.getElementById('stockFilter').value));
    });
    document.getElementById('stockFilter').addEventListener('change', e => {
      render(applyFilters(list, document.getElementById('invSearch').value.toLowerCase(), document.getElementById('catFilter').value, e.target.value));
    });

    function applyFilters(arr, q, cat, stock) {
      return arr.filter(i => {
        const matchQ = !q || [i.item_name,i.category,i.supplier].some(f=>(f||'').toLowerCase().includes(q));
        const matchC = !cat || i.category === cat;
        const matchS = stock !== 'low' || i.quantity <= i.min_quantity;
        return matchQ && matchC && matchS;
      });
    }
  }
  render(items);
}

function openAddInventory() {
  openModal('Add Inventory Item', inventoryForm(), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveInventory()">Add Item</button>`);
}

async function openEditInventory(id) {
  const items = await api.get('/inventory');
  const i = items.find(x=>x.id===id);
  if (!i) return toast('Item not found','error');
  openModal('Edit Inventory Item', inventoryForm(i), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveInventory(${id})">Update Item</button>`);
}

function inventoryForm(i = {}) {
  return `
    <form id="inventoryForm">
      <div class="form-row">
        <div class="form-group"><label>Item Name *</label><input name="item_name" required value="${i.item_name||''}" placeholder="Car Shampoo"></div>
        <div class="form-group"><label>Category</label>
          <select name="category">
            ${['soap','wax','supplies','equipment'].map(c=>`<option value="${c}"${(i.category||'supplies')===c?' selected':''}>${c}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row-3">
        <div class="form-group"><label>Quantity *</label><input type="number" name="quantity" required value="${i.quantity||''}" min="0" step="0.1" placeholder="0"></div>
        <div class="form-group"><label>Unit</label><input name="unit" value="${i.unit||'pcs'}" placeholder="litres / pcs / kg"></div>
        <div class="form-group"><label>Min Quantity</label><input type="number" name="min_quantity" value="${i.min_quantity||10}" min="0" step="0.1"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Price per Unit (KES)</label><input type="number" name="price_per_unit" value="${i.price_per_unit||''}" min="0" step="0.01" placeholder="0"></div>
        <div class="form-group"><label>Supplier</label><input name="supplier" value="${i.supplier||''}" placeholder="Supplier name"></div>
      </div>
    </form>`;
}

async function saveInventory(id) {
  const form = document.getElementById('inventoryForm');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const body = formToObj(form);
  body.quantity = parseFloat(body.quantity);
  body.min_quantity = parseFloat(body.min_quantity);
  if (body.price_per_unit) body.price_per_unit = parseFloat(body.price_per_unit);
  try {
    if (id) await api.put(`/inventory/${id}`, body);
    else     await api.post('/inventory', body);
    closeModal(); toast(id ? 'Item updated' : 'Item added', 'success');
    renderInventory(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}

async function deleteInventory(id, name) {
  confirmAction(`Delete inventory item <strong>${name}</strong>?`, async () => {
    try {
      await api.delete(`/inventory/${id}`);
      toast('Item deleted', 'success');
      renderInventory(document.getElementById('pageContent'));
    } catch(e) { toast(e.message, 'error'); }
  });
}
