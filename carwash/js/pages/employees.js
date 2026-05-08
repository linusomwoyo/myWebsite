'use strict';

async function renderEmployees(el) {
  let employees = await api.get('/employees');
  const today = new Date().toISOString().split('T')[0];

  function render(list) {
    el.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Employees</div><div class="page-sub">${list.filter(e=>e.status==='active').length} active employees</div></div>
        <button class="btn btn-primary" onclick="openAddEmployee()">➕ Add Employee</button>
      </div>
      <div class="stats-grid" style="margin-bottom:1.5rem">
        <div class="stat-card"><div class="stat-icon blue">👤</div><div><div class="stat-val">${list.length}</div><div class="stat-label">Total Employees</div></div></div>
        <div class="stat-card"><div class="stat-icon green">✅</div><div><div class="stat-val">${list.filter(e=>e.status==='active').length}</div><div class="stat-label">Active</div></div></div>
        <div class="stat-card"><div class="stat-icon amber">💰</div><div><div class="stat-val">${fmtCurrency(list.reduce((a,e)=>a+(e.salary||0),0))}</div><div class="stat-label">Total Monthly Salary</div></div></div>
      </div>
      <div class="section-grid">
        <div class="card">
          <div class="card-header"><span class="card-title">👥 Staff List</span>
            <div style="display:flex;gap:.5rem">
              <input type="text" id="empSearch" placeholder="Search..." style="padding:.45rem .75rem;border:1.5px solid var(--border);border-radius:var(--radius-sm);font-size:.85rem">
            </div>
          </div>
          <div class="table-wrap"><table>
            <thead><tr><th>Employee</th><th>Role</th><th>Phone</th><th>Salary</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody id="empTableBody">${renderEmpRows(list)}</tbody>
          </table></div>
        </div>
        <div class="card" id="attendanceCard">
          <div class="card-header"><span class="card-title">📅 Today's Attendance</span>
            <input type="date" id="attendDate" value="${today}" style="padding:.45rem .75rem;border:1.5px solid var(--border);border-radius:var(--radius-sm);font-size:.85rem">
          </div>
          <div id="attendanceList" style="padding:1rem">Loading...</div>
        </div>
      </div>`;

    document.getElementById('empSearch').addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      document.getElementById('empTableBody').innerHTML = renderEmpRows(
        list.filter(emp => [emp.name,emp.role,emp.phone].some(f=>(f||'').toLowerCase().includes(q)))
      );
    });

    loadAttendance(today);
    document.getElementById('attendDate').addEventListener('change', e => loadAttendance(e.target.value));
  }
  render(employees);
}

function renderEmpRows(list) {
  return list.map(e => `
    <tr>
      <td><div style="display:flex;align-items:center;gap:.5rem"><div class="avatar">${initials(e.name)}</div><div><strong>${e.name}</strong><div style="font-size:.75rem;color:var(--gray)">ID #${e.id}</div></div></div></td>
      <td>${e.role.replace('_',' ')}</td>
      <td>${e.phone||'—'}</td>
      <td>${fmtCurrency(e.salary)}</td>
      <td>${statusBadge(e.status)}</td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="openEditEmployee(${e.id})">✏️</button>
        <button class="btn btn-danger btn-sm" onclick="deleteEmployee(${e.id},'${e.name.replace(/'/g,"\\'")}')">🗑</button>
      </td>
    </tr>
  `).join('') || '<tr class="empty-row"><td colspan="6">No employees found</td></tr>';
}

async function loadAttendance(date) {
  const el = document.getElementById('attendanceList');
  if (!el) return;
  el.innerHTML = '<div style="color:var(--gray);font-size:.875rem">Loading...</div>';
  try {
    const records = await api.get(`/attendance?date=${date}`);
    const employees = await api.get('/employees').catch(()=>[]);
    const recMap = {};
    records.forEach(r => recMap[r.employee_id] = r);

    el.innerHTML = employees.length ? employees.map(emp => {
      const r = recMap[emp.id];
      const status = r ? r.status : 'absent';
      const colors = { present:'var(--success)', absent:'var(--danger)', late:'var(--warning)' };
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:.65rem 0;border-bottom:1px solid var(--border)">
          <div style="display:flex;align-items:center;gap:.5rem">
            <div class="avatar" style="width:1.75rem;height:1.75rem;font-size:.7rem">${initials(emp.name)}</div>
            <div><div style="font-weight:600;font-size:.85rem">${emp.name}</div><div style="font-size:.75rem;color:var(--gray)">${r?`${r.check_in||'—'} – ${r.check_out||'—'}` : 'Not recorded'}</div></div>
          </div>
          <span style="font-size:.75rem;font-weight:700;color:${colors[status]||colors.absent};text-transform:capitalize">${status}</span>
        </div>`;
    }).join('') + `
      <div style="margin-top:1rem;text-align:center">
        <button class="btn btn-outline btn-sm" onclick="openMarkAttendance('${date}')">📝 Mark Attendance</button>
      </div>`
    : '<p style="color:var(--gray);text-align:center">No employees</p>';
  } catch(e) { el.innerHTML = `<p style="color:var(--danger)">Error: ${e.message}</p>`; }
}

