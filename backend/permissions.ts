import type { NextFunction, Request, Response } from 'express';
import { OWNER_ENV } from './config.ts';

export const PERMISSION_KEYS = [
  // Absolute Sovereign (Owner ONLY — never delegatable)
  'system:owner:absolute',
  'admins:read:all',
  'admins:create:all',
  'admins:update:all',
  'admins:delete:all',
  'admins:permissions:manage',
  'integrations:read:all',
  'integrations:update:all',
  'integrations:test:all',
  'integrations:delete:all',

  // Dashboard
  'dashboard:read:all',

  // Mailbox
  'mailbox:read:all',
  'mailbox:send:all',
  'mailbox:update:all',
  'mailbox:delete:all',

  // Categories
  'categories:read:all',
  'categories:create:all',
  'categories:update:all',
  'categories:delete:all',

  // Products (supports ABAC :own fallback)
  'products:read:all',
  'products:create:all',
  'products:update:all',
  'products:update:own',
  'products:delete:all',
  'products:delete:own',
  'products:upload:file',
  'products:upload:cover',

  // Orders
  'orders:read:all',

  // Sliders
  'sliders:read:all',
  'sliders:create:all',
  'sliders:update:all',
  'sliders:delete:all',

  // Promotions
  'promotions:read:all',
  'promotions:create:all',
  'promotions:update:all',
  'promotions:delete:all',

  // Customers
  'customers:read:options',
  'customers:read:all',
  'customers:update:all',
  'customers:delete:all',

  // Notifications
  'notifications:read:all',
  'notifications:create:all',
  'notifications:update:all',
  'notifications:delete:all',

  // Chats
  'chats:read:all',
  'chats:reply:all',
  'chats:update:all',
  'chats:delete:all',

  // Self account
  'account:read:self',
  'account:update:self',
  'account:avatar:self',
  'account:password:self',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];
const ALL_PERMISSION_SET = new Set<string>(PERMISSION_KEYS);

export const SOVEREIGN_PERMISSIONS = new Set<PermissionKey>([
  'system:owner:absolute',
  'admins:read:all',
  'admins:create:all',
  'admins:update:all',
  'admins:delete:all',
  'admins:permissions:manage',
  'integrations:read:all',
  'integrations:update:all',
  'integrations:test:all',
  'integrations:delete:all',
]);

export const DEFAULT_ADMIN_PERMISSIONS: ReadonlyArray<PermissionKey> = [
  'dashboard:read:all',
  'mailbox:read:all',
  'mailbox:send:all',
  'mailbox:update:all',
  'mailbox:delete:all',
  'categories:read:all',
  'products:read:all',
  'products:create:all',
  'products:update:all',
  'products:delete:all',
  'products:upload:file',
  'products:upload:cover',
  'orders:read:all',
  'notifications:read:all',
  'notifications:create:all',
  'notifications:update:all',
  'notifications:delete:all',
  'customers:read:options',
  'chats:read:all',
  'chats:reply:all',
  'chats:update:all',
  'chats:delete:all',
  'account:read:self',
  'account:update:self',
  'account:avatar:self',
  'account:password:self',
];

const DEFAULT_ADMIN_SET = new Set<PermissionKey>(DEFAULT_ADMIN_PERMISSIONS);

export interface PermissionDefinition {
  key: PermissionKey;
  group: string;
  label: string;
  defaultForAdmin: boolean;
  sovereignOnly: boolean;
}

