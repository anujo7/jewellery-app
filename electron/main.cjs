const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const isDev = !app.isPackaged;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 750,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'default',
    show: false,
    backgroundColor: '#f9fafb',
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5174');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });
}

app.whenReady().then(() => {
  createWindow();
  setupIpcHandlers();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ─── Database Setup ───────────────────────────────────────────────────────────
let db;

function getDb() {
  if (db) return db;
  const Database = require('better-sqlite3');
  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'jewellery.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  runMigrations(db);
  return db;
}

function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL DEFAULT '',
      last_name TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      phone TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS debt_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      item_description TEXT NOT NULL,
      weight_grams REAL NOT NULL,
      purity TEXT NOT NULL,
      amount_given REAL NOT NULL,
      interest_rate REAL DEFAULT 0,
      date_given TEXT NOT NULL,
      due_date TEXT,
      status TEXT DEFAULT 'Active',
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    );

    CREATE TABLE IF NOT EXISTS repayments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      debt_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (debt_id) REFERENCES debt_records(id)
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      customer_name TEXT,
      item_description TEXT NOT NULL,
      weight_grams REAL NOT NULL,
      purity TEXT NOT NULL,
      gold_rate REAL NOT NULL,
      rate_unit TEXT DEFAULT 'per_gram',
      making_charges REAL DEFAULT 0,
      making_charges_type TEXT DEFAULT 'fixed',
      gst_percent REAL DEFAULT 3,
      total_amount REAL NOT NULL,
      payment_mode TEXT DEFAULT 'Cash',
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
  `);

  // Safe migrations for existing databases
  const cols = db.prepare("PRAGMA table_info(customers)").all().map(c => c.name);
  if (!cols.includes('first_name')) {
    db.exec("ALTER TABLE customers ADD COLUMN first_name TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes('last_name')) {
    db.exec("ALTER TABLE customers ADD COLUMN last_name TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.includes('address')) {
    db.exec("ALTER TABLE customers ADD COLUMN address TEXT");
  }
  if (!cols.includes('aadhaar_image')) {
    db.exec("ALTER TABLE customers ADD COLUMN aadhaar_image BLOB");
  }

  // Seed default settings if not present
  const defaults = {
    shop_name: 'माते श्री',
    password_hash: '',
    reset_key: '',
    first_run: 'true',
    purity_options: JSON.stringify(['24K (999)', '22K (916)', '18K (750)', '14K (585)', '10K (417)', 'Silver 925', 'Silver 999']),
    default_gst: '3',
    default_interest_rate: '2',
    gold_rate_unit: 'per_gram',
    currency: '₹',
  };

  const insertSetting = db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`);
  for (const [k, v] of Object.entries(defaults)) {
    insertSetting.run(k, v);
  }
}

