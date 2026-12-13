-- OmniAnalytics PostgreSQL Database Schema (Milestone 3)
-- Interactive Visual Business Intelligence Platform for Retail & E-Commerce

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name VARCHAR(120) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'employee')),
    initials VARCHAR(5) NOT NULL,
    title VARCHAR(150) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customers (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    gender VARCHAR(10) CHECK (gender IN ('Men', 'Women', 'Other')),
    country VARCHAR(100) NOT NULL,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    sku VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(100) NOT NULL,
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (cost >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    reorder_level INTEGER NOT NULL DEFAULT 15 CHECK (reorder_level >= 0),
    solds INTEGER NOT NULL DEFAULT 0 CHECK (solds >= 0),
    location VARCHAR(100) DEFAULT 'Aisle 1 - Bay A',
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150),
    customer_email VARCHAR(150),
    item_name VARCHAR(250),
    total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
    status VARCHAR(50) DEFAULT 'Delivered' CHECK (status IN ('Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned')),
    destination_country VARCHAR(100) NOT NULL,
    items_count INTEGER DEFAULT 1,
    source VARCHAR(50) DEFAULT 'Store',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Ensure columns exist if upgrading an existing Milestone 1/2 database
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name VARCHAR(150);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email VARCHAR(150);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS item_name VARCHAR(250);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'Store';

CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS sales_analytics_daily (
    id SERIAL PRIMARY KEY,
    record_date DATE NOT NULL UNIQUE,
    products_sold INTEGER NOT NULL DEFAULT 0,
    product_returns INTEGER NOT NULL DEFAULT 0,
    daily_revenue NUMERIC(10, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS activities (
    id SERIAL PRIMARY KEY,
    user_name VARCHAR(150) NOT NULL,
    user_avatar TEXT,
    action_type VARCHAR(50) DEFAULT 'Purchased',
    target_item VARCHAR(200) NOT NULL,
    time_ago VARCHAR(50) DEFAULT 'Just now',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS top_destinations (
    id SERIAL PRIMARY KEY,
    country VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(5) NOT NULL,
    percentage INTEGER NOT NULL,
    orders_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS restock_alerts (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    sku VARCHAR(50) NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    requested_by VARCHAR(120) DEFAULT 'Priya Patel',
    status VARCHAR(30) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Acknowledged', 'Restocked')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Performance Indexes (Milestone 3 Optimization)
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_daily_date ON sales_analytics_daily(record_date ASC);
CREATE INDEX IF NOT EXISTS idx_restock_alerts_status ON restock_alerts(status);