function openAddEmployee() {
  openModal('Add Employee', employeeForm(), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveEmployee()">Add Employee</button>`);
}

async function openEditEmployee(id) {
  const employees = await api.get('/employees');
  const e = employees.find(x=>x.id===id);
  if (!e) return toast('Employee not found', 'error');
  openModal('Edit Employee', employeeForm(e), `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveEmployee(${id})">Update</button>`);
}

function employeeForm(e = {}) {
  return `
    <form id="employeeForm">
      <div class="form-row">
        <div class="form-group"><label>Full Name *</label><input name="name" required value="${e.name||''}" placeholder="Jane Doe"></div>
        <div class="form-group"><label>Phone</label><input name="phone" value="${e.phone||''}" placeholder="+254700000000"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Role *</label>
          <select name="role" required>
            ${['manager','cashier','wash_attendant'].map(r=>`<option value="${r}"${(e.role||'wash_attendant')===r?' selected':''}>${r.replace('_',' ')}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Salary (KES/month)</label><input type="number" name="salary" value="${e.salary||''}" min="0" placeholder="35000"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Hire Date</label><input type="date" name="hire_date" value="${e.hire_date||''}"></div>
        ${e.id ? `<div class="form-group"><label>Status</label><select name="status"><option value="active"${e.status==='active'?' selected':''}>Active</option><option value="inactive"${e.status==='inactive'?' selected':''}>Inactive</option></select></div>` : ''}
      </div>
    </form>`;
}

async function saveEmployee(id) {
  const form = document.getElementById('employeeForm');
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const body = formToObj(form);
  if (body.salary) body.salary = parseFloat(body.salary);
  try {
    if (id) await api.put(`/employees/${id}`, body);
    else     await api.post('/employees', body);
    closeModal(); toast(id ? 'Employee updated' : 'Employee added', 'success');
    renderEmployees(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}

async function deleteEmployee(id, name) {
  confirmAction(`Remove employee <strong>${name}</strong>?`, async () => {
    try {
      await api.delete(`/employees/${id}`);
      toast('Employee removed', 'success');
      renderEmployees(document.getElementById('pageContent'));
    } catch(e) { toast(e.message, 'error'); }
  });
}

async function openMarkAttendance(date) {
  const employees = await api.get('/employees');
  const existing  = await api.get(`/attendance?date=${date}`);
  const recMap = {};
  existing.forEach(r => recMap[r.employee_id] = r);

  openModal(`Mark Attendance — ${date}`, `
    <form id="attendForm">
      ${employees.map(emp => {
        const r = recMap[emp.id] || {};
        return `
          <div style="padding:.75rem 0;border-bottom:1px solid var(--border)">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:.5rem">
              <strong style="font-size:.875rem">${emp.name}</strong>
              <select name="status_${emp.id}" style="padding:.3rem .6rem;border:1px solid var(--border);border-radius:6px;font-size:.8rem">
                <option value="present"${(r.status||'absent')==='present'?' selected':''}>Present</option>
                <option value="absent"${(r.status||'absent')==='absent'?' selected':''}>Absent</option>
                <option value="late"${r.status==='late'?' selected':''}>Late</option>
              </select>
            </div>
            <div style="display:flex;gap:.75rem">
              <div style="flex:1"><label style="font-size:.75rem;color:var(--gray)">Check In</label><input type="time" name="checkin_${emp.id}" value="${r.check_in||'08:00'}" style="width:100%;padding:.35rem .5rem;border:1px solid var(--border);border-radius:6px;font-size:.8rem"></div>
              <div style="flex:1"><label style="font-size:.75rem;color:var(--gray)">Check Out</label><input type="time" name="checkout_${emp.id}" value="${r.check_out||'17:00'}" style="width:100%;padding:.35rem .5rem;border:1px solid var(--border);border-radius:6px;font-size:.8rem"></div>
            </div>
          </div>`;
      }).join('')}
      <input type="hidden" name="_date" value="${date}">
      <input type="hidden" name="_empIds" value="${employees.map(e=>e.id).join(',')}">
    </form>`,
    `<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
     <button class="btn btn-primary" onclick="submitAttendance()">Save Attendance</button>`, true);
}

async function submitAttendance() {
  const form = document.getElementById('attendForm');
  const date = form.querySelector('[name="_date"]').value;
  const ids = form.querySelector('[name="_empIds"]').value.split(',').map(Number);
  try {
    await Promise.all(ids.map(id => api.post('/attendance', {
      employee_id: id,
      date,
      status: form.querySelector(`[name="status_${id}"]`).value,
      check_in: form.querySelector(`[name="checkin_${id}"]`).value,
      check_out: form.querySelector(`[name="checkout_${id}"]`).value,
    })));
    closeModal(); toast('Attendance saved!', 'success');
    renderEmployees(document.getElementById('pageContent'));
  } catch(e) { toast(e.message, 'error'); }
}
