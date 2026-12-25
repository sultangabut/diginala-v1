import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { DATABASE_PATH, OWNER_ENV } from './config.ts';
import { hashPassword } from './security.ts';
import { cleanupStaleTempFiles } from './storage.ts';

let instance: DatabaseSync | null = null;
const statementCache = new Map<string, StatementSync>();
const MAX_CACHED_STATEMENTS = 200;

let writeChain: Promise<unknown> = Promise.resolve();
let cleanupTimer: ReturnType<typeof setInterval> | null = null;
let optimizeTimer: ReturnType<typeof setInterval> | null = null;

function applyExtremePragmas(db: DatabaseSync): void {
  // Concurrent readers + single writer without locking readers
  db.exec('PRAGMA journal_mode = WAL;');
  // Safe in WAL mode; drastically faster commit throughput
  db.exec('PRAGMA synchronous = NORMAL;');
  // Wait up to 10s under burst writes instead of failing immediately
  db.exec('PRAGMA busy_timeout = 10000;');
  // 64 MB in-memory page cache for hot read paths
  db.exec('PRAGMA cache_size = -65536;');
  // Keep temporary B-trees & sorts in RAM
  db.exec('PRAGMA temp_store = MEMORY;');
  // 256 MB memory-mapped I/O for near-zero syscall reads
  db.exec('PRAGMA mmap_size = 268435456;');
  // Bound WAL growth cleanly and checkpoint automatically
  db.exec('PRAGMA wal_autocheckpoint = 1000;');
  db.exec('PRAGMA journal_size_limit = 67108864;');
  // Cap ANALYZE sample cost so PRAGMA optimize stays fast as tables grow
  db.exec('PRAGMA analysis_limit = 1000;');
  // Enforce relational integrity
  db.exec('PRAGMA foreign_keys = ON;');
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      owner_key TEXT UNIQUE,
      role TEXT NOT NULL DEFAULT 'ADMIN' CHECK(role IN ('OWNER', 'ADMIN')),
      password_hash TEXT NOT NULL,
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      normalized_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      parent_id INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
      parent_key TEXT NOT NULL DEFAULT 'root',
      icon_path TEXT,
      UNIQUE(parent_key, normalized_name)
    );
    CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id, name);

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL CHECK(price >= 0),
      type TEXT NOT NULL DEFAULT 'REUSABLE',
      format_label TEXT NOT NULL DEFAULT 'Produk digital',
      file_key TEXT UNIQUE,
      file_name TEXT,
      file_size TEXT NOT NULL DEFAULT '—',
      cover_key TEXT,
      cover_name TEXT,
      edition TEXT NOT NULL DEFAULT '',
      license_label TEXT NOT NULL DEFAULT 'Lisensi digital',
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      subcategory_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      created_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      views_count INTEGER NOT NULL DEFAULT 0,
      sold_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category_id, subcategory_id);
    CREATE INDEX IF NOT EXISTS idx_products_active_updated ON products(is_active, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);

    CREATE TABLE IF NOT EXISTS sliders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      image_key TEXT NOT NULL UNIQUE,
      alt_text TEXT NOT NULL DEFAULT '',
      cta_href TEXT NOT NULL DEFAULT '/products',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sliders_active_order ON sliders(is_active, sort_order, id);

    CREATE TABLE IF NOT EXISTS payment_integrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL UNIQUE,
      credentials_ciphertext TEXT NOT NULL,
      callback_url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      whatsapp TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_whatsapp TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      discount_total INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL,
      promotion_name TEXT,
      promotion_code TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
      payment_method TEXT NOT NULL DEFAULT 'APIQRIS',
      payment_status TEXT NOT NULL DEFAULT 'PENDING',
      apiqris_invoice_id TEXT UNIQUE,
      apiqris_qr_string TEXT,
      apiqris_qr_image_url TEXT,
      apiqris_unique_code INTEGER,
      apiqris_total_amount INTEGER,
      payment_expires_at TEXT,
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_orders_customer_created ON store_orders(customer_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_status_created ON store_orders(status, created_at DESC);

    CREATE TABLE IF NOT EXISTS store_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES store_orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      product_type TEXT NOT NULL DEFAULT 'REUSABLE',
      unit_price INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      line_total INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON store_order_items(order_id);

    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      code TEXT UNIQUE,
      discount_type TEXT NOT NULL CHECK(discount_type IN ('PERCENT', 'FIXED')),
      discount_value INTEGER NOT NULL CHECK(discount_value > 0),
      min_order_amount INTEGER NOT NULL DEFAULT 0,
      max_discount INTEGER,
      starts_at TEXT,
      ends_at TEXT,
      usage_limit INTEGER,
      per_customer_limit INTEGER DEFAULT 1,
      used_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_promotions_active ON promotions(type, is_active);

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'INFO',
      link TEXT,
      link_label TEXT,
      starts_at TEXT,
      ends_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_active ON notifications(is_active, created_at DESC);

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id INTEGER,
      product_name TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_conversations_customer ON conversations(customer_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_type TEXT NOT NULL CHECK(sender_type IN ('CUSTOMER', 'ADMIN')),
      sender_name TEXT,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at ASC);

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      scope TEXT NOT NULL CHECK(scope IN ('CMS', 'STORE')),
      subject_id INTEGER NOT NULL,
      role TEXT,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS otp_challenges (
      id TEXT PRIMARY KEY,
      purpose TEXT NOT NULL,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      payload_json TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_otp_expires ON otp_challenges(expires_at);

    CREATE TABLE IF NOT EXISTS mailbox_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      folder TEXT NOT NULL CHECK(folder IN ('INBOX', 'Sent')),
      subject TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      recipients TEXT NOT NULL,
      body TEXT NOT NULL,
      unread INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_mailbox_folder_created ON mailbox_messages(folder, created_at DESC);

    CREATE TABLE IF NOT EXISTS customer_notification_reads (
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
      read_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (customer_id, notification_id)
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const ensureColumn = (table: string, column: string, definition: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };
  ensureColumn('users', 'is_active', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('users', 'allow_permissions', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('users', 'deny_permissions', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('users', 'policy_version', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('users', 'permissions_updated_at', 'TEXT');
  ensureColumn('sessions', 'policy_version', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('customers', 'is_active', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('conversations', 'unread', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('conversations', 'customer_unread', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('promotions', 'scope', "TEXT NOT NULL DEFAULT 'Global'");
  ensureColumn('promotions', 'target_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('notifications', 'recipients_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('otp_challenges', 'resend_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('otp_challenges', 'last_sent_at', 'INTEGER NOT NULL DEFAULT 0');

  // Normalize any legacy 'GLOBAL' promotion type created by older builds
  db.exec(`UPDATE promotions SET type = 'GLOBAL_DISCOUNT' WHERE type = 'GLOBAL'`);

  // Hard database-level invariants: at most ONE OWNER, immutable role/key, cannot be deleted or deactivated
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_single_owner
      ON users(role) WHERE role = 'OWNER';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_single_owner_key
      ON users(owner_key) WHERE owner_key IS NOT NULL;

    CREATE TRIGGER IF NOT EXISTS trg_users_owner_insert
    BEFORE INSERT ON users
    WHEN NEW.role = 'OWNER'
    BEGIN
      SELECT CASE
        WHEN NEW.owner_key IS NULL OR NEW.owner_key != 'PRIMARY_OWNER'
          THEN RAISE(ABORT, 'OWNER_MUST_USE_PRIMARY_KEY')
        WHEN EXISTS (SELECT 1 FROM users WHERE role = 'OWNER')
          THEN RAISE(ABORT, 'SINGLE_OWNER_VIOLATION')
      END;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_users_owner_update
    BEFORE UPDATE ON users
    BEGIN
      SELECT CASE
        WHEN OLD.role != 'OWNER' AND NEW.role = 'OWNER'
          THEN RAISE(ABORT, 'CANNOT_PROMOTE_TO_OWNER')
        WHEN OLD.role = 'OWNER' AND NEW.role != 'OWNER'
          THEN RAISE(ABORT, 'CANNOT_DEMOTE_OWNER')
        WHEN OLD.role = 'OWNER' AND NEW.is_active != 1
          THEN RAISE(ABORT, 'CANNOT_DEACTIVATE_OWNER')
        WHEN OLD.role = 'OWNER' AND (NEW.owner_key IS NULL OR NEW.owner_key != 'PRIMARY_OWNER')
          THEN RAISE(ABORT, 'OWNER_KEY_IMMUTABLE')
        WHEN OLD.role != 'OWNER' AND NEW.owner_key = 'PRIMARY_OWNER'
          THEN RAISE(ABORT, 'RESERVED_OWNER_KEY')
      END;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_users_owner_delete
    BEFORE DELETE ON users
    WHEN OLD.role = 'OWNER'
    BEGIN
      SELECT RAISE(ABORT, 'CANNOT_DELETE_OWNER');
    END;

    -- Case-insensitive lookup, covering, and partial indexes for hot query paths
    CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users(lower(email));
    CREATE INDEX IF NOT EXISTS idx_customers_lower_username ON customers(lower(username));
    CREATE INDEX IF NOT EXISTS idx_customers_created ON customers(created_at);
    CREATE INDEX IF NOT EXISTS idx_products_popular
      ON products(is_active, views_count DESC, sold_count DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON store_orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_paid_created ON store_orders(payment_status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_customer_promo
      ON store_orders(customer_id, upper(promotion_code)) WHERE promotion_code IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_order_items_product ON store_order_items(product_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_scope_subject ON sessions(scope, subject_id);
    CREATE INDEX IF NOT EXISTS idx_conversations_status_updated ON conversations(status, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON otp_challenges(email, purpose);
  `);

  // Initialize SQLite planner statistics on first open (no-op if unchanged)
  db.exec('PRAGMA optimize = 0x10002;');
}

let seededEnvOwner = false;

export function getDb(): DatabaseSync {
  if (instance) return instance;

  fs.mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });
  const db = new DatabaseSync(DATABASE_PATH);
  applyExtremePragmas(db);
  initSchema(db);
  instance = db;

  if (!seededEnvOwner) {
    seededEnvOwner = true;
    void syncOwnerFromEnv();
  }
  return db;
}

export function stmt(sql: string): StatementSync {
  const db = getDb();
  let cached = statementCache.get(sql);
  if (cached) {
    // Refresh insertion order for true LRU eviction
    statementCache.delete(sql);
    statementCache.set(sql, cached);
    return cached;
  }
  if (statementCache.size >= MAX_CACHED_STATEMENTS) {
    const oldestKey = statementCache.keys().next().value;
    if (oldestKey) statementCache.delete(oldestKey);
  }
  cached = db.prepare(sql);
  statementCache.set(sql, cached);
  return cached;
}

export function queryAll<T>(sql: string, ...params: SQLInputValue[]): T[] {
  return stmt(sql).all(...params) as T[];
}

export function queryOne<T>(sql: string, ...params: SQLInputValue[]): T | undefined {
  return stmt(sql).get(...params) as T | undefined;
}

export function runWrite<T>(fn: (db: DatabaseSync) => T): Promise<T> {
  const task = writeChain.then(() => {
    const db = getDb();
    return fn(db);
  });
  writeChain = task.catch(() => undefined);
  return task;
}

export function runTransaction<T>(fn: (db: DatabaseSync) => T): Promise<T> {
  return runWrite((db) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn(db);
      db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure if already aborted
      }
      throw error;
    }
  });
}

async function syncOwnerFromEnv(): Promise<void> {
  if (!OWNER_ENV.email || !OWNER_ENV.password) return;
  const passwordHash = await hashPassword(OWNER_ENV.password);
  const name = OWNER_ENV.name || 'Owner Diginala';
  await runTransaction(() => {
    const primaryOwner = queryOne<{ id: number }>(
      `SELECT id FROM users WHERE owner_key = 'PRIMARY_OWNER' AND role = 'OWNER' LIMIT 1`,
    );
    const emailOwner = queryOne<{ id: number; role: string }>(
      `SELECT id, role FROM users WHERE lower(email) = lower(?) LIMIT 1`,
      OWNER_ENV.email,
    );
    if (emailOwner && emailOwner.role !== 'OWNER') {
      console.error(
        `[OWNER_SYNC] Email OWNER_EMAIL bertabrakan dengan akun ADMIN (id=${emailOwner.id}). Promosi otomatis ditolak.`,
      );
      return;
    }
    if (primaryOwner) {
      stmt(
        `UPDATE users
         SET name = ?, email = ?, is_active = 1, password_hash = ?,
             allow_permissions = '["*"]', deny_permissions = '[]',
             updated_at = datetime('now')
         WHERE id = ?`,
      ).run(name, OWNER_ENV.email, passwordHash, primaryOwner.id);
      return;
    }
    stmt(
      `INSERT INTO users (name, email, owner_key, role, password_hash, is_active, allow_permissions, deny_permissions, policy_version)
       VALUES (?, ?, 'PRIMARY_OWNER', 'OWNER', ?, 1, '["*"]', '[]', 1)`,
    ).run(name, OWNER_ENV.email, passwordHash);
  });
}

export function hasOwnerAccount(): boolean {
  const row = queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM users WHERE role = 'OWNER' AND owner_key = 'PRIMARY_OWNER'`,
  );
  return Number(row?.count ?? 0) > 0;
}

export function cleanupExpiredAuth(): void {
  const nowSec = Math.floor(Date.now() / 1000);
  void runWrite(() => {
    stmt('DELETE FROM sessions WHERE expires_at < ?').run(nowSec);
    stmt('DELETE FROM otp_challenges WHERE expires_at < ?').run(nowSec);
  }).catch(() => {
    // non-fatal cleanup
  });
}

export function optimizeDb(): void {
  if (!instance) return;
  void runWrite((db) => {
    db.exec('PRAGMA optimize;');
  }).catch(() => {
    // non-fatal maintenance
  });
}

export function startDbMaintenance(): void {
  if (!cleanupTimer) {
    cleanupTimer = setInterval(() => {
      cleanupExpiredAuth();
      void cleanupStaleTempFiles();
    }, 15 * 60 * 1000);
    cleanupTimer.unref();
  }
  if (!optimizeTimer) {
    optimizeTimer = setInterval(optimizeDb, 6 * 60 * 60 * 1000);
    optimizeTimer.unref();
  }
}

export function stopDbMaintenance(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
  if (optimizeTimer) {
    clearInterval(optimizeTimer);
    optimizeTimer = null;
  }
}

export function checkDbHealth(): boolean {
  const row = queryOne<{ ok: number }>('SELECT 1 AS ok');
  return row?.ok === 1;
}

export function closeDb(): void {
  stopDbMaintenance();
  if (!instance) return;
  try {
    instance.exec('PRAGMA optimize;');
    instance.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    instance.close();
  } catch {
    // ignore close errors
  } finally {
    statementCache.clear();
    instance = null;
  }
}
