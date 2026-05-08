'use strict';
const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'carwash-secret-key-2024';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'carwash')));

// ─── DATABASE SETUP ──────────────────────────────────────────────────────────

const db = new Database(path.join(__dirname, 'carwash.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    loyalty_points INTEGER DEFAULT 0,
    membership_type TEXT DEFAULT 'none',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    plate_number TEXT NOT NULL,
    model TEXT,
    vehicle_type TEXT DEFAULT 'sedan',
    color TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_name TEXT NOT NULL,
    price REAL NOT NULL,
    description TEXT,
    duration_minutes INTEGER DEFAULT 30,
    active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'wash_attendant',
    phone TEXT,
    salary REAL DEFAULT 0,
    hire_date TEXT,
    status TEXT DEFAULT 'active'
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER REFERENCES customers(id),
    vehicle_id INTEGER REFERENCES vehicles(id),
    service_id INTEGER REFERENCES services(id),
    assigned_employee_id INTEGER REFERENCES employees(id),
    booking_date TEXT NOT NULL,
    booking_time TEXT,
    status TEXT DEFAULT 'pending',
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER REFERENCES bookings(id),
    amount REAL NOT NULL,
    payment_method TEXT DEFAULT 'cash',
    payment_date TEXT DEFAULT (datetime('now')),
    receipt_number TEXT,
    status TEXT DEFAULT 'paid'
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL REFERENCES employees(id),
    date TEXT NOT NULL,
    check_in TEXT,
    check_out TEXT,
    status TEXT DEFAULT 'present'
  );

  CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_name TEXT NOT NULL,
    category TEXT DEFAULT 'supplies',
    quantity REAL NOT NULL DEFAULT 0,
    unit TEXT DEFAULT 'pcs',
    min_quantity REAL DEFAULT 10,
    price_per_unit REAL DEFAULT 0,
    supplier TEXT,
    last_restocked TEXT
  );