export const PERMISSION_CATALOG: ReadonlyArray<PermissionDefinition> = [
  // Operasional
  { key: 'dashboard:read:all', group: 'Dasbor', label: 'Lihat metrik dasbor', defaultForAdmin: true, sovereignOnly: false },
  { key: 'mailbox:read:all', group: 'Email', label: 'Lihat kotak masuk & terkirim', defaultForAdmin: true, sovereignOnly: false },
  { key: 'mailbox:send:all', group: 'Email', label: 'Kirim email', defaultForAdmin: true, sovereignOnly: false },
  { key: 'mailbox:update:all', group: 'Email', label: 'Ubah status baca email', defaultForAdmin: true, sovereignOnly: false },
  { key: 'mailbox:delete:all', group: 'Email', label: 'Hapus email', defaultForAdmin: true, sovereignOnly: false },

  { key: 'products:read:all', group: 'Produk', label: 'Lihat semua produk', defaultForAdmin: true, sovereignOnly: false },
  { key: 'products:create:all', group: 'Produk', label: 'Tambah produk baru', defaultForAdmin: true, sovereignOnly: false },
  { key: 'products:update:all', group: 'Produk', label: 'Edit semua produk', defaultForAdmin: true, sovereignOnly: false },
  { key: 'products:update:own', group: 'Produk', label: 'Edit produk milik sendiri saja', defaultForAdmin: false, sovereignOnly: false },
  { key: 'products:delete:all', group: 'Produk', label: 'Hapus semua produk', defaultForAdmin: true, sovereignOnly: false },
  { key: 'products:delete:own', group: 'Produk', label: 'Hapus produk milik sendiri saja', defaultForAdmin: false, sovereignOnly: false },
  { key: 'products:upload:file', group: 'Produk', label: 'Unggah berkas produk digital', defaultForAdmin: true, sovereignOnly: false },
  { key: 'products:upload:cover', group: 'Produk', label: 'Unggah sampul produk', defaultForAdmin: true, sovereignOnly: false },

  { key: 'orders:read:all', group: 'Pesanan', label: 'Lihat daftar pesanan', defaultForAdmin: true, sovereignOnly: false },

  { key: 'notifications:read:all', group: 'Notifikasi', label: 'Lihat notifikasi', defaultForAdmin: true, sovereignOnly: false },
  { key: 'notifications:create:all', group: 'Notifikasi', label: 'Buat notifikasi', defaultForAdmin: true, sovereignOnly: false },
  { key: 'notifications:update:all', group: 'Notifikasi', label: 'Edit notifikasi', defaultForAdmin: true, sovereignOnly: false },
  { key: 'notifications:delete:all', group: 'Notifikasi', label: 'Hapus notifikasi', defaultForAdmin: true, sovereignOnly: false },

  { key: 'chats:read:all', group: 'Obrolan', label: 'Lihat percakapan pelanggan', defaultForAdmin: true, sovereignOnly: false },
  { key: 'chats:reply:all', group: 'Obrolan', label: 'Balas obrolan pelanggan', defaultForAdmin: true, sovereignOnly: false },
  { key: 'chats:update:all', group: 'Obrolan', label: 'Ubah status obrolan', defaultForAdmin: true, sovereignOnly: false },
  { key: 'chats:delete:all', group: 'Obrolan', label: 'Hapus obrolan', defaultForAdmin: true, sovereignOnly: false },

  // Delegatable Owner-tier permissions
  { key: 'categories:read:all', group: 'Kategori', label: 'Lihat kategori (dropdown Produk)', defaultForAdmin: true, sovereignOnly: false },
  { key: 'categories:create:all', group: 'Kategori', label: 'Tambah kategori', defaultForAdmin: false, sovereignOnly: false },
  { key: 'categories:update:all', group: 'Kategori', label: 'Edit kategori', defaultForAdmin: false, sovereignOnly: false },
  { key: 'categories:delete:all', group: 'Kategori', label: 'Hapus kategori', defaultForAdmin: false, sovereignOnly: false },

  { key: 'sliders:read:all', group: 'Slider', label: 'Lihat slider', defaultForAdmin: false, sovereignOnly: false },
  { key: 'sliders:create:all', group: 'Slider', label: 'Tambah slider', defaultForAdmin: false, sovereignOnly: false },
  { key: 'sliders:update:all', group: 'Slider', label: 'Edit slider', defaultForAdmin: false, sovereignOnly: false },
  { key: 'sliders:delete:all', group: 'Slider', label: 'Hapus slider', defaultForAdmin: false, sovereignOnly: false },

  { key: 'promotions:read:all', group: 'Promosi', label: 'Lihat diskon & voucher', defaultForAdmin: false, sovereignOnly: false },
  { key: 'promotions:create:all', group: 'Promosi', label: 'Buat diskon & voucher', defaultForAdmin: false, sovereignOnly: false },
  { key: 'promotions:update:all', group: 'Promosi', label: 'Edit diskon & voucher', defaultForAdmin: false, sovereignOnly: false },
  { key: 'promotions:delete:all', group: 'Promosi', label: 'Hapus diskon & voucher', defaultForAdmin: false, sovereignOnly: false },

  { key: 'customers:read:options', group: 'Pelanggan', label: 'Opsi nama penerima notifikasi', defaultForAdmin: true, sovereignOnly: false },
  { key: 'customers:read:all', group: 'Pelanggan', label: 'Lihat detail lengkap pelanggan', defaultForAdmin: false, sovereignOnly: false },
  { key: 'customers:update:all', group: 'Pelanggan', label: 'Edit / nonaktifkan pelanggan', defaultForAdmin: false, sovereignOnly: false },
  { key: 'customers:delete:all', group: 'Pelanggan', label: 'Hapus pelanggan', defaultForAdmin: false, sovereignOnly: false },

  // Sovereign Owner-only (immutable, never delegatable)
  { key: 'admins:read:all', group: 'Admin (Khusus Owner)', label: 'Lihat daftar admin', defaultForAdmin: false, sovereignOnly: true },
  { key: 'admins:create:all', group: 'Admin (Khusus Owner)', label: 'Tambah admin', defaultForAdmin: false, sovereignOnly: true },
  { key: 'admins:update:all', group: 'Admin (Khusus Owner)', label: 'Edit / nonaktifkan admin', defaultForAdmin: false, sovereignOnly: true },
  { key: 'admins:delete:all', group: 'Admin (Khusus Owner)', label: 'Hapus admin', defaultForAdmin: false, sovereignOnly: true },
  { key: 'admins:permissions:manage', group: 'Admin (Khusus Owner)', label: 'Atur izin & kebijakan admin', defaultForAdmin: false, sovereignOnly: true },
  { key: 'integrations:read:all', group: 'Integrasi (Khusus Owner)', label: 'Lihat konfigurasi pembayaran', defaultForAdmin: false, sovereignOnly: true },
  { key: 'integrations:update:all', group: 'Integrasi (Khusus Owner)', label: 'Simpan kredensial pembayaran', defaultForAdmin: false, sovereignOnly: true },
  { key: 'integrations:test:all', group: 'Integrasi (Khusus Owner)', label: 'Uji koneksi pembayaran', defaultForAdmin: false, sovereignOnly: true },
  { key: 'integrations:delete:all', group: 'Integrasi (Khusus Owner)', label: 'Hapus integrasi pembayaran', defaultForAdmin: false, sovereignOnly: true },
  { key: 'system:owner:absolute', group: 'Sistem (Khusus Owner)', label: 'Otoritas absolut Owner (.env)', defaultForAdmin: false, sovereignOnly: true },
];

