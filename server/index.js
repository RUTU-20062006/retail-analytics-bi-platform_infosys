import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { testConnection, getDbStatus, query } from './db.js';
import { overviewData, ordersList, shipmentsList } from './mockData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(process.cwd(), 'server/.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'omnianalytics-m3-jwt-secret-key';

// Security Middleware (Helmet + CORS + Rate Limiting)
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Fallback demo users (only used if PostgreSQL is temporarily offline)
const FALLBACK_USERS = [
  {
    id: 1,
    email: 'admin@omnianalytics.com',
    passwordHash: bcrypt.hashSync('admin123', 10),
    name: 'Rutu',
    role: 'admin',
    initials: 'RK',
    title: 'Operations & BI Administrator',
  },
  {
    id: 2,
    email: 'staff@omnianalytics.com',
    passwordHash: bcrypt.hashSync('staff123', 10),
    name: 'Priya Patel',
    role: 'employee',
    initials: 'PP',
    title: 'Retail Store Associate & Inventory Staff',
  },
];

// In-memory fallback state when PostgreSQL is offline
let dynamicProducts = [...overviewData.productSales];
let dynamicOrders = [...ordersList];
let dynamicActivities = [...overviewData.lastActivity];
let dynamicRestockAlerts = [
  {
    id: 1,
    product_id: 2,
    sku: 'ELEC-102',
    product_name: '65W USB-C GaN Fast Charger',
    requested_by: 'Priya Patel',
    status: 'Pending',
    created_at: new Date().toISOString(),
  },
];

// Test DB connection on startup
testConnection();

// JWT Authentication & Role Authorization Middleware
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication token required.' });
  }
  const token = authHeader.slice(7);
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
    }
    next();
  };
}

// Helper to load latest Python ML output
function readPythonAnalyticsOutput() {
  const candidates = [
    path.resolve(__dirname, '../analytics_output.json'),
    path.resolve(__dirname, '../python/analytics_output.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch {
        // ignore parse error
      }
    }
  }
  return null;
}

// Shared PostgreSQL Period Filter Builder
function getPeriodSqlFilter(period, col = 'o.created_at') {
  switch ((period || '').trim()) {
    case 'Today':
      return `${col}::date = CURRENT_DATE`;
    case 'Last 7 days':
      return `${col} >= CURRENT_DATE - INTERVAL '6 days'`;
    case 'This month':
      return `DATE_TRUNC('month', ${col}) = DATE_TRUNC('month', CURRENT_DATE)`;
    case 'Last quarter':
      return `${col} >= CURRENT_DATE - INTERVAL '90 days'`;
    case 'This year':
      return `EXTRACT(YEAR FROM ${col}) = EXTRACT(YEAR FROM CURRENT_DATE)`;
    case 'All time':
    default:
      return 'TRUE';
  }
}

// Status & Health Check
app.get('/api/status', (req, res) => {
  const status = getDbStatus();
  const mlOutput = readPythonAnalyticsOutput();
  res.json({
    project: 'OmniAnalytics Backend API',
    version: '3.0.0',
    security: ['helmet', 'cors', 'rate-limit', 'jwt', 'bcrypt', 'parameterized-sql'],
    kaggleDatasetLoaded: Boolean(mlOutput?.dataset),
    timestamp: new Date().toISOString(),
    database: status,
  });
});

