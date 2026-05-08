'use strict';

async function renderSettings(el, user) {
  const currentUser = JSON.parse(localStorage.getItem('cw_user') || '{}');
  const isAdmin = currentUser.role === 'admin';
  let users = [];
  if (isAdmin) users = await api.get('/users').catch(()=>[]);

  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Settings</div><div class="page-sub">Account and system configuration</div></div>
    </div>
    <div class="section-grid">
      <div>
        <div class="card" style="margin-bottom:1.5rem">
          <div class="card-header"><span class="card-title">👤 My Profile</span></div>
          <div class="card-body">
            <div style="display:flex;align-items:center;gap:1rem;margin-bottom:1.5rem">
              <div class="avatar" style="width:3.5rem;height:3.5rem;font-size:1.4rem">${initials(currentUser.name||'?')}</div>
              <div>
                <div style="font-size:1.1rem;font-weight:700">${currentUser.name}</div>
                <div style="color:var(--gray);font-size:.875rem">${currentUser.email}</div>
                <span class="badge badge-approved" style="margin-top:.3rem">${currentUser.role}</span>
              </div>
            </div>
            <div class="detail-grid">
              <div class="detail-item"><label>Name</label><span>${currentUser.name}</span></div>
              <div class="detail-item"><label>Email</label><span>${currentUser.email}</span></div>
              <div class="detail-item"><label>Role</label><span>${currentUser.role}</span></div>
              <div class="detail-item"><label>User ID</label><span>#${currentUser.id}</span></div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">🔒 Change Password</span></div>
          <div class="card-body">
            <div id="pwdAlert"></div>
            <form id="pwdForm">
              <div class="form-group"><label>Current Password</label><input type="password" name="current_password" required placeholder="••••••••"></div>
              <div class="form-group"><label>New Password</label><input type="password" name="new_password" required minlength="6" placeholder="Min 6 characters"></div>
              <div class="form-group"><label>Confirm New Password</label><input type="password" id="confirmNewPwd" required placeholder="Repeat new password"></div>
              <button type="submit" class="btn btn-primary">Update Password</button>
            </form>
          </div>
        </div>
      </div>

      <div>
        <div class="card" style="margin-bottom:1.5rem">
          <div class="card-header"><span class="card-title">ℹ️ System Info</span></div>
          <div class="card-body">
            <div class="detail-grid">
              <div class="detail-item"><label>System</label><span>SparkleWash v1.0</span></div>
              <div class="detail-item"><label>Database</label><span>SQLite</span></div>
              <div class="detail-item"><label>Backend</label><span>Node.js + Express</span></div>
              <div class="detail-item"><label>Server</label><span>localhost:4000</span></div>
            </div>
          </div>
        </div>

        ${isAdmin ? `
        <div class="card">
          <div class="card-header"><span class="card-title">👥 User Management</span><span class="text-sm text-gray">${users.length} users</span></div>
          <div class="table-wrap"><table>
            <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Action</th></tr></thead>
            <tbody>${users.map(u => `
              <tr>
                <td><div style="display:flex;align-items:center;gap:.5rem"><div class="avatar" style="width:1.75rem;height:1.75rem;font-size:.7rem">${initials(u.name)}</div>${u.name}</div></td>
                <td>${u.email}</td>
                <td><span class="badge badge-approved">${u.role}</span></td>
                <td>
                  ${u.id !== currentUser.id ? `
                  <select onchange="changeUserRole(${u.id},this.value)" style="padding:.3rem .5rem;border:1px solid var(--border);border-radius:6px;font-size:.8rem">
                    ${['admin','manager','cashier','employee','customer'].map(r=>`<option value="${r}"${u.role===r?' selected':''}>${r}</option>`).join('')}
                  </select>` : '<span style="color:var(--gray);font-size:.8rem">(you)</span>'}
                </td>
              </tr>
            `).join('')}</tbody>
          </table></div>
        </div>` : ''}
      </div>
    </div>`;

  document.getElementById('pwdForm').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const np = fd.get('new_password');
    const cp = document.getElementById('confirmNewPwd').value;
    const alertEl = document.getElementById('pwdAlert');
    if (np !== cp) {
      alertEl.innerHTML = '<div class="alert alert-error">Passwords do not match</div>';
      return;
    }
    try {
      await api.put('/auth/change-password', { current_password: fd.get('current_password'), new_password: np });
      alertEl.innerHTML = '<div class="alert alert-success">Password updated successfully!</div>';
      e.target.reset();
    } catch(err) {
      alertEl.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  });
}

async function changeUserRole(userId, role) {
  try {
    await api.put(`/users/${userId}/role`, { role });
    toast(`Role updated to ${role}`, 'success');
  } catch(e) { toast(e.message, 'error'); }
}