`);

// ─── SEED DATA ────────────────────────────────────────────────────────────────

function seed() {
  const existing = db.prepare('SELECT COUNT(*) as c FROM users').get();
  if (existing.c > 0) return;

  const hash = (p) => bcrypt.hashSync(p, 10);

  db.prepare("INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)").run('Super Admin','admin@carwash.com', hash('admin123'), 'admin');
  db.prepare("INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)").run('Jane Manager','manager@carwash.com', hash('manager123'), 'manager');
  db.prepare("INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)").run('Tom Cashier','cashier@carwash.com', hash('cashier123'), 'cashier');
  db.prepare("INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)").run('Mike Washer','employee@carwash.com', hash('employee123'), 'employee');
  db.prepare("INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)").run('Alice Customer','customer@carwash.com', hash('customer123'), 'customer');

  db.prepare("INSERT INTO employees (user_id,name,role,phone,salary,hire_date) VALUES (?,?,?,?,?,?)").run(2,'Jane Manager','manager','0700-000-001',85000,'2022-01-15');
  db.prepare("INSERT INTO employees (user_id,name,role,phone,salary,hire_date) VALUES (?,?,?,?,?,?)").run(3,'Tom Cashier','cashier','0700-000-002',45000,'2022-03-10');
  db.prepare("INSERT INTO employees (user_id,name,role,phone,salary,hire_date) VALUES (?,?,?,?,?,?)").run(4,'Mike Washer','wash_attendant','0700-000-003',35000,'2022-06-01');
  db.prepare("INSERT INTO employees (name,role,phone,salary,hire_date) VALUES (?,?,?,?,?)").run('Sarah Polisher','wash_attendant','0700-000-004',35000,'2023-01-20');

  db.prepare("INSERT INTO customers (user_id,full_name,phone,email,address,loyalty_points,membership_type) VALUES (?,?,?,?,?,?,?)").run(5,'Alice Customer','0722-111-111','customer@carwash.com','123 Nairobi St',120,'silver');
  db.prepare("INSERT INTO customers (full_name,phone,email,address,loyalty_points,membership_type) VALUES (?,?,?,?,?,?)").run('Bob Mwangi','0733-222-222','bob@example.com','456 Westlands',250,'gold');
  db.prepare("INSERT INTO customers (full_name,phone,email,address) VALUES (?,?,?,?)").run('Carol Njeri','0744-333-333','carol@example.com','789 Kilimani');

  db.prepare("INSERT INTO vehicles (customer_id,plate_number,model,vehicle_type,color) VALUES (?,?,?,?,?)").run(1,'KCA 001A','Toyota Camry','sedan','White');
  db.prepare("INSERT INTO vehicles (customer_id,plate_number,model,vehicle_type,color) VALUES (?,?,?,?,?)").run(2,'KBB 234B','Land Rover Discovery','suv','Black');
  db.prepare("INSERT INTO vehicles (customer_id,plate_number,model,vehicle_type,color) VALUES (?,?,?,?,?)").run(2,'KBC 567C','Ford Ranger','truck','Silver');
  db.prepare("INSERT INTO vehicles (customer_id,plate_number,model,vehicle_type,color) VALUES (?,?,?,?,?)").run(3,'KBD 890D','Honda Civic','sedan','Blue');

  const svcs = [
    ['Basic Wash','Exterior cleaning only',500,20],
    ['Interior Cleaning','Vacuum and dashboard wipe',800,40],
    ['Full Wash','Interior + exterior cleaning',1200,60],
    ['Engine Cleaning','Professional engine wash',1500,45],
    ['Waxing','Paint protection wax coat',1000,30],
    ['Polishing','Surface polishing and shine',1800,90],
    ['Tire Cleaning','Tire treatment and shine',300,15],
    ['Premium Package','Full wash + wax + polish',3500,120],
  ];
  const svcStmt = db.prepare('INSERT INTO services (service_name,description,price,duration_minutes) VALUES (?,?,?,?)');
  svcs.forEach(([n,d,p,dur]) => svcStmt.run(n,d,p,dur));

  // Sample bookings across last 30 days
  const statuses = ['completed','completed','completed','completed','in_progress','pending','cancelled'];
  const methods = ['cash','mobile_money','credit_card','bank_transfer'];
  const bookStmt = db.prepare('INSERT INTO bookings (customer_id,vehicle_id,service_id,assigned_employee_id,booking_date,booking_time,status) VALUES (?,?,?,?,?,?,?)');
  const payStmt  = db.prepare('INSERT INTO payments (booking_id,amount,payment_method,receipt_number) VALUES (?,?,?,?)');

  let receiptNum = 1000;
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const count = Math.floor(Math.random() * 5) + 1;
    for (let j = 0; j < count; j++) {
      const cust = (j % 3) + 1;
      const veh = cust === 1 ? 1 : cust === 2 ? (j % 2 === 0 ? 2 : 3) : 4;
      const svc = (j % 8) + 1;
      const price = svcs[svc-1][2];
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      const emp = (j % 3) + 2;
      const hour = 8 + (j * 2) % 9;
      const info = bookStmt.run(cust, veh, svc, emp, dateStr, `${hour}:00`, status);
      if (status === 'completed') {
        payStmt.run(info.lastInsertRowid, price, methods[j % 4], `RCP-${++receiptNum}`);
      }
    }
  }

  const invItems = [
    ['Car Shampoo','soap',50,'litres',10,150,'CleanPro'],
    ['Car Wax','wax',30,'kg',5,500,'ShineWorld'],
    ['Microfiber Towels','supplies',200,'pcs',50,50,'TextilePro'],
    ['Wheel Cleaner','soap',20,'litres',5,200,'CleanPro'],
    ['Dashboard Polish','supplies',15,'litres',5,300,'ShineWorld'],
    ['Air Freshener','supplies',100,'pcs',20,80,'FreshCo'],
    ['Vacuum Bags','equipment',40,'pcs',10,120,'VacuParts'],
    ['Brushes (Set)','equipment',25,'sets',5,450,'ToolMart'],
    ['Tire Shine Spray','supplies',18,'litres',5,250,'ShineWorld'],
    ['Glass Cleaner','supplies',22,'litres',5,180,'CleanPro'],
  ];
  const todayStr = new Date().toISOString().split('T')[0];
  const invStmt = db.prepare('INSERT INTO inventory (item_name,category,quantity,unit,min_quantity,price_per_unit,supplier,last_restocked) VALUES (?,?,?,?,?,?,?,?)');
  invItems.forEach(args => invStmt.run(...args, todayStr));

  // Attendance for this week
  const empIds = [1,2,3,4];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    empIds.forEach(eid => {
      const present = Math.random() > 0.15;
      db.prepare('INSERT OR IGNORE INTO attendance (employee_id,date,check_in,check_out,status) VALUES (?,?,?,?,?)').run(
        eid, dateStr, present ? '08:00' : null, present ? '17:00' : null, present ? (Math.random()>0.9 ? 'late':'present') : 'absent'
      );
    });
  }
}
seed();

// ─── AUTH MIDDLEWARE ──────────────────────────────────────────────────────────

function auth(requiredRoles = []) {
  return (req, res, next) => {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'No token provided' });
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = payload;
      if (requiredRoles.length && !requiredRoles.includes(payload.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }
      next();
    } catch {
      return res.status(401).json({ error: 'Invalid token' });
    }
  };
}

const ADMIN_ROLES = ['admin', 'manager'];
const STAFF_ROLES = ['admin', 'manager', 'cashier', 'employee'];

// ─── AUTH ROUTES ─────────────────────────────────────────────────────────────

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role = 'customer' } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  const safeRole = ['customer'].includes(role) ? role : 'customer';
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)').run(name, email, hash, safeRole);
    if (safeRole === 'customer') {
      db.prepare('INSERT INTO customers (user_id,full_name,email) VALUES (?,?,?)').run(result.lastInsertRowid, name, email);
    }
    const user = db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(result.lastInsertRowid);
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get('/api/auth/me', auth(), (req, res) => {
  const user = db.prepare('SELECT id,name,email,role,created_at FROM users WHERE id=?').get(req.user.id);
  res.json(user);
});

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

app.get('/api/dashboard/stats', auth(), (req, res) => {
  const totalCustomers = db.prepare('SELECT COUNT(*) as c FROM customers').get().c;
  const totalVehicles  = db.prepare('SELECT COUNT(*) as c FROM vehicles').get().c;
  const totalBookings  = db.prepare('SELECT COUNT(*) as c FROM bookings').get().c;
  const pendingBookings= db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status='pending'").get().c;
  const todayRevenue   = db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM payments WHERE date(payment_date)=date('now')").get().t;
  const monthRevenue   = db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM payments WHERE strftime('%Y-%m',payment_date)=strftime('%Y-%m','now')").get().t;
  const totalEmployees = db.prepare('SELECT COUNT(*) as c FROM employees WHERE status=?').get('active').c;
  const completedToday = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status='completed' AND date(created_at)=date('now')").get().c;
  const recentBookings = db.prepare(`
    SELECT b.id, c.full_name, v.plate_number, s.service_name, b.status, b.booking_date, b.booking_time
    FROM bookings b
    LEFT JOIN customers c ON b.customer_id=c.id
    LEFT JOIN vehicles v ON b.vehicle_id=v.id
    LEFT JOIN services s ON b.service_id=s.id
    ORDER BY b.created_at DESC LIMIT 8
  `).all();
  const revenueChart = db.prepare(`
    SELECT date(payment_date) as day, COALESCE(SUM(amount),0) as total
    FROM payments WHERE payment_date >= date('now','-29 days')
    GROUP BY day ORDER BY day
  `).all();
  const topServices = db.prepare(`
    SELECT s.service_name, COUNT(b.id) as count, COALESCE(SUM(p.amount),0) as revenue
    FROM bookings b
    JOIN services s ON b.service_id=s.id
    LEFT JOIN payments p ON p.booking_id=b.id
    GROUP BY s.id ORDER BY count DESC LIMIT 5
  `).all();
  res.json({ totalCustomers, totalVehicles, totalBookings, pendingBookings, todayRevenue, monthRevenue, totalEmployees, completedToday, recentBookings, revenueChart, topServices });
});

// ─── CUSTOMERS ────────────────────────────────────────────────────────────────

app.get('/api/customers', auth(STAFF_ROLES), (req, res) => {
  const { search } = req.query;
  let sql = 'SELECT c.*, COUNT(v.id) as vehicle_count FROM customers c LEFT JOIN vehicles v ON v.customer_id=c.id';
  const params = [];
  if (search) { sql += ' WHERE c.full_name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?'; params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  sql += ' GROUP BY c.id ORDER BY c.created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/customers/:id', auth(STAFF_ROLES), (req, res) => {
  const c = db.prepare('SELECT * FROM customers WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Not found' });
  c.vehicles = db.prepare('SELECT * FROM vehicles WHERE customer_id=?').all(req.params.id);
  c.bookings = db.prepare(`SELECT b.*,s.service_name FROM bookings b LEFT JOIN services s ON b.service_id=s.id WHERE b.customer_id=? ORDER BY b.created_at DESC LIMIT 10`).all(req.params.id);
  res.json(c);
});

app.post('/api/customers', auth(STAFF_ROLES), (req, res) => {
  const { full_name, phone, email, address, membership_type='none' } = req.body;
  if (!full_name) return res.status(400).json({ error: 'Name required' });
  const r = db.prepare('INSERT INTO customers (full_name,phone,email,address,membership_type) VALUES (?,?,?,?,?)').run(full_name,phone,email,address,membership_type);
  res.json(db.prepare('SELECT * FROM customers WHERE id=?').get(r.lastInsertRowid));
});

app.put('/api/customers/:id', auth(STAFF_ROLES), (req, res) => {
  const { full_name, phone, email, address, membership_type, loyalty_points } = req.body;
  db.prepare('UPDATE customers SET full_name=?,phone=?,email=?,address=?,membership_type=?,loyalty_points=? WHERE id=?')
    .run(full_name,phone,email,address,membership_type,loyalty_points,req.params.id);
  res.json(db.prepare('SELECT * FROM customers WHERE id=?').get(req.params.id));
});

app.delete('/api/customers/:id', auth(ADMIN_ROLES), (req, res) => {
  db.prepare('DELETE FROM customers WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// ─── VEHICLES ─────────────────────────────────────────────────────────────────

app.get('/api/vehicles', auth(STAFF_ROLES), (req, res) => {
  const { customer_id, search } = req.query;
  let sql = `SELECT v.*, c.full_name as customer_name FROM vehicles v LEFT JOIN customers c ON v.customer_id=c.id`;
  const params = [];
  const wheres = [];
  if (customer_id) { wheres.push('v.customer_id=?'); params.push(customer_id); }
  if (search) { wheres.push('(v.plate_number LIKE ? OR v.model LIKE ? OR c.full_name LIKE ?)'); params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  if (wheres.length) sql += ' WHERE ' + wheres.join(' AND ');
  sql += ' ORDER BY v.created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/vehicles', auth(STAFF_ROLES), (req, res) => {
  const { customer_id, plate_number, model, vehicle_type, color } = req.body;
  if (!customer_id || !plate_number) return res.status(400).json({ error: 'Customer and plate required' });
  const r = db.prepare('INSERT INTO vehicles (customer_id,plate_number,model,vehicle_type,color) VALUES (?,?,?,?,?)').run(customer_id,plate_number,model,vehicle_type,color);
  res.json(db.prepare('SELECT v.*,c.full_name as customer_name FROM vehicles v LEFT JOIN customers c ON v.customer_id=c.id WHERE v.id=?').get(r.lastInsertRowid));
});

app.put('/api/vehicles/:id', auth(STAFF_ROLES), (req, res) => {
  const { plate_number, model, vehicle_type, color, customer_id } = req.body;
  db.prepare('UPDATE vehicles SET plate_number=?,model=?,vehicle_type=?,color=?,customer_id=? WHERE id=?').run(plate_number,model,vehicle_type,color,customer_id,req.params.id);
  res.json(db.prepare('SELECT v.*,c.full_name as customer_name FROM vehicles v LEFT JOIN customers c ON v.customer_id=c.id WHERE v.id=?').get(req.params.id));
});

app.delete('/api/vehicles/:id', auth(ADMIN_ROLES), (req, res) => {
  db.prepare('DELETE FROM vehicles WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// ─── SERVICES ─────────────────────────────────────────────────────────────────

app.get('/api/services', (req, res) => {
  const onlyActive = req.query.active === '1';
  let sql = 'SELECT * FROM services';
  if (onlyActive) sql += ' WHERE active=1';
  sql += ' ORDER BY price ASC';
  res.json(db.prepare(sql).all());
});

app.post('/api/services', auth(ADMIN_ROLES), (req, res) => {
  const { service_name, price, description, duration_minutes=30 } = req.body;
  if (!service_name || price == null) return res.status(400).json({ error: 'Name and price required' });
  const r = db.prepare('INSERT INTO services (service_name,price,description,duration_minutes) VALUES (?,?,?,?)').run(service_name,price,description,duration_minutes);
  res.json(db.prepare('SELECT * FROM services WHERE id=?').get(r.lastInsertRowid));
});

app.put('/api/services/:id', auth(ADMIN_ROLES), (req, res) => {
  const { service_name, price, description, duration_minutes, active } = req.body;
  db.prepare('UPDATE services SET service_name=?,price=?,description=?,duration_minutes=?,active=? WHERE id=?').run(service_name,price,description,duration_minutes,active,req.params.id);
  res.json(db.prepare('SELECT * FROM services WHERE id=?').get(req.params.id));
});

app.delete('/api/services/:id', auth(ADMIN_ROLES), (req, res) => {
  db.prepare('DELETE FROM services WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// ─── BOOKINGS ─────────────────────────────────────────────────────────────────

const bookingSelect = `
  SELECT b.*, c.full_name as customer_name, v.plate_number, v.model, v.vehicle_type,
         s.service_name, s.price as service_price, e.name as employee_name
  FROM bookings b
  LEFT JOIN customers c ON b.customer_id=c.id
  LEFT JOIN vehicles v ON b.vehicle_id=v.id
  LEFT JOIN services s ON b.service_id=s.id
  LEFT JOIN employees e ON b.assigned_employee_id=e.id