export interface PolicySubject {
  id: number;
  email: string;
  role: 'OWNER' | 'ADMIN';
  ownerKey?: string | null;
  isActive: boolean;
  allowPermissions: string[];
  denyPermissions: string[];
  policyVersion: number;
}

export interface PolicyContext {
  resourceOwnerId?: number | null;
  targetRole?: 'OWNER' | 'ADMIN';
  targetId?: number;
}

export type PolicyReason =
  | 'OWNER_ABSOLUTE'
  | 'ALLOWED_POLICY'
  | 'ALLOWED_OWNERSHIP'
  | 'ACCOUNT_INACTIVE'
  | 'SOVEREIGN_LOCKED'
  | 'EXPLICIT_DENY'
  | 'OWNERSHIP_REQUIRED'
  | 'OWNER_ENV_MISMATCH'
  | 'DEFAULT_DENY';

export interface PolicyDecision {
  allowed: boolean;
  reason: PolicyReason;
}

export function isOwnerEnvConfigured(): boolean {
  return Boolean(OWNER_ENV.email && OWNER_ENV.password);
}

export function isVerifiedAbsoluteOwner(subject: {
  email: string;
  role: 'OWNER' | 'ADMIN';
  ownerKey?: string | null;
  isActive?: boolean;
}): boolean {
  if (subject.role !== 'OWNER') return false;
  if (subject.ownerKey !== 'PRIMARY_OWNER') return false;
  if (subject.isActive === false) return false;
  if (!isOwnerEnvConfigured()) return false;
  return subject.email.trim().toLowerCase() === OWNER_ENV.email;
}

