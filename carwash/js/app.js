'use strict';

// ─── Auth ────────────────────────────────────────────────────────────────────

const token = localStorage.getItem('cw_token');
const user  = JSON.parse(localStorage.getItem('cw_user') || 'null');

if (!token || !user) {
  window.location.href = '/login.html';
}

function logout() {
  localStorage.removeItem('cw_token');
  localStorage.removeItem('cw_user');
  window.location.href = '/login.html';
}

// ─── Navigation Config ────────────────────────────────────────────────────────

const NAV_ITEMS = {
  admin: [
    { section: 'Main' },
    { id: 'dashboard',  icon: '📊', label: 'Dashboard' },
    { id: 'bookings',   icon: '📋', label: 'Bookings' },
    { section: 'Management' },
    { id: 'customers',  icon: '👥', label: 'Customers' },
    { id: 'vehicles',   icon: '🚗', label: 'Vehicles' },
    { id: 'services',   icon: '⚙️', label: 'Services' },
    { id: 'payments',   icon: '💰', label: 'Payments' },
    { id: 'employees',  icon: '👤', label: 'Employees' },
    { id: 'inventory',  icon: '📦', label: 'Inventory' },
    { section: 'Analytics' },
    { id: 'reports',    icon: '📈', label: 'Reports' },
    { section: 'System' },
    { id: 'settings',   icon: '🔧', label: 'Settings' },
  ],
  manager: [
    { section: 'Main' },
    { id: 'dashboard',  icon: '📊', label: 'Dashboard' },
    { id: 'bookings',   icon: '📋', label: 'Bookings' },
    { section: 'Management' },
    { id: 'customers',  icon: '👥', label: 'Customers' },
    { id: 'vehicles',   icon: '🚗', label: 'Vehicles' },
    { id: 'services',   icon: '⚙️', label: 'Services' },
    { id: 'payments',   icon: '💰', label: 'Payments' },
    { id: 'employees',  icon: '👤', label: 'Employees' },
    { id: 'inventory',  icon: '📦', label: 'Inventory' },
    { section: 'Analytics' },
    { id: 'reports',    icon: '📈', label: 'Reports' },
  ],
  cashier: [
    { section: 'Main' },
    { id: 'dashboard',  icon: '📊', label: 'Dashboard' },
    { id: 'bookings',   icon: '📋', label: 'Bookings' },
    { section: 'Operations' },
    { id: 'customers',  icon: '👥', label: 'Customers' },
    { id: 'vehicles',   icon: '🚗', label: 'Vehicles' },
    { id: 'payments',   icon: '💰', label: 'Payments' },
  ],
  employee: [
    { section: 'My Work' },
    { id: 'dashboard',  icon: '📊', label: 'My Dashboard' },
    { id: 'bookings',   icon: '📋', label: 'My Jobs' },
  ],
  customer: [
    { section: 'My Account' },
    { id: 'dashboard',  icon: '📊', label: 'My Dashboard' },
    { id: 'bookings',   icon: '📋', label: 'My Bookings' },
    { id: 'vehicles',   icon: '🚗', label: 'My Vehicles' },
    { id: 'payments',   icon: '💰', label: 'Payment History' },
  ],
};

const PAGE_META = {
  dashboard: { title: 'Dashboard', sub: 'Overview of your car wash operations' },
  bookings:  { title: 'Bookings', sub: 'Manage appointment bookings' },
  customers: { title: 'Customers', sub: 'Manage customer records' },
  vehicles:  { title: 'Vehicles', sub: 'Manage registered vehicles' },
  services:  { title: 'Services', sub: 'Manage available services and pricing' },
  payments:  { title: 'Payments', sub: 'View and record payments' },
  employees: { title: 'Employees', sub: 'Manage staff members' },
  inventory: { title: 'Inventory', sub: 'Track stock and supplies' },
  reports:   { title: 'Reports & Analytics', sub: 'View business performance' },
  settings:  { title: 'Settings', sub: 'System configuration and account settings' },
};