`;

app.get('/api/bookings', auth(), (req, res) => {
  const { status, date, search } = req.query;
  let sql = bookingSelect;
  const params = [];
  const wheres = [];
  if (req.user.role === 'customer') {
    const cust = db.prepare('SELECT id FROM customers WHERE user_id=?').get(req.user.id);
    if (cust) { wheres.push('b.customer_id=?'); params.push(cust.id); }
    else return res.json([]);
  } else if (req.user.role === 'employee') {
    const emp = db.prepare('SELECT id FROM employees WHERE user_id=?').get(req.user.id);
    if (emp) { wheres.push('b.assigned_employee_id=?'); params.push(emp.id); }
  }
  if (status) { wheres.push('b.status=?'); params.push(status); }
  if (date)   { wheres.push('b.booking_date=?'); params.push(date); }
  if (search) { wheres.push('(c.full_name LIKE ? OR v.plate_number LIKE ? OR s.service_name LIKE ?)'); params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  if (wheres.length) sql += ' WHERE ' + wheres.join(' AND ');
  sql += ' ORDER BY b.booking_date DESC, b.booking_time DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/bookings/:id', auth(), (req, res) => {
  const b = db.prepare(bookingSelect + ' WHERE b.id=?').get(req.params.id);
  if (!b) return res.status(404).json({ error: 'Not found' });
  b.payment = db.prepare('SELECT * FROM payments WHERE booking_id=?').get(req.params.id);
  res.json(b);
});

app.post('/api/bookings', auth(), (req, res) => {
  const { customer_id, vehicle_id, service_id, assigned_employee_id, booking_date, booking_time, notes } = req.body;
  if (!customer_id || !vehicle_id || !service_id || !booking_date) return res.status(400).json({ error: 'Required fields missing' });
  const r = db.prepare('INSERT INTO bookings (customer_id,vehicle_id,service_id,assigned_employee_id,booking_date,booking_time,notes) VALUES (?,?,?,?,?,?,?)')
    .run(customer_id,vehicle_id,service_id,assigned_employee_id||null,booking_date,booking_time,notes);
  res.json(db.prepare(bookingSelect + ' WHERE b.id=?').get(r.lastInsertRowid));
});

app.put('/api/bookings/:id', auth(STAFF_ROLES), (req, res) => {
  const { customer_id, vehicle_id, service_id, assigned_employee_id, booking_date, booking_time, status, notes } = req.body;
  db.prepare('UPDATE bookings SET customer_id=?,vehicle_id=?,service_id=?,assigned_employee_id=?,booking_date=?,booking_time=?,status=?,notes=? WHERE id=?')
    .run(customer_id,vehicle_id,service_id,assigned_employee_id,booking_date,booking_time,status,notes,req.params.id);
  res.json(db.prepare(bookingSelect + ' WHERE b.id=?').get(req.params.id));
});

app.patch('/api/bookings/:id/status', auth(), (req, res) => {
  const { status } = req.body;
  const allowed = ['pending','approved','in_progress','completed','cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  db.prepare('UPDATE bookings SET status=? WHERE id=?').run(status, req.params.id);
  res.json(db.prepare(bookingSelect + ' WHERE b.id=?').get(req.params.id));
});

app.delete('/api/bookings/:id', auth(ADMIN_ROLES), (req, res) => {
  db.prepare('DELETE FROM bookings WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// ─── PAYMENTS ─────────────────────────────────────────────────────────────────

app.get('/api/payments', auth(STAFF_ROLES), (req, res) => {
  const { search, method } = req.query;
  let sql = `SELECT p.*, c.full_name as customer_name, s.service_name FROM payments p
    LEFT JOIN bookings b ON p.booking_id=b.id
    LEFT JOIN customers c ON b.customer_id=c.id
    LEFT JOIN services s ON b.service_id=s.id`;
  const params = [];
  const wheres = [];
  if (method) { wheres.push('p.payment_method=?'); params.push(method); }
  if (search)  { wheres.push('(c.full_name LIKE ? OR p.receipt_number LIKE ?)'); params.push(`%${search}%`,`%${search}%`); }
  if (wheres.length) sql += ' WHERE ' + wheres.join(' AND ');
  sql += ' ORDER BY p.payment_date DESC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/payments', auth(STAFF_ROLES), (req, res) => {
  const { booking_id, amount, payment_method='cash' } = req.body;
  if (!booking_id || !amount) return res.status(400).json({ error: 'Booking and amount required' });
  const receipt = `RCP-${Date.now()}`;
  const r = db.prepare('INSERT INTO payments (booking_id,amount,payment_method,receipt_number) VALUES (?,?,?,?)').run(booking_id,amount,payment_method,receipt);
  db.prepare("UPDATE bookings SET status='completed' WHERE id=?").run(booking_id);
  // Award loyalty points (1 point per 100 spent)
  const booking = db.prepare('SELECT customer_id FROM bookings WHERE id=?').get(booking_id);
  if (booking) db.prepare('UPDATE customers SET loyalty_points=loyalty_points+? WHERE id=?').run(Math.floor(amount/100), booking.customer_id);
  res.json(db.prepare('SELECT * FROM payments WHERE id=?').get(r.lastInsertRowid));
});

app.get('/api/payments/booking/:bookingId', auth(), (req, res) => {
  res.json(db.prepare('SELECT * FROM payments WHERE booking_id=?').get(req.params.bookingId));
});

// ─── EMPLOYEES ────────────────────────────────────────────────────────────────

app.get('/api/employees', auth(ADMIN_ROLES), (req, res) => {
  const { search } = req.query;
  let sql = 'SELECT * FROM employees';
  const params = [];
  if (search) { sql += ' WHERE name LIKE ? OR role LIKE ? OR phone LIKE ?'; params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  sql += ' ORDER BY name ASC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/employees', auth(ADMIN_ROLES), (req, res) => {
  const { name, role, phone, salary, hire_date } = req.body;
  if (!name || !role) return res.status(400).json({ error: 'Name and role required' });
  const r = db.prepare('INSERT INTO employees (name,role,phone,salary,hire_date) VALUES (?,?,?,?,?)').run(name,role,phone,salary,hire_date);
  res.json(db.prepare('SELECT * FROM employees WHERE id=?').get(r.lastInsertRowid));
});

app.put('/api/employees/:id', auth(ADMIN_ROLES), (req, res) => {
  const { name, role, phone, salary, hire_date, status } = req.body;
  db.prepare('UPDATE employees SET name=?,role=?,phone=?,salary=?,hire_date=?,status=? WHERE id=?').run(name,role,phone,salary,hire_date,status,req.params.id);
  res.json(db.prepare('SELECT * FROM employees WHERE id=?').get(req.params.id));
});

app.delete('/api/employees/:id', auth(ADMIN_ROLES), (req, res) => {
  db.prepare('DELETE FROM employees WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// ─── ATTENDANCE ───────────────────────────────────────────────────────────────

app.get('/api/attendance', auth(ADMIN_ROLES), (req, res) => {
  const { date, employee_id } = req.query;
  let sql = 'SELECT a.*, e.name as employee_name, e.role as employee_role FROM attendance a JOIN employees e ON a.employee_id=e.id';
  const params = [];
  const wheres = [];
  if (date) { wheres.push('a.date=?'); params.push(date); }
  if (employee_id) { wheres.push('a.employee_id=?'); params.push(employee_id); }
  if (wheres.length) sql += ' WHERE ' + wheres.join(' AND ');
  sql += ' ORDER BY a.date DESC, e.name ASC';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/attendance', auth(ADMIN_ROLES), (req, res) => {
  const { employee_id, date, check_in, check_out, status } = req.body;
  const existing = db.prepare('SELECT id FROM attendance WHERE employee_id=? AND date=?').get(employee_id, date);
  if (existing) {
    db.prepare('UPDATE attendance SET check_in=?,check_out=?,status=? WHERE id=?').run(check_in,check_out,status,existing.id);
    return res.json(db.prepare('SELECT * FROM attendance WHERE id=?').get(existing.id));
  }
  const r = db.prepare('INSERT INTO attendance (employee_id,date,check_in,check_out,status) VALUES (?,?,?,?,?)').run(employee_id,date,check_in,check_out,status);
  res.json(db.prepare('SELECT * FROM attendance WHERE id=?').get(r.lastInsertRowid));
});

// ─── INVENTORY ────────────────────────────────────────────────────────────────

app.get('/api/inventory', auth(STAFF_ROLES), (req, res) => {
  const { search, low_stock } = req.query;
  let sql = 'SELECT * FROM inventory';
  const params = [];
  const wheres = [];
  if (search) { wheres.push('(item_name LIKE ? OR category LIKE ? OR supplier LIKE ?)'); params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  if (low_stock === '1') wheres.push('quantity <= min_quantity');
  if (wheres.length) sql += ' WHERE ' + wheres.join(' AND ');
  sql += ' ORDER BY category, item_name';
  res.json(db.prepare(sql).all(...params));
});

app.post('/api/inventory', auth(ADMIN_ROLES), (req, res) => {
  const { item_name, category, quantity, unit, min_quantity, price_per_unit, supplier } = req.body;
  if (!item_name) return res.status(400).json({ error: 'Item name required' });
  const today = new Date().toISOString().split('T')[0];
  const r = db.prepare('INSERT INTO inventory (item_name,category,quantity,unit,min_quantity,price_per_unit,supplier,last_restocked) VALUES (?,?,?,?,?,?,?,?)').run(item_name,category,quantity,unit,min_quantity,price_per_unit,supplier,today);
  res.json(db.prepare('SELECT * FROM inventory WHERE id=?').get(r.lastInsertRowid));
});

app.put('/api/inventory/:id', auth(ADMIN_ROLES), (req, res) => {
  const { item_name, category, quantity, unit, min_quantity, price_per_unit, supplier } = req.body;
  const todayUpd = new Date().toISOString().split('T')[0];
  db.prepare('UPDATE inventory SET item_name=?,category=?,quantity=?,unit=?,min_quantity=?,price_per_unit=?,supplier=?,last_restocked=? WHERE id=?').run(item_name,category,quantity,unit,min_quantity,price_per_unit,supplier,todayUpd,req.params.id);
  res.json(db.prepare('SELECT * FROM inventory WHERE id=?').get(req.params.id));
});

app.delete('/api/inventory/:id', auth(ADMIN_ROLES), (req, res) => {
  db.prepare('DELETE FROM inventory WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// ─── REPORTS ──────────────────────────────────────────────────────────────────

app.get('/api/reports/overview', auth(ADMIN_ROLES), (req, res) => {
  const { period = '30' } = req.query;
  const days = parseInt(period) || 30;

  const revenue = db.prepare(`
    SELECT date(payment_date) as day, COALESCE(SUM(amount),0) as total, COUNT(*) as transactions
    FROM payments WHERE payment_date >= date('now',?)
    GROUP BY day ORDER BY day
  `).all(`-${days} days`);

  const byService = db.prepare(`
    SELECT s.service_name, COUNT(b.id) as bookings, COALESCE(SUM(p.amount),0) as revenue
    FROM bookings b JOIN services s ON b.service_id=s.id
    LEFT JOIN payments p ON p.booking_id=b.id
    WHERE b.created_at >= date('now',?)
    GROUP BY s.id ORDER BY revenue DESC
  `).all(`-${days} days`);

  const byStatus = db.prepare(`
    SELECT status, COUNT(*) as count FROM bookings
    WHERE created_at >= date('now',?) GROUP BY status
  `).all(`-${days} days`);

  const byMethod = db.prepare(`
    SELECT payment_method, COUNT(*) as count, SUM(amount) as total
    FROM payments WHERE payment_date >= date('now',?) GROUP BY payment_method
  `).all(`-${days} days`);

  const topCustomers = db.prepare(`
    SELECT c.full_name, c.membership_type, COUNT(b.id) as visits, COALESCE(SUM(p.amount),0) as spent
    FROM customers c JOIN bookings b ON b.customer_id=c.id
    LEFT JOIN payments p ON p.booking_id=b.id
    WHERE b.created_at >= date('now',?)
    GROUP BY c.id ORDER BY spent DESC LIMIT 10
  `).all(`-${days} days`);

  const empPerformance = db.prepare(`
    SELECT e.name, e.role, COUNT(b.id) as jobs, COALESCE(SUM(p.amount),0) as revenue_generated
    FROM employees e JOIN bookings b ON b.assigned_employee_id=e.id
    LEFT JOIN payments p ON p.booking_id=b.id
    WHERE b.created_at >= date('now',?)
    GROUP BY e.id ORDER BY jobs DESC
  `).all(`-${days} days`);

  const summary = db.prepare(`
    SELECT COALESCE(SUM(amount),0) as total_revenue, COUNT(*) as total_payments
    FROM payments WHERE payment_date >= date('now',?)
  `).get(`-${days} days`);

  res.json({ revenue, byService, byStatus, byMethod, topCustomers, empPerformance, summary, period: days });
});

// ─── SETTINGS ─────────────────────────────────────────────────────────────────

app.get('/api/users', auth(ADMIN_ROLES), (req, res) => {
  res.json(db.prepare('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC').all());
});

app.put('/api/users/:id/role', auth(['admin']), (req, res) => {
  const { role } = req.body;
  const allowed = ['admin','manager','cashier','employee','customer'];
  if (!allowed.includes(role)) return res.status(400).json({ error: 'Invalid role' });
  db.prepare('UPDATE users SET role=? WHERE id=?').run(role, req.params.id);
  res.json({ success: true });
});

app.put('/api/auth/change-password', auth(), (req, res) => {
  const { current_password, new_password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!bcrypt.compareSync(current_password, user.password)) return res.status(401).json({ error: 'Current password incorrect' });
  db.prepare('UPDATE users SET password=? WHERE id=?').run(bcrypt.hashSync(new_password, 10), req.user.id);
  res.json({ success: true });
});

// ─── CATCH-ALL SPA ────────────────────────────────────────────────────────────

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(__dirname, 'carwash', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🚗 Car Wash Management System running at http://localhost:${PORT}\n`);
  console.log('Default accounts:');
  console.log('  Admin:    admin@carwash.com     / admin123');
  console.log('  Manager:  manager@carwash.com   / manager123');
  console.log('  Cashier:  cashier@carwash.com   / cashier123');
  console.log('  Employee: employee@carwash.com  / employee123');
  console.log('  Customer: customer@carwash.com  / customer123\n');
});