// ─── IPC Handlers ─────────────────────────────────────────────────────────────
function setupIpcHandlers() {
  // Settings
  ipcMain.handle('settings:get', (_, key) => {
    const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : null;
  });

  ipcMain.handle('settings:getAll', () => {
    const rows = getDb().prepare('SELECT key, value FROM settings').all();
    return Object.fromEntries(rows.map(r => [r.key, r.value]));
  });

  ipcMain.handle('settings:set', (_, key, value) => {
    getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
    return true;
  });

  // Auth
  ipcMain.handle('auth:isFirstRun', () => {
    const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get('first_run');
    return row ? row.value === 'true' : true;
  });

  ipcMain.handle('auth:setup', (_, shopName, passwordHash, resetKey) => {
    const db = getDb();
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('shop_name', shopName);
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('password_hash', passwordHash);
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('reset_key', resetKey);
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('first_run', 'false');
    return true;
  });

  ipcMain.handle('auth:getPasswordHash', () => {
    const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get('password_hash');
    return row ? row.value : '';
  });

  ipcMain.handle('auth:getResetKey', () => {
    const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get('reset_key');
    return row ? row.value : '';
  });

  ipcMain.handle('auth:updatePassword', (_, newHash) => {
    getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('password_hash', newHash);
    return true;
  });

  // Customers
  ipcMain.handle('customers:getAll', () => {
    return getDb().prepare('SELECT * FROM customers ORDER BY first_name, last_name').all();
  });

  ipcMain.handle('customers:add', (_, firstName, lastName, phone) => {
    const fullName = (firstName + ' ' + lastName).trim();
    const result = getDb().prepare(
      'INSERT INTO customers (first_name, last_name, name, phone) VALUES (?, ?, ?, ?)'
    ).run(firstName || '', lastName || '', fullName, phone || '');
    return result.lastInsertRowid;
  });

  ipcMain.handle('customers:search', (_, query) => {
    const q = '%' + query + '%';
    return getDb().prepare(
      'SELECT * FROM customers WHERE first_name LIKE ? OR last_name LIKE ? OR name LIKE ? OR phone LIKE ? ORDER BY first_name, last_name LIMIT 20'
    ).all(q, q, q, q);
  });

  // Debt Records
  ipcMain.handle('debt:getAll', () => {
    return getDb().prepare(`
      SELECT d.*,
        c.name as customer_name, c.first_name as customer_first_name,
        c.last_name as customer_last_name, c.phone as customer_phone,
        c.address as customer_address, c.aadhaar_image as customer_aadhaar_image,
        COALESCE((SELECT SUM(amount) FROM repayments WHERE debt_id = d.id), 0) as total_repaid
      FROM debt_records d
      JOIN customers c ON d.customer_id = c.id
      ORDER BY d.date_given DESC
    `).all();
  });

  ipcMain.handle('debt:getById', (_, id) => {
    return getDb().prepare(`
      SELECT d.*,
        c.name as customer_name, c.first_name as customer_first_name,
        c.last_name as customer_last_name, c.phone as customer_phone,
        c.address as customer_address, c.aadhaar_image as customer_aadhaar_image,
        COALESCE((SELECT SUM(amount) FROM repayments WHERE debt_id = d.id), 0) as total_repaid
      FROM debt_records d
      JOIN customers c ON d.customer_id = c.id
      WHERE d.id = ?
    `).get(id);
  });

  ipcMain.handle('debt:add', (_, record) => {
    const { customer_first_name, customer_last_name, customer_phone, customer_address,
      aadhaar_image, item_description, weight_grams, purity, amount_given,
      interest_rate, date_given, due_date, notes } = record;
    const fullName = ((customer_first_name || '') + ' ' + (customer_last_name || '')).trim();
    const db = getDb();
    let customer = db.prepare('SELECT * FROM customers WHERE first_name = ? AND last_name = ?')
      .get(customer_first_name || '', customer_last_name || '');
    if (!customer) {
      const res = db.prepare(
        'INSERT INTO customers (first_name, last_name, name, phone, address, aadhaar_image) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(customer_first_name || '', customer_last_name || '', fullName, customer_phone || '',
        customer_address || null, aadhaar_image || null);
      customer = { id: res.lastInsertRowid };
    } else {
      // Update existing customer with new info if provided
      const updates = [];
      const params = [];
      if (customer_phone && customer_phone !== customer.phone) {
        updates.push('phone = ?');
        params.push(customer_phone);
      }
      if (customer_address && customer_address !== customer.address) {
        updates.push('address = ?');
        params.push(customer_address);
      }
      if (aadhaar_image && !customer.aadhaar_image) {
        updates.push('aadhaar_image = ?');
        params.push(aadhaar_image);
      }
      if (updates.length > 0) {
        params.push(customer.id);
        db.prepare(`UPDATE customers SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      }
    }
    const result = db.prepare(`
      INSERT INTO debt_records (customer_id, item_description, weight_grams, purity, amount_given,
        interest_rate, date_given, due_date, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
    `).run(customer.id, item_description, weight_grams, purity, amount_given,
      interest_rate || 0, date_given, due_date || null, notes || '');
    return result.lastInsertRowid;
  });

  ipcMain.handle('debt:update', (_, id, record) => {
    const db = getDb();
    const { customer_first_name, customer_last_name, customer_phone,
      item_description, weight_grams, purity, amount_given, interest_rate,
      date_given, due_date, notes, status } = record;

    // Update customer fields if provided
    if (customer_first_name !== undefined || customer_last_name !== undefined || customer_address !== undefined) {
      const debtRow = db.prepare('SELECT customer_id FROM debt_records WHERE id = ?').get(id);
      if (debtRow) {
        const fullName = ((customer_first_name || '') + ' ' + (customer_last_name || '')).trim();
        const existingCustomer = db.prepare('SELECT * FROM customers WHERE id = ?').get(debtRow.customer_id);
        db.prepare(`UPDATE customers SET first_name=COALESCE(?, first_name), last_name=COALESCE(?, last_name),
          name=COALESCE(?, name), phone=COALESCE(NULLIF(?, ''), phone),
          address=COALESCE(NULLIF(?, ''), address) WHERE id=?`)
          .run(customer_first_name || null, customer_last_name || null, fullName || null,
            customer_phone || '', customer_address || '', debtRow.customer_id);
      }
    }

    const existing = db.prepare('SELECT * FROM debt_records WHERE id = ?').get(id);
    if (!existing) return false;
    db.prepare(`
      UPDATE debt_records SET item_description=?, weight_grams=?, purity=?, amount_given=?,
        interest_rate=?, date_given=?, due_date=?, notes=?, status=?
      WHERE id=?
    `).run(
      item_description   ?? existing.item_description,
      weight_grams       ?? existing.weight_grams,
      purity             ?? existing.purity,
      amount_given       ?? existing.amount_given,
      interest_rate      ?? existing.interest_rate,
      date_given         ?? existing.date_given,
      due_date !== undefined ? (due_date || null) : existing.due_date,
      notes              ?? existing.notes,
      status             ?? existing.status,
      id
    );
    return true;
  });

  ipcMain.handle('debt:delete', (_, id) => {
    const db = getDb();
    db.prepare('DELETE FROM repayments WHERE debt_id = ?').run(id);
    db.prepare('DELETE FROM debt_records WHERE id = ?').run(id);
    return true;
  });

  ipcMain.handle('debt:updateStatus', (_, id, status) => {
    getDb().prepare('UPDATE debt_records SET status = ? WHERE id = ?').run(status, id);
    return true;
  });

  // Repayments
  ipcMain.handle('repayments:getByDebtId', (_, debtId) => {
    return getDb().prepare('SELECT * FROM repayments WHERE debt_id = ? ORDER BY date DESC').all(debtId);
  });

  ipcMain.handle('repayments:add', (_, debtId, amount, date, notes) => {
    const db = getDb();
    const result = db.prepare('INSERT INTO repayments (debt_id, amount, date, notes) VALUES (?, ?, ?, ?)').run(debtId, amount, date, notes || '');
    const debt = db.prepare(`
      SELECT amount_given, COALESCE((SELECT SUM(amount) FROM repayments WHERE debt_id = ?), 0) as total_repaid
      FROM debt_records WHERE id = ?
    `).get(debtId, debtId);
    if (debt && debt.total_repaid >= debt.amount_given) {
      db.prepare('UPDATE debt_records SET status = ? WHERE id = ?').run('Closed', debtId);
    }
    return result.lastInsertRowid;
  });

  ipcMain.handle('repayments:delete', (_, id) => {
    getDb().prepare('DELETE FROM repayments WHERE id = ?').run(id);
    return true;
  });

  // Sales
  ipcMain.handle('sales:getAll', () => {
    return getDb().prepare('SELECT * FROM sales ORDER BY date DESC').all();
  });

  ipcMain.handle('sales:add', (_, record) => {
    const { date, customer_name, item_description, weight_grams, purity, gold_rate,
      rate_unit, making_charges, making_charges_type, gst_percent, total_amount, payment_mode, notes } = record;
    const result = getDb().prepare(`
      INSERT INTO sales (date, customer_name, item_description, weight_grams, purity, gold_rate,
        rate_unit, making_charges, making_charges_type, gst_percent, total_amount, payment_mode, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(date, customer_name || '', item_description, weight_grams, purity, gold_rate,
      rate_unit || 'per_gram', making_charges || 0, making_charges_type || 'fixed',
      gst_percent || 3, total_amount, payment_mode || 'Cash', notes || '');
    return result.lastInsertRowid;
  });

  ipcMain.handle('sales:update', (_, id, record) => {
    const { date, customer_name, item_description, weight_grams, purity, gold_rate,
      rate_unit, making_charges, making_charges_type, gst_percent, total_amount, payment_mode, notes } = record;
    getDb().prepare(`
      UPDATE sales SET date=?, customer_name=?, item_description=?, weight_grams=?, purity=?,
        gold_rate=?, rate_unit=?, making_charges=?, making_charges_type=?, gst_percent=?,
        total_amount=?, payment_mode=?, notes=? WHERE id=?
    `).run(date, customer_name || '', item_description, weight_grams, purity, gold_rate,
      rate_unit || 'per_gram', making_charges || 0, making_charges_type || 'fixed',
      gst_percent || 3, total_amount, payment_mode || 'Cash', notes || '', id);
    return true;
  });

  ipcMain.handle('sales:delete', (_, id) => {
    getDb().prepare('DELETE FROM sales WHERE id = ?').run(id);
    return true;
  });

  ipcMain.handle('sales:getSummary', () => {
    return getDb().prepare(`
      SELECT
        strftime('%Y-%m', date) as month,
        COUNT(*) as count,
        SUM(weight_grams) as total_weight,
        SUM(total_amount) as total_revenue
      FROM sales
      GROUP BY month
      ORDER BY month DESC
      LIMIT 12
    `).all();
  });

  // Dashboard stats
  ipcMain.handle('dashboard:stats', () => {
    const db = getDb();
    const activeDebts = db.prepare("SELECT COUNT(*) as count, COALESCE(SUM(weight_grams),0) as weight, COALESCE(SUM(amount_given),0) as amount FROM debt_records WHERE status='Active'").get();
    const todaySales = db.prepare("SELECT COUNT(*) as count, COALESCE(SUM(total_amount),0) as total FROM sales WHERE date=date('now','localtime')").get();
    const monthSales = db.prepare("SELECT COALESCE(SUM(total_amount),0) as total FROM sales WHERE strftime('%Y-%m', date)=strftime('%Y-%m', 'now','localtime')").get();
    return { activeDebts, todaySales, monthSales };
  });

  // Export CSV
  ipcMain.handle('export:debtCsv', () => {
    const rows = getDb().prepare(`
      SELECT d.*, c.name as customer_name, c.phone as customer_phone,
        COALESCE((SELECT SUM(amount) FROM repayments WHERE debt_id = d.id), 0) as total_repaid
      FROM debt_records d JOIN customers c ON d.customer_id = c.id
      ORDER BY d.date_given DESC
    `).all();
    const headers = ['ID','Customer','Phone','Item','Weight(g)','Purity','Amount Given','Interest%','Date Given','Due Date','Status','Total Repaid','Notes'];
    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push([r.id, `"${r.customer_name}"`, r.customer_phone, `"${r.item_description}"`,
        r.weight_grams, r.purity, r.amount_given, r.interest_rate, r.date_given,
        r.due_date||'', r.status, r.total_repaid, `"${r.notes||''}"`].join(','));
    }
    return lines.join('\n');
  });

  ipcMain.handle('export:salesCsv', () => {
    const rows = getDb().prepare('SELECT * FROM sales ORDER BY date DESC').all();
    const headers = ['ID','Date','Customer','Item','Weight(g)','Purity','Gold Rate','Rate Unit','Making Charges','Making Type','GST%','Total Amount','Payment Mode','Notes'];
    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push([r.id, r.date, `"${r.customer_name||''}"`, `"${r.item_description}"`,
        r.weight_grams, r.purity, r.gold_rate, r.rate_unit, r.making_charges,
        r.making_charges_type, r.gst_percent, r.total_amount, r.payment_mode, `"${r.notes||''}"`].join(','));
    }
    return lines.join('\n');
  });

  // File upload for aadhaar
  ipcMain.handle('file:selectAndRead', async () => {
    const { dialog } = require('electron');
    const fs = require('fs');
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [
        { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const buffer = fs.readFileSync(filePath);
    return { data: buffer.toString('base64'), name: path.basename(filePath) };
  });

  // Get customer by ID
  ipcMain.handle('customers:getById', (_, id) => {
    return getDb().prepare('SELECT * FROM customers WHERE id = ?').get(id);
  });
}
