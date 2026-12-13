import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { Client } = pg;

const dbConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false },
    }
  : {
      host: process.env.PGHOST || 'localhost',
      port: parseInt(process.env.PGPORT || '5432', 10),
      database: process.env.PGDATABASE || 'omnianalytics',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || 'postgres',
    };

async function run() {
  const client = new Client(dbConfig);
  await client.connect();
  console.log('✅ Connected to PostgreSQL for Milestone 3 migration & Kaggle ingestion');

  // 1. Apply updated schema (users, restock_alerts, indexes, order columns)
  const schemaPath = path.resolve(__dirname, '../../database/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await client.query(schemaSql);
  console.log('✅ Schema & SQL indexes verified.');

  // 2. Seed bcrypt-hashed users
  const adminHash = await bcrypt.hash('admin123', 10);
  const staffHash = await bcrypt.hash('staff123', 10);

  await client.query(
    `INSERT INTO users (email, password_hash, name, role, initials, title)
     VALUES
       ($1, $2, $3, $4, $5, $6),
       ($7, $8, $9, $10, $11, $12)
     ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           name = EXCLUDED.name,
           role = EXCLUDED.role,
           initials = EXCLUDED.initials,
           title = EXCLUDED.title`,
    [
      'admin@omnianalytics.com', adminHash, 'Rutu', 'admin', 'RK', 'Operations & BI Administrator',
      'staff@omnianalytics.com', staffHash, 'Priya Patel', 'employee', 'PP', 'Retail Store Associate & Inventory Staff',
    ]
  );
  console.log('✅ Seeded bcrypt-hashed users (admin@omnianalytics.com & staff@omnianalytics.com).');

  // 3. Load cleaned Kaggle dataset output
  const jsonPath = path.resolve(__dirname, '../../analytics_output.json');
  if (!fs.existsSync(jsonPath)) {
    throw new Error('analytics_output.json not found. Run python python/analytics_engine.py first.');
  }
  const analyticsData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  // Insert recent 2026 store orders across Today, Last 7 days, This month, Last quarter & This year
  const recentStoreOrders = [
    ['ORD-26120', 'Rahul Verma', 'rahul.verma@gmail.com', 'Sony WH-1000XM5 Wireless Headphones', 24999, 'Delivered', 'Bengaluru, Karnataka', 1, 0],
    ['ORD-26119', 'Sneha Kulkarni', 'sneha.k@outlook.com', 'AMOLED Smartwatch Fitness Tracker', 8999, 'Processing', 'Mumbai, Maharashtra', 1, 0],
    ['ORD-26118', 'Rohan Mehta', 'rohan.m@gmail.com', '65W USB-C GaN Fast Charger', 4998, 'Shipped', 'Delhi NCR', 2, 1],
    ['ORD-26117', 'Pooja Deshmukh', 'pooja.d@yahoo.com', 'Pure Vitamin C 20% Brightening Serum', 1798, 'Delivered', 'Pune, Maharashtra', 2, 2],
    ['ORD-26116', 'Arjun Nair', 'arjun.nair@corp.in', 'Non-Slip Eco Alignment Yoga Mat', 1999, 'Delivered', 'Hyderabad, Telangana', 1, 3],
    ['ORD-26115', 'Neha Gupta', 'neha.gupta@gmail.com', 'Digital 6-Quart Vortex Air Fryer', 6999, 'Shipped', 'Chennai, Tamil Nadu', 1, 4],
    ['ORD-26114', 'Aditya Rao', 'aditya.rao@tech.com', '32oz Insulated Stainless Steel Tumbler', 2398, 'Delivered', 'Bengaluru, Karnataka', 2, 5],
    ['ORD-26113', 'Kavita Joshi', 'kavita.j@gmail.com', 'Breathable Mesh Running Sneakers', 4299, 'Returned', 'Ahmedabad, Gujarat', 1, 6],
    ['ORD-26112', 'Vikram Singh', 'vikram.s@gmail.com', 'Heavyweight Cotton Pullover Hoodie', 2499, 'Delivered', 'Delhi NCR', 1, 8],
    ['ORD-26111', 'Ananya Iyer', 'ananya.iyer@gmail.com', 'Ceramic Ionic Hair Styling Wand', 3299, 'Delivered', 'Chennai, Tamil Nadu', 1, 9],
    ['ORD-26110', 'Karan Malhotra', 'karan.m@outlook.com', 'Vintage Canvas Commuter Backpack', 1999, 'Delivered', 'Mumbai, Maharashtra', 1, 25],
    ['ORD-26109', 'Meera Nair', 'meera.nair@gmail.com', 'Minimalist Touch LED Desk Lamp', 1899, 'Delivered', 'Bengaluru, Karnataka', 1, 45],
    ['ORD-26108', 'Siddharth Jain', 'sid.jain@gmail.com', 'Mechanical RGB Gaming Keyboard', 6499, 'Returned', 'Pune, Maharashtra', 1, 65],
    ['ORD-26107', 'Divya Sharma', 'divya.s@gmail.com', 'Artisanal Ceramic Coffee Mugs (Set of 4)', 1499, 'Delivered', 'Delhi NCR', 1, 120],
    ['ORD-26106', 'Nikhil Verma', 'nikhil.v@gmail.com', '40oz Wide-Mouth Insulated Chug Bottle', 2598, 'Delivered', 'Hyderabad, Telangana', 2, 165],
  ];

  for (const [num, cname, cemail, iname, amt, st, dest, qty, daysAgo] of recentStoreOrders) {
    await client.query(
      `INSERT INTO orders (order_number, customer_name, customer_email, item_name, total_amount, status, destination_country, items_count, source, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Store', CURRENT_TIMESTAMP - ($9 || ' days')::INTERVAL)
       ON CONFLICT (order_number) DO UPDATE
         SET created_at = EXCLUDED.created_at,
             customer_name = EXCLUDED.customer_name,
             item_name = EXCLUDED.item_name,
             total_amount = EXCLUDED.total_amount,
             status = EXCLUDED.status`,
      [num, cname, cemail, iname, amt, st, dest, qty, String(daysAgo)]
    );
  }

  // Insert Kaggle orders (preserving existing store orders)
  let insertedOrders = 0;
  for (const ord of analyticsData.kaggle_orders || []) {
    const res = await client.query(
      `INSERT INTO orders (order_number, customer_name, customer_email, item_name, total_amount, status, destination_country, items_count, source, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Kaggle Superstore', $9)
       ON CONFLICT (order_number) DO NOTHING`,
      [
        ord.order_number,
        ord.customer_name,
        ord.customer_email,
        ord.item_name,
        ord.total_amount,
        ord.status,
        ord.destination,
        ord.items_count,
        ord.created_at,
      ]
    );
    if (res.rowCount > 0) insertedOrders += 1;
  }

  // Insert Kaggle daily sales summary
  let insertedDaily = 0;
  for (const d of analyticsData.daily_series || []) {
    const res = await client.query(
      `INSERT INTO sales_analytics_daily (record_date, products_sold, product_returns, daily_revenue)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (record_date) DO UPDATE
         SET products_sold = EXCLUDED.products_sold,
             product_returns = EXCLUDED.product_returns,
             daily_revenue = EXCLUDED.daily_revenue`,
      [d.record_date, d.products_sold, d.product_returns, d.daily_revenue]
    );
    if (res.rowCount > 0) insertedDaily += 1;
  }

  const countRes = await client.query('SELECT COUNT(*) as total FROM orders');
  console.log(`✅ Loaded ${insertedOrders} new Kaggle orders (Total orders in PostgreSQL: ${countRes.rows[0].total})`);
  console.log(`✅ Upserted ${insertedDaily} Kaggle daily sales records.`);

  await client.end();
}

run().catch((err) => {
  console.error('❌ Error loading Kaggle dataset:', err.message);
  process.exit(1);
});
