// Append-only list of migrations. Never edit a migration that has been applied.
// Each migration must preserve existing data (additive changes only).
export const migrations = [
  {
    version: 1,
    name: "initial_schema",
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        phone TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        pin_hash TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
        last_login_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE businesses (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sector TEXT NOT NULL DEFAULT 'kuliner',
        timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
        address TEXT,
        phone TEXT,
        day_start_hour INTEGER NOT NULL DEFAULT 0 CHECK (day_start_hour BETWEEN 0 AND 12),
        cash_tolerance INTEGER NOT NULL DEFAULT 10000 CHECK (cash_tolerance >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE business_members (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        user_id TEXT NOT NULL REFERENCES users(id),
        role TEXT NOT NULL CHECK (role IN ('owner','cashier')),
        created_at TEXT NOT NULL,
        UNIQUE (business_id, user_id)
      );

      CREATE TABLE outlets (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        name TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id),
        business_id TEXT REFERENCES businesses(id),
        role TEXT CHECK (role IN ('owner','cashier')),
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE categories (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        name TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('product','expense')),
        created_at TEXT NOT NULL,
        UNIQUE (business_id, kind, name)
      );

      CREATE TABLE products (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        kind TEXT NOT NULL DEFAULT 'product' CHECK (kind IN ('product','ingredient')),
        category_id TEXT REFERENCES categories(id),
        name TEXT NOT NULL,
        unit TEXT NOT NULL DEFAULT 'porsi',
        price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
        hpp_mode TEXT NOT NULL DEFAULT 'fixed' CHECK (hpp_mode IN ('fixed','recipe')),
        fixed_hpp INTEGER NOT NULL DEFAULT 0 CHECK (fixed_hpp >= 0),
        cost_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0),
        track_stock INTEGER NOT NULL DEFAULT 0,
        min_stock REAL NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_products_business ON products(business_id, active);

      CREATE TABLE recipes (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        product_id TEXT NOT NULL UNIQUE REFERENCES products(id),
        yield_qty REAL NOT NULL DEFAULT 1 CHECK (yield_qty > 0),
        waste_pct REAL NOT NULL DEFAULT 0 CHECK (waste_pct >= 0 AND waste_pct <= 100),
        computed_hpp INTEGER,
        computed_at TEXT
      );

      CREATE TABLE recipe_items (
        id TEXT PRIMARY KEY,
        recipe_id TEXT NOT NULL REFERENCES recipes(id),
        ingredient_id TEXT NOT NULL REFERENCES products(id),
        qty REAL NOT NULL CHECK (qty > 0),
        UNIQUE (recipe_id, ingredient_id)
      );

      CREATE TABLE transactions (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        outlet_id TEXT NOT NULL REFERENCES outlets(id),
        receipt_no TEXT NOT NULL,
        business_date TEXT NOT NULL,
        created_by TEXT NOT NULL REFERENCES users(id),
        subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
        discount_total INTEGER NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
        total INTEGER NOT NULL CHECK (total >= 0),
        payment_method TEXT NOT NULL CHECK (payment_method IN ('cash','qris','transfer','other','unpaid')),
        amount_paid INTEGER NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
        change INTEGER NOT NULL DEFAULT 0 CHECK (change >= 0),
        is_paid INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','voided')),
        void_of TEXT REFERENCES transactions(id),
        note TEXT,
        client_id TEXT,
        created_at TEXT NOT NULL,
        UNIQUE (business_id, receipt_no),
        UNIQUE (business_id, client_id)
      );
      CREATE INDEX idx_transactions_business_date ON transactions(business_id, business_date);
      CREATE INDEX idx_transactions_outlet ON transactions(outlet_id, business_date);

      CREATE TABLE transaction_items (
        id TEXT PRIMARY KEY,
        transaction_id TEXT NOT NULL REFERENCES transactions(id),
        product_id TEXT NOT NULL REFERENCES products(id),
        name_snapshot TEXT NOT NULL,
        qty REAL NOT NULL CHECK (qty > 0),
        unit_price_snapshot INTEGER NOT NULL CHECK (unit_price_snapshot >= 0),
        hpp_snapshot INTEGER NOT NULL DEFAULT 0 CHECK (hpp_snapshot >= 0),
        line_total INTEGER NOT NULL CHECK (line_total >= 0)
      );
      CREATE INDEX idx_transaction_items_tx ON transaction_items(transaction_id);
      CREATE INDEX idx_transaction_items_product ON transaction_items(product_id);

      CREATE TABLE expenses (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        outlet_id TEXT NOT NULL REFERENCES outlets(id),
        category_id TEXT REFERENCES categories(id),
        amount INTEGER NOT NULL CHECK (amount > 0),
        business_date TEXT NOT NULL,
        paid_from TEXT NOT NULL DEFAULT 'till' CHECK (paid_from IN ('till','other')),
        note TEXT,
        status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded','voided')),
        client_id TEXT,
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        UNIQUE (business_id, client_id)
      );
      CREATE INDEX idx_expenses_business_date ON expenses(business_id, business_date);

      CREATE TABLE inventory_movements (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        product_id TEXT NOT NULL REFERENCES products(id),
        outlet_id TEXT NOT NULL REFERENCES outlets(id),
        type TEXT NOT NULL CHECK (type IN ('purchase','sale','sale_reversal','opname','waste','adjustment')),
        qty_delta REAL NOT NULL,
        unit_cost INTEGER NOT NULL DEFAULT 0,
        ref_type TEXT,
        ref_id TEXT,
        reason TEXT,
        expires_at TEXT,
        business_date TEXT NOT NULL,
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_movements_business_product ON inventory_movements(business_id, product_id);
      CREATE INDEX idx_movements_ref ON inventory_movements(ref_type, ref_id);
      CREATE UNIQUE INDEX idx_movements_unique_ref ON inventory_movements(ref_type, ref_id, product_id, type)
        WHERE ref_id IS NOT NULL;

      CREATE TABLE daily_closings (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        outlet_id TEXT NOT NULL REFERENCES outlets(id),
        business_date TEXT NOT NULL,
        opening_cash INTEGER NOT NULL CHECK (opening_cash >= 0),
        expected_cash INTEGER NOT NULL,
        counted_cash INTEGER NOT NULL CHECK (counted_cash >= 0),
        difference INTEGER NOT NULL,
        note TEXT,
        closed_by TEXT NOT NULL REFERENCES users(id),
        closed_at TEXT NOT NULL,
        UNIQUE (outlet_id, business_date)
      );

      CREATE TABLE audit_logs (
        id TEXT PRIMARY KEY,
        business_id TEXT NOT NULL,
        actor_user_id TEXT,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        detail TEXT,
        ip TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_audit_business ON audit_logs(business_id, created_at);
    `,
  },
  {
    // Session 4: profile fields, user preferences (theme/language/format), business currency,
    // and indexes that speed up financial analytics queries. Additive and data-preserving.
    version: 2,
    name: "profile_settings_analytics_indexes",
    sql: `
      ALTER TABLE users ADD COLUMN email TEXT;
      ALTER TABLE users ADD COLUMN avatar TEXT NOT NULL DEFAULT 'brand';
      ALTER TABLE users ADD COLUMN updated_at TEXT;
      ALTER TABLE businesses ADD COLUMN currency TEXT NOT NULL DEFAULT 'IDR';
      CREATE UNIQUE INDEX idx_users_email_unique ON users(email) WHERE email IS NOT NULL;

      CREATE TABLE user_settings (
        user_id TEXT PRIMARY KEY REFERENCES users(id),
        theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system')),
        language TEXT NOT NULL DEFAULT 'id' CHECK (language IN ('id','en')),
        date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY' CHECK (date_format IN ('DD MMM YYYY','DD/MM/YYYY','YYYY-MM-DD')),
        number_format TEXT NOT NULL DEFAULT 'id-ID' CHECK (number_format IN ('id-ID','en-US')),
        default_period TEXT NOT NULL DEFAULT 'month' CHECK (default_period IN ('day','week','month','quarter','year')),
        updated_at TEXT NOT NULL
      );

      CREATE INDEX idx_sessions_user ON sessions(user_id, revoked_at);
      CREATE INDEX idx_transactions_business_status_date ON transactions(business_id, status, business_date);
      CREATE INDEX idx_transactions_business_date_status ON transactions(business_id, business_date, status);
      CREATE INDEX idx_expenses_business_status_date ON expenses(business_id, status, business_date);
      CREATE INDEX idx_transaction_items_tx_product ON transaction_items(transaction_id, product_id);
    `,
  },
  {
    // Session 6: Google Sign-In links, demo environment flag, short-lived OAuth state and
    // one-time sign-in codes, and an audit-log lookup index. Additive and data-preserving.
    version: 3,
    name: "google_auth_demo_environment",
    sql: `
      ALTER TABLE users ADD COLUMN google_sub TEXT;
      ALTER TABLE users ADD COLUMN google_email TEXT;
      ALTER TABLE users ADD COLUMN google_linked_at TEXT;
      CREATE UNIQUE INDEX idx_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL;
      ALTER TABLE businesses ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;

      CREATE TABLE oauth_states (
        state_hash TEXT PRIMARY KEY,
        mode TEXT NOT NULL CHECK (mode IN ('login','link')),
        user_id TEXT,
        session_id TEXT,
        redirect_to TEXT,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE oauth_codes (
        code_hash TEXT PRIMARY KEY,
        token TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX idx_audit_business_action ON audit_logs(business_id, action, created_at);
      CREATE INDEX idx_audit_business_created ON audit_logs(business_id, created_at);
      CREATE INDEX idx_transactions_void_of ON transactions(void_of, business_id);
      CREATE INDEX idx_movements_business_date ON inventory_movements(business_id, business_date);

      CREATE TABLE onboarding_events (
        business_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        event TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (business_id, user_id, event)
      );
    `,
  },
];