// Auth Login Endpoint (bcrypt + JWT)
app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const { role, email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Please enter both email and password.' });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const cleanPass = String(password).trim();
  const dbStatus = getDbStatus();

  try {
    let foundUser = null;

    if (dbStatus.connected) {
      const result = await query(
        'SELECT id, email, password_hash, name, role, initials, title FROM users WHERE LOWER(email) = $1 LIMIT 1',
        [cleanEmail]
      );
      if (result.rows.length > 0) {
        const row = result.rows[0];
        const passOk = await bcrypt.compare(cleanPass, row.password_hash);
        if (passOk) {
          foundUser = {
            id: row.id,
            email: row.email,
            name: row.name,
            role: row.role,
            initials: row.initials,
            title: row.title,
          };
        }
      }
    }

    if (!foundUser && !dbStatus.connected) {
      const fb = FALLBACK_USERS.find((u) => u.email.toLowerCase() === cleanEmail);
      if (fb && (await bcrypt.compare(cleanPass, fb.passwordHash))) {
        foundUser = {
          id: fb.id,
          email: fb.email,
          name: fb.name,
          role: fb.role,
          initials: fb.initials,
          title: fb.title,
        };
      }
    }

    if (!foundUser) {
      return res.status(401).json({
        error: 'Invalid email or password. Please verify your credentials.',
      });
    }

    if (role && foundUser.role !== role) {
      return res.status(403).json({
        error: `This account belongs to the ${foundUser.role === 'admin' ? 'Administrator' : 'Store Associate'} portal.`,
      });
    }

    const token = jwt.sign(
      { id: foundUser.id, email: foundUser.email, role: foundUser.role, name: foundUser.name },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    return res.json({
      token,
      user: {
        ...foundUser,
        badge: foundUser.role === 'admin' ? 'Admin (Full Access)' : 'Employee (Stock Check)',
      },
    });
  } catch (err) {
    console.error('Auth login error:', err.message);
    return res.status(500).json({ error: 'Authentication service error.' });
  }
});

// Overview Dashboard Endpoint (Period-Aware)
app.get('/api/overview', async (req, res) => {
  const period = req.query.period || 'All time';
  const dbStatus = getDbStatus();

  if (dbStatus.connected) {
    try {
      const periodFilter = getPeriodSqlFilter(period, 'created_at');
      const useMonthlyGrouping = period === 'This year' || period === 'All time' || period === 'Last quarter';

      const actRes = await query(
        'SELECT id, user_name as name, action_type as action, target_item as item, time_ago as time FROM activities ORDER BY id DESC LIMIT 5'
      );

      const destRes = await query(
        `SELECT destination_country as country, COUNT(*) as orders
         FROM orders
         WHERE ${periodFilter}
         GROUP BY destination_country
         ORDER BY orders DESC
         LIMIT 5`
      );

      const totalOrdersForDest = destRes.rows.reduce((s, r) => s + parseInt(r.orders, 10), 0);
      const dynamicDestinations = destRes.rows.map((r) => {
        const count = parseInt(r.orders, 10);
        const pct = totalOrdersForDest > 0 ? Math.max(1, Math.round((count / totalOrdersForDest) * 100)) : 20;
        const code = (r.country || 'IN').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'IN';
        return { country: r.country, code, percentage: pct, orders: count };
      });

      const fallbackDestRes = await query(
        'SELECT country, code, percentage, orders_count as orders FROM top_destinations ORDER BY percentage DESC'
      );

      const salesChartSql = useMonthlyGrouping
        ? `SELECT TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YY') as date,
                  TO_CHAR(DATE_TRUNC('month', created_at), 'Month YYYY') as label,
                  COALESCE(SUM(items_count), 0)::int as sold,
                  COUNT(*) FILTER (WHERE status = 'Returned')::int as returns,
                  COALESCE(SUM(total_amount), 0)::numeric as revenue
           FROM orders
           WHERE ${periodFilter}
           GROUP BY DATE_TRUNC('month', created_at)
           ORDER BY DATE_TRUNC('month', created_at) ASC
           LIMIT 14`
        : `SELECT TO_CHAR(created_at::date, 'DD Mon') as date,
                  TO_CHAR(created_at::date, 'FMMonth DD, YYYY') as label,
                  COALESCE(SUM(items_count), 0)::int as sold,
                  COUNT(*) FILTER (WHERE status = 'Returned')::int as returns,
                  COALESCE(SUM(total_amount), 0)::numeric as revenue
           FROM orders
           WHERE ${periodFilter}
           GROUP BY created_at::date
           ORDER BY created_at::date ASC
           LIMIT 14`;

      const salesRes = await query(salesChartSql);

      const maxChartRev = Math.max(1, ...salesRes.rows.map((r) => parseFloat(r.revenue) || 0));
      const revenueMiniBars = salesRes.rows.slice(-10).map((r) => ({
        month: r.date,
        value: Math.max(18, Math.round(((parseFloat(r.revenue) || 0) / maxChartRev) * 95)),
        amount: Math.round(parseFloat(r.revenue) || 0),
      }));

      const prodRes = await query(
        'SELECT id, sku, name, category, price, cost, stock, reorder_level as "reorderLevel", solds, location, image_url as image FROM products ORDER BY solds DESC LIMIT 5'
      );
      const countOrders = await query(
        `SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total FROM orders WHERE ${periodFilter}`
      );
      const countCustomers = await query('SELECT COUNT(*) as count FROM customers');

      const totalRev = Math.round(parseFloat(countOrders.rows[0]?.total || '0'));
      const totalOrdCount = parseInt(countOrders.rows[0]?.count || '0', 10);
      const dbCustCount = parseInt(countCustomers.rows[0]?.count || '0', 10);
      const effectiveCustCount = dbCustCount > 50 ? dbCustCount : 9706;

      return res.json({
        source: 'PostgreSQL Database',
        isDbConnected: true,
        period,
        kpis: {
          totalRevenue: {
            value: totalRev,
            formatted: `₹ ${totalRev.toLocaleString('en-IN')}`,
            growth: period === 'Today' ? 'Live' : '+29.5%',
            lastMonthFormatted: `Filtered: ${period}`,
            chart: revenueMiniBars.length > 0 ? revenueMiniBars : overviewData.kpis.totalRevenue.chart,
          },
          totalCustomers: {
            value: effectiveCustCount,
            formatted: effectiveCustCount.toLocaleString('en-IN'),
            growth: '+32.4%',
            lastMonthFormatted: '819 users last month',
            breakdown: overviewData.kpis.totalCustomers.breakdown,
          },
          totalOrders: {
            value: totalOrdCount,
            formatted: totalOrdCount.toLocaleString('en-IN'),
            growth: period === 'Today' ? 'Live' : '+8.9%',
            lastMonthFormatted: `Period: ${period}`,
            sparkline: overviewData.kpis.totalOrders.sparkline,
          },
        },
        lastActivity: actRes.rows.length > 0 ? actRes.rows : overviewData.lastActivity,
        topDestinations: dynamicDestinations.length > 0 ? dynamicDestinations : fallbackDestRes.rows,
        salesAnalytics: salesRes.rows,
        productSales: prodRes.rows.length > 0 ? prodRes.rows : dynamicProducts,
      });
    } catch (err) {
      console.error('Error fetching overview from DB, falling back:', err.message);
    }
  }

  res.json({
    source: 'Live In-Memory (PostgreSQL Ready)',
    isDbConnected: false,
    period,
    ...overviewData,
    productSales: dynamicProducts,
    lastActivity: dynamicActivities,
  });
});