const PAGE_RENDERERS = {
  dashboard:  renderDashboard,
  bookings:   renderBookings,
  customers:  renderCustomers,
  vehicles:   renderVehicles,
  services:   renderServices,
  payments:   renderPayments,
  employees:  renderEmployees,
  inventory:  renderInventory,
  reports:    renderReports,
  settings:   renderSettings,
};

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  // Set user info in sidebar
  document.getElementById('userAvatar').textContent = user.name.charAt(0).toUpperCase();
  document.getElementById('userName').textContent = user.name;
  document.getElementById('userRole').textContent = user.role;

  // Build nav
  const role = user.role;
  const items = NAV_ITEMS[role] || NAV_ITEMS.customer;
  const nav = document.getElementById('sidebarNav');
  nav.innerHTML = items.map(item => {
    if (item.section) return `<div class="nav-section">${item.section}</div>`;
    return `<div class="nav-item" id="nav-${item.id}" onclick="navigate('${item.id}')">
      <span class="nav-icon">${item.icon}</span>${item.label}
    </div>`;
  }).join('');

  // Mobile sidebar toggle
  document.getElementById('sidebarToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('open');
  });
  document.getElementById('sidebarOverlay').addEventListener('click', closeSidebar);

  // Router
  window.addEventListener('hashchange', route);
  route();
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}

function route() {
  const hash = window.location.hash.replace('#/', '') || 'dashboard';
  const page = hash.split('/')[0];
  navigate(page, false);
}

let currentPage = '';

function navigate(page, pushState = true) {
  const role = user.role;
  const allowedPages = (NAV_ITEMS[role] || NAV_ITEMS.customer).filter(i => i.id).map(i => i.id);
  if (!allowedPages.includes(page)) page = allowedPages[0] || 'dashboard';

  if (pushState) window.location.hash = `/${page}`;
  currentPage = page;

  // Update active nav
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const activeNav = document.getElementById(`nav-${page}`);
  if (activeNav) activeNav.classList.add('active');

  // Update topbar
  const meta = PAGE_META[page] || { title: page, sub: '' };
  document.getElementById('pageTitle').textContent = meta.title;
  document.getElementById('pageSubtitle').textContent = meta.sub;
  document.title = `${meta.title} – SparkleWash`;

  // Render page
  const content = document.getElementById('pageContent');
  content.innerHTML = `<div style="text-align:center;padding:3rem;color:var(--gray)"><div style="font-size:2rem;margin-bottom:.5rem">⏳</div><p>Loading...</p></div>`;
  closeSidebar();

  const renderer = PAGE_RENDERERS[page];
  if (renderer) {
    Promise.resolve(renderer(content, user)).catch(err => {
      content.innerHTML = `<div style="text-align:center;padding:3rem"><div style="font-size:3rem;margin-bottom:1rem">⚠️</div><h3 style="color:var(--danger);margin-bottom:.5rem">Error Loading Page</h3><p style="color:var(--gray)">${err.message}</p><button class="btn btn-primary" style="margin-top:1rem" onclick="navigate('${page}')">Retry</button></div>`;
    });
  }
}

// ─── Modal ────────────────────────────────────────────────────────────────────

function openModal(title, bodyHtml, footerHtml = '', large = false) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modalFooter').innerHTML = footerHtml;
  const box = document.getElementById('modalBox');
  box.classList.toggle('modal-lg', large);
  document.getElementById('modalOverlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}

document.getElementById('modalOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
});

// ─── Toast ────────────────────────────────────────────────────────────────────

function toast(message, type = 'info', duration = 3500) {
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]||'ℹ️'}</span><span>${message}</span>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, duration);
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function fmtCurrency(n) { return 'KES ' + Number(n||0).toLocaleString(); }
function fmtDate(d) { if (!d) return '—'; return new Date(d).toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' }); }
function fmtDateTime(d) { if (!d) return '—'; return new Date(d).toLocaleString('en-KE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
function statusBadge(s) { const clean = (s||'').replace(' ','_').toLowerCase(); return `<span class="badge badge-${clean}">${(s||'').replace('_',' ')}</span>`; }
function memberBadge(m) { return `<span class="badge badge-${m||'none'}">${m||'none'}</span>`; }
function initials(name) { return (name||'?').split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase(); }

function confirmAction(msg, onConfirm) {
  openModal('Confirm Action',
    `<p style="color:var(--gray)">${msg}</p>`,
    `<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
     <button class="btn btn-danger" onclick="closeModal();(${onConfirm.toString()})()">Confirm</button>`
  );
}

function formToObj(form) {
  const fd = new FormData(form);
  const obj = {};
  fd.forEach((v, k) => { obj[k] = v === '' ? null : v; });
  return obj;
}

init();
