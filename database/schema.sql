-- 晓枫 ERP · MySQL 8.0 数据库结构（业务表完全规范化）
-- 说明：
--   0. 共 43 张表（7 张账号/元数据表 + 36 张业务表），0 个 JSON 列。
--   1. 账号、角色、会话、公司信息在 companies / roles / role_modules / users / sessions / audit_log。
--   2. 所有账套业务数据按公司 company_id 分表保存，不再使用 company_state JSON 主存储。
--   3. 单据与明细、主数据与引用关系通过主外键、唯一约束和索引约束。
--   4. 各业务表保留 sort_order，用于还原前端数组顺序；明细表使用 line_no 还原明细顺序。

CREATE DATABASE IF NOT EXISTS xiaofeng_erp
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE xiaofeng_erp;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS companies (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  tax_rate DECIMAL(8,2) NOT NULL DEFAULT 13.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'CNY',
  address VARCHAR(255) NULL,
  phone VARCHAR(50) NULL,
  email VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_companies_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS company_settings (
  company_id VARCHAR(64) NOT NULL,
  sales_due_days INT NOT NULL DEFAULT 30,
  purchase_due_days INT NOT NULL DEFAULT 30,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (company_id),
  CONSTRAINT fk_company_settings_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  builtin TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_roles_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_modules (
  role_id VARCHAR(64) NOT NULL,
  module_id VARCHAR(64) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (role_id, module_id),
  KEY idx_role_modules_role (role_id),
  CONSTRAINT fk_role_modules_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL,
  account VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL,
  role_id VARCHAR(64) NOT NULL,
  dept VARCHAR(100) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '启用',
  employee_id VARCHAR(64) NULL,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_account (account),
  KEY idx_users_role (role_id),
  KEY idx_users_employee (employee_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  current_company_id VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY idx_sessions_user (user_id),
  KEY idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_sessions_company FOREIGN KEY (current_company_id) REFERENCES companies (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id VARCHAR(64) NULL,
  action VARCHAR(100) NOT NULL,
  detail VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_time (created_at),
  KEY idx_audit_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 基础资料
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS accounts (
  company_id VARCHAR(64) NOT NULL,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(32) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, code),
  CONSTRAINT fk_accounts_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS document_counters (
  company_id VARCHAR(64) NOT NULL,
  counter_key VARCHAR(64) NOT NULL,
  counter_value INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, counter_key),
  CONSTRAINT fk_document_counters_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customers (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  contact VARCHAR(100) NULL,
  phone VARCHAR(50) NULL,
  email VARCHAR(255) NULL,
  address VARCHAR(255) NULL,
  credit_limit DECIMAL(18,2) NULL,
  due_days INT NULL,
  status VARCHAR(20) NOT NULL DEFAULT '启用',
  note TEXT NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_customers_code (company_id, code),
  KEY idx_customers_name (company_id, name),
  CONSTRAINT fk_customers_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS suppliers (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  contact VARCHAR(100) NULL,
  phone VARCHAR(50) NULL,
  email VARCHAR(255) NULL,
  address VARCHAR(255) NULL,
  due_days INT NULL,
  status VARCHAR(20) NOT NULL DEFAULT '启用',
  note TEXT NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_suppliers_code (company_id, code),
  KEY idx_suppliers_name (company_id, name),
  CONSTRAINT fk_suppliers_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  spec VARCHAR(255) NULL,
  type VARCHAR(32) NOT NULL,
  category VARCHAR(100) NULL,
  unit VARCHAR(32) NULL,
  barcode VARCHAR(64) NULL,
  purchase_price DECIMAL(18,4) NULL,
  sale_price DECIMAL(18,4) NULL,
  cost DECIMAL(18,4) NULL,
  safety_stock DECIMAL(18,4) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '启用',
  note TEXT NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_products_code (company_id, code),
  KEY idx_products_name (company_id, name),
  CONSTRAINT fk_products_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS warehouses (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  location VARCHAR(255) NULL,
  manager VARCHAR(100) NULL,
  phone VARCHAR(50) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '启用',
  note TEXT NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_warehouses_code (company_id, code),
  CONSTRAINT fk_warehouses_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 组织与人事
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  name VARCHAR(100) NOT NULL,
  level VARCHAR(50) NULL,
  note TEXT NULL,
  sort_no INT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  KEY idx_departments_name (company_id, name),
  CONSTRAINT fk_departments_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS positions (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  department_id VARCHAR(64) NOT NULL,
  name VARCHAR(100) NOT NULL,
  level VARCHAR(50) NULL,
  is_manager TINYINT(1) NOT NULL DEFAULT 0,
  attendance_required TINYINT(1) NOT NULL DEFAULT 0,
  attendance_manager TINYINT(1) NOT NULL DEFAULT 0,
  dashboard_template VARCHAR(64) NULL,
  dashboard_scope VARCHAR(64) NULL,
  sort_no INT NULL,
  note TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  KEY idx_positions_department (company_id, department_id),
  KEY idx_positions_name (company_id, name),
  CONSTRAINT fk_positions_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_positions_department FOREIGN KEY (company_id, department_id) REFERENCES departments (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employees (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(50) NULL,
  email VARCHAR(255) NULL,
  hire_date DATE NULL,
  base_salary DECIMAL(18,2) NULL,
  allowance DECIMAL(18,2) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '在职',
  note TEXT NULL,
  department_id VARCHAR(64) NOT NULL,
  position_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_employees_code (company_id, code),
  KEY idx_employees_user (user_id),
  KEY idx_employees_department (company_id, department_id),
  KEY idx_employees_position (company_id, position_id),
  CONSTRAINT fk_employees_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_employees_department FOREIGN KEY (company_id, department_id) REFERENCES departments (company_id, id),
  CONSTRAINT fk_employees_position FOREIGN KEY (company_id, position_id) REFERENCES positions (company_id, id),
  CONSTRAINT fk_employees_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  attendance_date DATE NOT NULL,
  employee_id VARCHAR(64) NOT NULL,
  status VARCHAR(20) NOT NULL,
  overtime_hours DECIMAL(18,2) NOT NULL DEFAULT 0,
  note TEXT NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  updated_at DATETIME NULL,
  updated_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_attendance_employee_date (company_id, employee_id, attendance_date),
  KEY idx_attendance_employee (company_id, employee_id),
  CONSTRAINT fk_attendance_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_attendance_employee FOREIGN KEY (company_id, employee_id) REFERENCES employees (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payrolls (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  payroll_month CHAR(7) NOT NULL,
  employee_id VARCHAR(64) NOT NULL,
  employee_name VARCHAR(100) NULL,
  dept VARCHAR(100) NULL,
  base DECIMAL(18,2) NOT NULL DEFAULT 0,
  allowance DECIMAL(18,2) NOT NULL DEFAULT 0,
  overtime_pay DECIMAL(18,2) NOT NULL DEFAULT 0,
  absence_deduction DECIMAL(18,2) NOT NULL DEFAULT 0,
  gross DECIMAL(18,2) NOT NULL DEFAULT 0,
  social DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax DECIMAL(18,2) NOT NULL DEFAULT 0,
  net DECIMAL(18,2) NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT '待发放',
  paid_at DATE NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_payrolls_no (company_id, no),
  UNIQUE KEY uk_payrolls_employee_month (company_id, employee_id, payroll_month),
  KEY idx_payrolls_employee (company_id, employee_id),
  CONSTRAINT fk_payrolls_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_payrolls_employee FOREIGN KEY (company_id, employee_id) REFERENCES employees (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 库存与生产
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock_movements (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  movement_date DATE NOT NULL,
  movement_type VARCHAR(32) NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  warehouse_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL DEFAULT 0,
  unit_cost DECIMAL(18,4) NULL,
  ref_type VARCHAR(64) NULL,
  ref_id VARCHAR(64) NULL,
  ref_no VARCHAR(64) NULL,
  note TEXT NULL,
  created_by_name VARCHAR(100) NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  KEY idx_stock_movements_product (company_id, product_id),
  KEY idx_stock_movements_warehouse (company_id, warehouse_id),
  KEY idx_stock_movements_ref (company_id, ref_type, ref_id),
  CONSTRAINT fk_stock_movements_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_stock_movements_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id),
  CONSTRAINT fk_stock_movements_warehouse FOREIGN KEY (company_id, warehouse_id) REFERENCES warehouses (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS transfers (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  transfer_date DATE NOT NULL,
  from_warehouse_id VARCHAR(64) NOT NULL,
  to_warehouse_id VARCHAR(64) NOT NULL,
  note TEXT NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_transfers_no (company_id, no),
  KEY idx_transfers_from (company_id, from_warehouse_id),
  KEY idx_transfers_to (company_id, to_warehouse_id),
  CONSTRAINT fk_transfers_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_transfers_from FOREIGN KEY (company_id, from_warehouse_id) REFERENCES warehouses (company_id, id),
  CONSTRAINT fk_transfers_to FOREIGN KEY (company_id, to_warehouse_id) REFERENCES warehouses (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS transfer_items (
  company_id VARCHAR(64) NOT NULL,
  transfer_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL,
  PRIMARY KEY (company_id, transfer_id, line_no),
  KEY idx_transfer_items_product (company_id, product_id),
  CONSTRAINT fk_transfer_items_transfer FOREIGN KEY (company_id, transfer_id) REFERENCES transfers (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_transfer_items_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_counts (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  count_date DATE NOT NULL,
  warehouse_id VARCHAR(64) NOT NULL,
  note TEXT NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_stock_counts_no (company_id, no),
  KEY idx_stock_counts_warehouse (company_id, warehouse_id),
  CONSTRAINT fk_stock_counts_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_stock_counts_warehouse FOREIGN KEY (company_id, warehouse_id) REFERENCES warehouses (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_count_items (
  company_id VARCHAR(64) NOT NULL,
  stock_count_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  system_qty DECIMAL(18,4) NOT NULL DEFAULT 0,
  actual_qty DECIMAL(18,4) NOT NULL DEFAULT 0,
  diff_qty DECIMAL(18,4) NOT NULL DEFAULT 0,
  cost DECIMAL(18,4) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, stock_count_id, line_no),
  KEY idx_stock_count_items_product (company_id, product_id),
  CONSTRAINT fk_stock_count_items_count FOREIGN KEY (company_id, stock_count_id) REFERENCES stock_counts (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_stock_count_items_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS boms (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  bom_no VARCHAR(64) NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  base_qty DECIMAL(18,4) NOT NULL DEFAULT 1,
  note TEXT NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_boms_no (company_id, bom_no),
  UNIQUE KEY uk_boms_product (company_id, product_id),
  KEY idx_boms_product (company_id, product_id),
  CONSTRAINT fk_boms_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_boms_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bom_items (
  company_id VARCHAR(64) NOT NULL,
  bom_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL,
  PRIMARY KEY (company_id, bom_id, line_no),
  KEY idx_bom_items_product (company_id, product_id),
  CONSTRAINT fk_bom_items_bom FOREIGN KEY (company_id, bom_id) REFERENCES boms (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_bom_items_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS production_orders (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  order_date DATE NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL,
  bom_id VARCHAR(64) NOT NULL,
  warehouse_id VARCHAR(64) NOT NULL,
  material_warehouse_id VARCHAR(64) NOT NULL,
  plan_date DATE NULL,
  due_date DATE NULL,
  status VARCHAR(20) NOT NULL DEFAULT '草稿',
  note TEXT NULL,
  material_cost DECIMAL(18,2) NULL,
  unit_cost DECIMAL(18,4) NULL,
  released_at DATE NULL,
  started_at DATE NULL,
  finished_at DATE NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_production_orders_no (company_id, no),
  KEY idx_production_orders_product (company_id, product_id),
  KEY idx_production_orders_bom (company_id, bom_id),
  CONSTRAINT fk_production_orders_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_production_orders_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id),
  CONSTRAINT fk_production_orders_bom FOREIGN KEY (company_id, bom_id) REFERENCES boms (company_id, id),
  CONSTRAINT fk_production_orders_warehouse FOREIGN KEY (company_id, warehouse_id) REFERENCES warehouses (company_id, id),
  CONSTRAINT fk_production_orders_material_warehouse FOREIGN KEY (company_id, material_warehouse_id) REFERENCES warehouses (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS production_order_materials (
  company_id VARCHAR(64) NOT NULL,
  production_order_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL,
  unit_cost DECIMAL(18,4) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, production_order_id, line_no),
  KEY idx_production_order_materials_product (company_id, product_id),
  CONSTRAINT fk_production_order_materials_order FOREIGN KEY (company_id, production_order_id) REFERENCES production_orders (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_production_order_materials_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 销售、采购、收付款
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS quotes (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  quote_date DATE NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  warehouse_id VARCHAR(64) NOT NULL,
  order_id VARCHAR(64) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '报价中',
  note TEXT NULL,
  tax_rate DECIMAL(8,2) NOT NULL DEFAULT 0,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_quotes_no (company_id, no),
  KEY idx_quotes_customer (company_id, customer_id),
  KEY idx_quotes_order (company_id, order_id),
  CONSTRAINT fk_quotes_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_quotes_customer FOREIGN KEY (company_id, customer_id) REFERENCES customers (company_id, id),
  CONSTRAINT fk_quotes_warehouse FOREIGN KEY (company_id, warehouse_id) REFERENCES warehouses (company_id, id),
  CONSTRAINT fk_quotes_order FOREIGN KEY (company_id, order_id) REFERENCES sales_orders (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quote_items (
  company_id VARCHAR(64) NOT NULL,
  quote_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL,
  price DECIMAL(18,2) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, quote_id, line_no),
  KEY idx_quote_items_product (company_id, product_id),
  CONSTRAINT fk_quote_items_quote FOREIGN KEY (company_id, quote_id) REFERENCES quotes (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_quote_items_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sales_orders (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  order_date DATE NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  warehouse_id VARCHAR(64) NOT NULL,
  quote_id VARCHAR(64) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '草稿',
  note TEXT NULL,
  tax_rate DECIMAL(8,2) NOT NULL DEFAULT 0,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  cost_total DECIMAL(18,2) NULL,
  confirmed_at DATE NULL,
  shipped_at DATE NULL,
  completed_at DATE NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_sales_orders_no (company_id, no),
  KEY idx_sales_orders_customer (company_id, customer_id),
  KEY idx_sales_orders_warehouse (company_id, warehouse_id),
  KEY idx_sales_orders_quote (company_id, quote_id),
  CONSTRAINT fk_sales_orders_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_sales_orders_customer FOREIGN KEY (company_id, customer_id) REFERENCES customers (company_id, id),
  CONSTRAINT fk_sales_orders_warehouse FOREIGN KEY (company_id, warehouse_id) REFERENCES warehouses (company_id, id),
  CONSTRAINT fk_sales_orders_quote FOREIGN KEY (company_id, quote_id) REFERENCES quotes (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sales_order_items (
  company_id VARCHAR(64) NOT NULL,
  sales_order_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL,
  price DECIMAL(18,2) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  cost DECIMAL(18,4) NULL,
  cost_amount DECIMAL(18,2) NULL,
  PRIMARY KEY (company_id, sales_order_id, line_no),
  KEY idx_sales_order_items_product (company_id, product_id),
  CONSTRAINT fk_sales_order_items_order FOREIGN KEY (company_id, sales_order_id) REFERENCES sales_orders (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_sales_order_items_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_orders (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  order_date DATE NOT NULL,
  supplier_id VARCHAR(64) NOT NULL,
  warehouse_id VARCHAR(64) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT '草稿',
  note TEXT NULL,
  tax_rate DECIMAL(8,2) NOT NULL DEFAULT 0,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  confirmed_at DATE NULL,
  received_at DATE NULL,
  completed_at DATE NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_purchase_orders_no (company_id, no),
  KEY idx_purchase_orders_supplier (company_id, supplier_id),
  KEY idx_purchase_orders_warehouse (company_id, warehouse_id),
  CONSTRAINT fk_purchase_orders_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_purchase_orders_supplier FOREIGN KEY (company_id, supplier_id) REFERENCES suppliers (company_id, id),
  CONSTRAINT fk_purchase_orders_warehouse FOREIGN KEY (company_id, warehouse_id) REFERENCES warehouses (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_order_items (
  company_id VARCHAR(64) NOT NULL,
  purchase_order_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  qty DECIMAL(18,4) NOT NULL,
  price DECIMAL(18,2) NOT NULL DEFAULT 0,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  cost DECIMAL(18,4) NULL,
  PRIMARY KEY (company_id, purchase_order_id, line_no),
  KEY idx_purchase_order_items_product (company_id, product_id),
  CONSTRAINT fk_purchase_order_items_order FOREIGN KEY (company_id, purchase_order_id) REFERENCES purchase_orders (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_purchase_order_items_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  payment_date DATE NOT NULL,
  order_type VARCHAR(20) NOT NULL,
  order_id VARCHAR(64) NOT NULL,
  party_type VARCHAR(20) NOT NULL,
  party_id VARCHAR(64) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  method VARCHAR(32) NULL,
  note TEXT NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_payments_no (company_id, no),
  KEY idx_payments_order (company_id, order_type, order_id),
  KEY idx_payments_party (company_id, party_type, party_id),
  CONSTRAINT fk_payments_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT chk_payments_order_type CHECK (order_type IN ('sales', 'purchase')),
  CONSTRAINT chk_payments_party_type CHECK (party_type IN ('customer', 'supplier'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 财务、协同、日志
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS journals (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  journal_date DATE NOT NULL,
  memo TEXT NULL,
  source VARCHAR(64) NULL,
  ref_type VARCHAR(64) NULL,
  ref_id VARCHAR(64) NULL,
  created_by_name VARCHAR(100) NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_journals_no (company_id, no),
  KEY idx_journals_ref (company_id, ref_type, ref_id),
  CONSTRAINT fk_journals_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS journal_lines (
  company_id VARCHAR(64) NOT NULL,
  journal_id VARCHAR(64) NOT NULL,
  line_no INT NOT NULL,
  account_code VARCHAR(32) NOT NULL,
  debit DECIMAL(18,2) NOT NULL DEFAULT 0,
  credit DECIMAL(18,2) NOT NULL DEFAULT 0,
  memo TEXT NULL,
  PRIMARY KEY (company_id, journal_id, line_no),
  KEY idx_journal_lines_account (company_id, account_code),
  CONSTRAINT fk_journal_lines_journal FOREIGN KEY (company_id, journal_id) REFERENCES journals (company_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_journal_lines_account FOREIGN KEY (company_id, account_code) REFERENCES accounts (company_id, code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS expenses (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  expense_date DATE NOT NULL,
  category VARCHAR(64) NULL,
  account_code VARCHAR(32) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  method VARCHAR(32) NULL,
  payee VARCHAR(100) NULL,
  note TEXT NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_expenses_no (company_id, no),
  KEY idx_expenses_account (company_id, account_code),
  CONSTRAINT fk_expenses_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_expenses_account FOREIGN KEY (company_id, account_code) REFERENCES accounts (company_id, code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS approvals (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  approval_date DATE NOT NULL,
  title VARCHAR(255) NOT NULL,
  approval_type VARCHAR(64) NULL,
  amount DECIMAL(18,2) NOT NULL DEFAULT 0,
  content TEXT NULL,
  applicant_id VARCHAR(64) NULL,
  approver_id VARCHAR(64) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '待审批',
  created_at DATETIME NULL,
  decided_at DATETIME NULL,
  comment TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_approvals_no (company_id, no),
  KEY idx_approvals_applicant (applicant_id),
  KEY idx_approvals_approver (approver_id),
  CONSTRAINT fk_approvals_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_approvals_applicant FOREIGN KEY (applicant_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_approvals_approver FOREIGN KEY (approver_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS announcements (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  content TEXT NULL,
  author_id VARCHAR(64) NULL,
  created_at DATETIME NULL,
  pinned TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  KEY idx_announcements_author (author_id),
  CONSTRAINT fk_announcements_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_announcements_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tasks (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  assignee_id VARCHAR(64) NULL,
  due_date DATE NULL,
  priority VARCHAR(20) NULL,
  status VARCHAR(20) NOT NULL DEFAULT '待处理',
  note TEXT NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  KEY idx_tasks_assignee (assignee_id),
  CONSTRAINT fk_tasks_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_tasks_assignee FOREIGN KEY (assignee_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS events (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  event_date DATE NOT NULL,
  event_time TIME NULL,
  event_type VARCHAR(64) NULL,
  owner_id VARCHAR(64) NULL,
  note TEXT NULL,
  created_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  KEY idx_events_owner (owner_id),
  CONSTRAINT fk_events_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_events_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS after_sales (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  no VARCHAR(64) NOT NULL,
  after_sales_date DATE NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  product_id VARCHAR(64) NULL,
  issue TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT '待处理',
  assignee_id VARCHAR(64) NULL,
  note TEXT NULL,
  created_at DATETIME NULL,
  created_by_name VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE KEY uk_after_sales_no (company_id, no),
  KEY idx_after_sales_customer (company_id, customer_id),
  KEY idx_after_sales_product (company_id, product_id),
  KEY idx_after_sales_assignee (assignee_id),
  CONSTRAINT fk_after_sales_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT fk_after_sales_customer FOREIGN KEY (company_id, customer_id) REFERENCES customers (company_id, id),
  CONSTRAINT fk_after_sales_product FOREIGN KEY (company_id, product_id) REFERENCES products (company_id, id),
  CONSTRAINT fk_after_sales_assignee FOREIGN KEY (assignee_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operation_logs (
  company_id VARCHAR(64) NOT NULL,
  id VARCHAR(64) NOT NULL,
  log_time DATETIME NULL,
  user_name VARCHAR(100) NULL,
  action VARCHAR(100) NULL,
  detail TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  KEY idx_operation_logs_time (company_id, log_time),
  CONSTRAINT fk_operation_logs_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