export function parsePermissionList(raw: unknown): string[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const unique = new Set<string>();
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (ALL_PERMISSION_SET.has(trimmed) || /^[a-z]+:\*$/.test(trimmed)) {
      unique.add(trimmed);
    }
  }
  return Array.from(unique);
}

export function sanitizeAdminPermissionLists(
  rawAllow: unknown,
  rawDeny: unknown,
): { allow: string[]; deny: string[]; rejectedSovereign: string[] } {
  const allowInput = parsePermissionList(rawAllow);
  const denyInput = parsePermissionList(rawDeny);
  const rejectedSovereign: string[] = [];
  const denySet = new Set<string>(denyInput);

  const allow = allowInput.filter((perm) => {
    if (perm.endsWith(':*')) {
      const resource = perm.slice(0, -2);
      if (resource === 'admins' || resource === 'integrations' || resource === 'system') {
        rejectedSovereign.push(perm);
        return false;
      }
      return true;
    }
    if (SOVEREIGN_PERMISSIONS.has(perm as PermissionKey)) {
      rejectedSovereign.push(perm);
      return false;
    }
    return !denySet.has(perm);
  });

  return { allow, deny: Array.from(denySet), rejectedSovereign };
}

function matchesPattern(permission: string, pattern: string): boolean {
  if (pattern === '*' || pattern === permission) return true;
  if (pattern.endsWith(':*')) {
    const prefix = pattern.slice(0, -1); // "products:"
    return permission.startsWith(prefix);
  }
  return false;
}

export function resolveEffectivePermissions(subject: PolicySubject): string[] {
  if (!subject.isActive) return [];
  if (isVerifiedAbsoluteOwner(subject)) return ['*'];
  if (subject.role === 'OWNER') return []; // Unverified/non-env owner holds zero permissions

  const allowed = new Set<string>(DEFAULT_ADMIN_PERMISSIONS);
  for (const perm of subject.allowPermissions) {
    if (SOVEREIGN_PERMISSIONS.has(perm as PermissionKey)) continue;
    if (perm.endsWith(':*')) {
      const resource = perm.slice(0, -2);
      if (resource === 'admins' || resource === 'integrations' || resource === 'system') continue;
      for (const def of PERMISSION_KEYS) {
        if (def.startsWith(`${resource}:`) && !SOVEREIGN_PERMISSIONS.has(def)) {
          allowed.add(def);
        }
      }
    } else if (ALL_PERMISSION_SET.has(perm)) {
      allowed.add(perm);
    }
  }

  return Array.from(allowed).filter((perm) => {
    if (SOVEREIGN_PERMISSIONS.has(perm as PermissionKey)) return false;
    return !subject.denyPermissions.some((deny) => matchesPattern(perm, deny));
  });
}

const OWN_FALLBACK_MAP: Partial<Record<PermissionKey, PermissionKey>> = {
  'products:update:all': 'products:update:own',
  'products:delete:all': 'products:delete:own',
};