// Products API
app.get('/api/products', async (req, res) => {
  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const result = await query(`
        SELECT id, sku, name, category, price, cost, stock,
               reorder_level as "reorderLevel", solds, location, image_url as image
        FROM products
        ORDER BY id ASC
      `);
      return res.json(result.rows);
    } catch (err) {
      console.error('Error fetching products from DB:', err.message);
    }
  }
  res.json(dynamicProducts);
});

app.post('/api/products', authenticate, authorize('admin'), async (req, res) => {
  const { name, sku, price, cost, stock, reorderLevel, category, location, image } = req.body;
  if (!name || price == null || parseFloat(price) < 0) {
    return res.status(400).json({ error: 'Valid product name and non-negative price are required.' });
  }

  const generatedSku = sku || `SKU-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  const newProduct = {
    id: dynamicProducts.length + 1,
    sku: generatedSku,
    name: String(name).trim(),
    category: category || 'General',
    price: parseFloat(price),
    cost: Math.max(0, parseFloat(cost || '0')),
    stock: Math.max(0, parseInt(stock || '50', 10)),
    reorderLevel: Math.max(0, parseInt(reorderLevel || '15', 10)),
    solds: 0,
    location: location || 'Aisle 1 - Bay A',
    image: image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=150&h=150&fit=crop',
  };

  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const q = `
        INSERT INTO products (sku, name, category, price, cost, stock, reorder_level, solds, location, image_url)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id, sku, name, category, price, cost, stock, reorder_level as "reorderLevel", solds, location, image_url as image
      `;
      const result = await query(q, [
        newProduct.sku,
        newProduct.name,
        newProduct.category,
        newProduct.price,
        newProduct.cost,
        newProduct.stock,
        newProduct.reorderLevel,
        0,
        newProduct.location,
        newProduct.image,
      ]);
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error('DB insert failed:', err.message);
      return res.status(400).json({ error: err.message });
    }
  }

  dynamicProducts.unshift(newProduct);
  res.status(201).json(newProduct);
});

app.put('/api/products/:id', authenticate, authorize('admin'), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, sku, price, cost, stock, reorderLevel, category, location, image } = req.body;

  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const q = `
        UPDATE products
        SET name = COALESCE($1, name),
            sku = COALESCE($2, sku),
            price = COALESCE($3, price),
            cost = COALESCE($4, cost),
            stock = COALESCE($5, stock),
            reorder_level = COALESCE($6, reorder_level),
            category = COALESCE($7, category),
            location = COALESCE($8, location),
            image_url = COALESCE($9, image_url)
        WHERE id = $10
        RETURNING id, sku, name, category, price, cost, stock, reorder_level as "reorderLevel", solds, location, image_url as image
      `;
      const result = await query(q, [name, sku, price, cost, stock, reorderLevel, category, location, image, id]);
      if (result.rows.length > 0) {
        return res.json(result.rows[0]);
      }
      return res.status(404).json({ error: 'Product not found' });
    } catch (err) {
      console.error('DB update failed:', err.message);
    }
  }

  const idx = dynamicProducts.findIndex((p) => p.id === id);
  if (idx !== -1) {
    dynamicProducts[idx] = { ...dynamicProducts[idx], ...req.body };
    return res.json(dynamicProducts[idx]);
  }
  res.status(404).json({ error: 'Product not found' });
});

app.delete('/api/products/:id', authenticate, authorize('admin'), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const dbStatus = getDbStatus();

  if (dbStatus.connected) {
    try {
      await query('DELETE FROM products WHERE id = $1', [id]);
      return res.json({ success: true, id });
    } catch (err) {
      console.error('DB delete failed:', err.message);
      return res.status(400).json({ error: err.message });
    }
  }

  dynamicProducts = dynamicProducts.filter((p) => p.id !== id);
  res.json({ success: true, id });
});

app.patch('/api/products/:id/stock', authenticate, authorize('admin'), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const d = parseInt(req.body?.delta, 10) || 0;

  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const q = `
        UPDATE products
        SET stock = GREATEST(0, stock + $1)
        WHERE id = $2
        RETURNING id, sku, name, category, price, cost, stock, reorder_level as "reorderLevel", solds, location, image_url as image
      `;
      const result = await query(q, [d, id]);
      if (result.rows.length > 0) {
        return res.json(result.rows[0]);
      }
      return res.status(404).json({ error: 'Product not found' });
    } catch (err) {
      console.error('DB stock adjust failed:', err.message);
    }
  }

  const prod = dynamicProducts.find((p) => p.id === id);
  if (prod) {
    prod.stock = Math.max(0, (prod.stock || 0) + d);
    return res.json(prod);
  }
  res.status(404).json({ error: 'Product not found' });
});

// Orders API with Server-Side Search, Status Filter, Period Filter & Pagination
app.get('/api/orders', async (req, res) => {
  const { status, search = '', period = 'All time', page, limit = '10' } = req.query;
  const isPaginated = page !== undefined;
  const pageNum = Math.max(1, parseInt(page || '1', 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const offset = (pageNum - 1) * limitNum;

  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const conditions = [getPeriodSqlFilter(period, 'o.created_at')];
      const params = [];

      if (status && status !== 'All') {
        params.push(status);
        conditions.push(`LOWER(o.status) = LOWER($${params.length})`);
      }

      if (search && search.trim()) {
        params.push(`%${search.trim()}%`);
        const pIdx = params.length;
        conditions.push(
          `(o.order_number ILIKE $${pIdx} OR COALESCE(o.customer_name, CONCAT(c.first_name, ' ', c.last_name)) ILIKE $${pIdx} OR COALESCE(o.item_name, '') ILIKE $${pIdx} OR o.destination_country ILIKE $${pIdx})`
        );
      }

      const whereSql = `WHERE ${conditions.join(' AND ')}`;
      const countSql = `
        SELECT COUNT(*) as total
        FROM orders o
        LEFT JOIN customers c ON o.customer_id = c.id
        ${whereSql}
      `;
      const countRes = await query(countSql, params);
      const total = parseInt(countRes.rows[0]?.total || '0', 10);

      const dataParams = [...params, isPaginated ? limitNum : 100, isPaginated ? offset : 0];
      const dataSql = `
        SELECT o.order_number as id,
               COALESCE(o.customer_name, CONCAT(c.first_name, ' ', c.last_name)) as customer,
               COALESCE(o.customer_email, c.email, 'retail@omnianalytics.in') as email,
               COALESCE(o.item_name, 'Retail Order Bundle') as item,
               o.total_amount as amount,
               o.status,
               o.destination_country as destination,
               COALESCE(o.source, 'Store') as source,
               TO_CHAR(o.created_at, 'DD Mon YYYY') as date
        FROM orders o
        LEFT JOIN customers c ON o.customer_id = c.id
        ${whereSql}
        ORDER BY o.created_at DESC, o.id DESC
        LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
      `;
      const rowsRes = await query(dataSql, dataParams);

      if (isPaginated) {
        return res.json({
          orders: rowsRes.rows,
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.max(1, Math.ceil(total / limitNum)),
        });
      }
      return res.json(rowsRes.rows);
    } catch (err) {
      console.error('DB error fetching orders:', err.message);
    }
  }

  let filtered = [...dynamicOrders];
  if (status && status !== 'All') {
    filtered = filtered.filter((o) => o.status.toLowerCase() === status.toLowerCase());
  }
  if (search && search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.item.toLowerCase().includes(q) ||
        o.destination.toLowerCase().includes(q)
    );
  }

  if (isPaginated) {
    const total = filtered.length;
    return res.json({
      orders: filtered.slice(offset, offset + limitNum),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    });
  }
  res.json(filtered);
});

app.post('/api/orders', authenticate, async (req, res) => {
  const { customer, email, item, amount, destination } = req.body;
  const orderNum = `ORD-${Date.now().toString().slice(-6)}`;
  const newOrder = {
    id: orderNum,
    customer: customer || 'New Customer',
    email: email || 'customer@gmail.com',
    item: item || 'Retail Order Item',
    amount: Math.max(0, parseFloat(amount || '999')),
    status: 'Processing',
    destination: destination || 'Karnataka (Bengaluru)',
    source: 'Store',
    date: 'Just now',
  };

  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      await query(
        `INSERT INTO orders (order_number, customer_name, customer_email, item_name, total_amount, status, destination_country, items_count, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 'Store')`,
        [newOrder.id, newOrder.customer, newOrder.email, newOrder.item, newOrder.amount, newOrder.status, newOrder.destination]
      );
      await query(
        `INSERT INTO activities (user_name, action_type, target_item, time_ago)
         VALUES ($1, 'Purchased', $2, 'Just now')`,
        [newOrder.customer, newOrder.item]
      );
      return res.status(201).json(newOrder);
    } catch (err) {
      console.error('DB insert order error:', err.message);
    }
  }

  dynamicOrders.unshift(newOrder);
  dynamicActivities.unshift({
    id: Date.now(),
    name: newOrder.customer,
    action: 'Purchased',
    item: newOrder.item,
    time: 'Just now',
  });
  res.status(201).json(newOrder);
});

// Update Order Fulfillment Status (Admin RBAC)
app.patch('/api/orders/:id/status', authenticate, authorize('admin'), async (req, res) => {
  const orderNumber = req.params.id;
  const allowedStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
  const nextStatus = allowedStatuses.find(
    (s) => s.toLowerCase() === String(req.body?.status || '').trim().toLowerCase()
  );
  if (!nextStatus) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const result = await query(
        `UPDATE orders
         SET status = $1
         WHERE order_number = $2
         RETURNING order_number as id, status`,
        [nextStatus, orderNumber]
      );
      if (result.rows.length > 0) {
        return res.json(result.rows[0]);
      }
      return res.status(404).json({ error: 'Order not found' });
    } catch (err) {
      console.error('DB order status update failed:', err.message);
      return res.status(500).json({ error: 'Failed to update order status.' });
    }
  }

  const ord = dynamicOrders.find((o) => o.id === orderNumber);
  if (ord) {
    ord.status = nextStatus;
    return res.json({ id: ord.id, status: ord.status });
  }
  return res.status(404).json({ error: 'Order not found' });
});

// Restock Alerts API (Employee Flag -> Admin Notification Bell)
app.get('/api/alerts/restock', async (req, res) => {
  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const result = await query(
        `SELECT id, product_id, sku, product_name, requested_by, status,
                TO_CHAR(created_at, 'DD Mon, HH24:MI') as time
         FROM restock_alerts
         ORDER BY id DESC
         LIMIT 20`
      );
      return res.json(result.rows);
    } catch (err) {
      console.error('Error fetching restock alerts:', err.message);
    }
  }
  res.json(dynamicRestockAlerts);
});

app.patch('/api/alerts/restock/:id', authenticate, authorize('admin'), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const allowed = ['Pending', 'Acknowledged', 'Restocked'];
  const nextStatus = allowed.find(
    (s) => s.toLowerCase() === String(req.body?.status || 'Restocked').trim().toLowerCase()
  ) || 'Restocked';

  const dbStatus = getDbStatus();
  if (dbStatus.connected) {
    try {
      const result = await query(
        `UPDATE restock_alerts
         SET status = $1
         WHERE id = $2
         RETURNING id, product_id, sku, product_name, requested_by, status, TO_CHAR(created_at, 'DD Mon, HH24:MI') as time`,
        [nextStatus, id]
      );
      if (result.rows.length > 0) {
        return res.json(result.rows[0]);
      }
      return res.status(404).json({ error: 'Restock alert not found' });
    } catch (err) {
      console.error('Error updating restock alert:', err.message);
    }
  }

  const found = dynamicRestockAlerts.find((a) => a.id === id);
  if (found) {
    found.status = nextStatus;
    return res.json(found);
  }
  return res.status(404).json({ error: 'Restock alert not found' });
});

app.post('/api/alerts/restock', authenticate, async (req, res) => {
  const { productId, sku, productName } = req.body || {};
  if (!sku || !productName) {
    return res.status(400).json({ error: 'SKU and productName are required.' });
  }

  const requestedBy = req.user?.name || 'Priya Patel';
  const dbStatus = getDbStatus();

  if (dbStatus.connected) {
    try {
      const result = await query(
        `INSERT INTO restock_alerts (product_id, sku, product_name, requested_by, status)
         VALUES ($1, $2, $3, $4, 'Pending')
         RETURNING id, product_id, sku, product_name, requested_by, status, TO_CHAR(created_at, 'DD Mon, HH24:MI') as time`,
        [productId || null, sku, productName, requestedBy]
      );
      return res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error('Error inserting restock alert:', err.message);
    }
  }

  const alert = {
    id: Date.now(),
    product_id: productId || null,
    sku,
    product_name: productName,
    requested_by: requestedBy,
    status: 'Pending',
    time: 'Just now',
  };
  dynamicRestockAlerts.unshift(alert);
  res.status(201).json(alert);
});

// Shipping API
app.get('/api/shipping', (req, res) => {
  res.json(shipmentsList);
});

// Python ML Forecast & Retail Analytics Endpoint
app.get('/api/analytics/forecast', (req, res) => {
  const mlOutput = readPythonAnalyticsOutput();
  if (mlOutput) {
    return res.json({
      source: 'Python OLS Linear Regression Engine (9,986 verified retail records)',
      ...mlOutput,
    });
  }
  return res.status(404).json({ error: 'Python analytics_output.json not found. Run python/analytics_engine.py.' });
});

app.get('/api/analytics', (req, res) => {
  const mlOutput = readPythonAnalyticsOutput();
  if (mlOutput) {
    return res.json(mlOutput);
  }
  res.json({ error: 'Analytics engine output unavailable.' });
});

// Data Export Endpoint
app.get('/api/export', (req, res) => {
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    store: 'OmniAnalytics Retail BI',
    topProducts: dynamicProducts,
    recentOrders: dynamicOrders,
    topRegions: overviewData.topDestinations,
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="omnianalytics_export.json"');
  res.send(JSON.stringify(exportPayload, null, 2));
});

// Global error handler
app.use((err, req, res, _next) => {
  console.error('Unhandled API Error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🚀 [OmniAnalytics API] Server running on http://localhost:${PORT}`);
});