export function evaluatePermission(
  subject: PolicySubject,
  required: PermissionKey,
  context?: PolicyContext,
): PolicyDecision {
  // Layer 1: Account status gate
  if (!subject.isActive) {
    return { allowed: false, reason: 'ACCOUNT_INACTIVE' };
  }

  // Layer 2: Absolute Env-Verified Owner gate
  if (subject.role === 'OWNER') {
    if (!isVerifiedAbsoluteOwner(subject)) {
      return { allowed: false, reason: 'OWNER_ENV_MISMATCH' };
    }
    return { allowed: true, reason: 'OWNER_ABSOLUTE' };
  }

  // Layer 3: Sovereign lock (cannot be delegated to any non-Owner)
  if (SOVEREIGN_PERMISSIONS.has(required)) {
    return { allowed: false, reason: 'SOVEREIGN_LOCKED' };
  }

  // Layer 4: Check ABAC ownership fallback when :all is denied or missing
  const effective = new Set(resolveEffectivePermissions(subject));
  const requiredDenied = subject.denyPermissions.some((pattern) => matchesPattern(required, pattern));

  if (!requiredDenied && effective.has(required)) {
    return { allowed: true, reason: 'ALLOWED_POLICY' };
  }

  // Layer 5: Polymorphic ABAC ownership fallback (:own vs :all)
  // Example: deny `products:update:all` + allow `products:update:own` restricts Admin to their own products.
  const ownPerm = OWN_FALLBACK_MAP[required];
  if (
    ownPerm &&
    !subject.denyPermissions.some((pattern) => matchesPattern(ownPerm, pattern)) &&
    effective.has(ownPerm)
  ) {
    if (
      context &&
      context.resourceOwnerId !== undefined &&
      context.resourceOwnerId !== null &&
      context.resourceOwnerId === subject.id
    ) {
      return { allowed: true, reason: 'ALLOWED_OWNERSHIP' };
    }
    return { allowed: false, reason: 'OWNERSHIP_REQUIRED' };
  }

  if (requiredDenied) {
    return { allowed: false, reason: 'EXPLICIT_DENY' };
  }

  return { allowed: false, reason: 'DEFAULT_DENY' };
}

function decisionMessage(reason: PolicyReason): string {
  switch (reason) {
    case 'ACCOUNT_INACTIVE':
      return 'Akun Anda sedang dinonaktifkan.';
    case 'SOVEREIGN_LOCKED':
    case 'OWNER_ENV_MISMATCH':
      return 'Akses absolut ini hanya untuk Owner utama yang terverifikasi di .env.';
    case 'EXPLICIT_DENY':
      return 'Izin ini secara eksplisit ditolak oleh Owner untuk akun Anda.';
    case 'OWNERSHIP_REQUIRED':
      return 'Anda hanya diizinkan mengelola data milik Anda sendiri.';
    default:
      return 'Anda tidak memiliki izin untuk melakukan tindakan ini.';
  }
}

export function requireAbsoluteOwner(req: Request, res: Response, next: NextFunction): void {
  const account = req.cmsAccount;
  if (!account) {
    res.status(401).json({ error: 'Sesi CMS tidak valid.' });
    return;
  }
  if (!isVerifiedAbsoluteOwner(account)) {
    res.status(403).json({ error: decisionMessage('SOVEREIGN_LOCKED') });
    return;
  }
  next();
}

export function requirePermission(
  permission: PermissionKey,
  contextResolver?: (req: Request) => PolicyContext | undefined,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const account = req.cmsAccount;
    if (!account) {
      res.status(401).json({ error: 'Sesi CMS tidak valid.' });
      return;
    }
    const decision = evaluatePermission(
      account,
      permission,
      contextResolver ? contextResolver(req) : undefined,
    );
    if (!decision.allowed) {
      res.status(403).json({ error: decisionMessage(decision.reason) });
      return;
    }
    next();
  };
}

export function canPerformWithContext(
  req: Request,
  res: Response,
  permission: PermissionKey,
  context: PolicyContext,
): boolean {
  const account = req.cmsAccount;
  if (!account) {
    res.status(401).json({ error: 'Sesi CMS tidak valid.' });
    return false;
  }
  const decision = evaluatePermission(account, permission, context);
  if (!decision.allowed) {
    res.status(403).json({ error: decisionMessage(decision.reason) });
    return false;
  }
  return true;
}
