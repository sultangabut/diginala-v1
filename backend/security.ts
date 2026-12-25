import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { CMS_AUTH_SECRET, CORS_ORIGINS, TOKO_AUTH_SECRET } from './config.ts';
import { queryOne, stmt } from './db.ts';
import {
  isVerifiedAbsoluteOwner,
  parsePermissionList,
  requireAbsoluteOwner,
  resolveEffectivePermissions,
  type PolicySubject,
} from './permissions.ts';

export type AuthScope = 'CMS' | 'STORE';

export interface CmsAccount extends PolicySubject {
  id: number;
  name: string;
  email: string;
  role: 'OWNER' | 'ADMIN';
  ownerKey: string | null;
  isActive: boolean;
  isAbsoluteOwner: boolean;
  permissions: string[];
  allowPermissions: string[];
  denyPermissions: string[];
  policyVersion: number;
  avatarUrl: string | null;
}

export interface StoreCustomer {
  id: number;
  name: string;
  email: string;
  whatsapp: string;
  username: string;
  emailVerified: boolean;
}

declare global {
  namespace Express {
    interface Request {
      cmsAccount?: CmsAccount;
      storeCustomer?: StoreCustomer;
      rawBody?: Buffer;
    }
  }
}

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const CMS_COOKIE = 'dg_cms_sid';
const STORE_COOKIE = 'dg_toko_sid';
const CMS_CSRF_COOKIE = 'dg_cms_csrf';
const STORE_CSRF_COOKIE = 'dg_toko_csrf';

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, 64, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt);
  return `scrypt:${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hashHex] = stored.split(':');
  if (algo !== 'scrypt' || !salt || !hashHex) return false;
  const derived = await scryptAsync(password, salt);
  const expected = Buffer.from(hashHex, 'hex');
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function equalSafe(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function parseCookies(req: Request): Record<string, string> {
  const result: Record<string, string> = {};
  const raw = req.headers.cookie;
  if (!raw) return result;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function cookieAttrs(maxAgeSeconds: number, httpOnly: boolean): string {
  const parts = [`Path=/`, `Max-Age=${maxAgeSeconds}`, `SameSite=None`, `Secure`, `Partitioned`];
  if (httpOnly) parts.push('HttpOnly');
  return parts.join('; ');
}

function appendCookie(res: Response, value: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [value]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, value]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), value]);
  }
}

export function createSession(
  res: Response,
  scope: AuthScope,
  subjectId: number,
  role?: string,
  policyVersion = 1,
): string {
  const token = randomBytes(32).toString('hex');
  const tokenHash = sha256(token);
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  stmt(
    `INSERT INTO sessions (token_hash, scope, subject_id, role, policy_version, expires_at) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(tokenHash, scope, subjectId, role ?? null, policyVersion, expiresAt);

  const name = scope === 'CMS' ? CMS_COOKIE : STORE_COOKIE;
  appendCookie(res, `${name}=${token}; ${cookieAttrs(SESSION_TTL_SECONDS, true)}`);
  return token;
}

export function destroySession(req: Request, res: Response, scope: AuthScope): void {
  const cookies = parseCookies(req);
  const name = scope === 'CMS' ? CMS_COOKIE : STORE_COOKIE;
  const token = cookies[name];
  if (token) {
    stmt('DELETE FROM sessions WHERE token_hash = ? AND scope = ?').run(sha256(token), scope);
  }
  appendCookie(res, `${name}=; ${cookieAttrs(0, true)}`);
}

export function issueCsrfToken(res: Response, scope: AuthScope): string {
  const secret = scope === 'CMS' ? CMS_AUTH_SECRET : TOKO_AUTH_SECRET;
  const nonce = randomBytes(24).toString('hex');
  const sig = createHmac('sha256', secret).update(`${scope}:${nonce}`).digest('hex');
  const token = `${nonce}.${sig}`;
  const cookieName = scope === 'CMS' ? CMS_CSRF_COOKIE : STORE_CSRF_COOKIE;
  appendCookie(res, `${cookieName}=${token}; ${cookieAttrs(SESSION_TTL_SECONDS, true)}`);
  return token;
}

export function verifyCsrf(scope: AuthScope) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      next();
      return;
    }

    const secret = scope === 'CMS' ? CMS_AUTH_SECRET : TOKO_AUTH_SECRET;
    const cookieName = scope === 'CMS' ? CMS_CSRF_COOKIE : STORE_CSRF_COOKIE;
    const cookies = parseCookies(req);
    const cookieToken = cookies[cookieName] || '';
    const headerToken = String(req.headers['x-csrf-token'] || '');
    const [nonce, sig, extra] = cookieToken.split('.');

    if (!nonce || !sig || extra !== undefined || !equalSafe(cookieToken, headerToken)) {
      res.status(403).json({ error: 'Token CSRF tidak valid.' });
      return;
    }
    const expected = createHmac('sha256', secret).update(`${scope}:${nonce}`).digest('hex');
    if (!equalSafe(sig, expected)) {
      res.status(403).json({ error: 'Token CSRF tidak valid.' });
      return;
    }
    next();
  };
}

export function buildCmsAccount(row: {
  id: number;
  name: string;
  email: string;
  role: 'OWNER' | 'ADMIN';
  owner_key: string | null;
  is_active: number;
  allow_permissions: string;
  deny_permissions: string;
  policy_version: number;
  avatar_url: string | null;
}): CmsAccount {
  const allowPermissions = parsePermissionList(row.allow_permissions);
  const denyPermissions = parsePermissionList(row.deny_permissions);
  const subject: PolicySubject = {
    id: row.id,
    email: row.email,
    role: row.role,
    ownerKey: row.owner_key,
    isActive: row.is_active === 1,
    allowPermissions,
    denyPermissions,
    policyVersion: Number(row.policy_version) || 1,
  };
  const isAbsoluteOwner = isVerifiedAbsoluteOwner(subject);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    ownerKey: row.owner_key,
    isActive: subject.isActive,
    isAbsoluteOwner,
    permissions: resolveEffectivePermissions(subject),
    allowPermissions: isAbsoluteOwner ? ['*'] : allowPermissions,
    denyPermissions: isAbsoluteOwner ? [] : denyPermissions,
    policyVersion: subject.policyVersion,
    avatarUrl: row.avatar_url,
  };
}

export function readCmsSession(req: Request): CmsAccount | null {
  const cookies = parseCookies(req);
  const token = cookies[CMS_COOKIE];
  if (!token) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const row = queryOne<{
    id: number;
    name: string;
    email: string;
    role: 'OWNER' | 'ADMIN';
    owner_key: string | null;
    is_active: number;
    allow_permissions: string;
    deny_permissions: string;
    policy_version: number;
    session_policy_version: number;
    avatar_url: string | null;
  }>(
    `SELECT u.id, u.name, u.email, u.role, u.owner_key, u.is_active,
            u.allow_permissions, u.deny_permissions, u.policy_version,
            s.policy_version AS session_policy_version, u.avatar_url
     FROM sessions s
     JOIN users u ON u.id = s.subject_id
     WHERE s.token_hash = ? AND s.scope = 'CMS' AND s.expires_at > ?`,
    sha256(token),
    nowSec,
  );
  if (!row) return null;
  if (row.is_active !== 1) return null;
  if (Number(row.session_policy_version) !== Number(row.policy_version)) return null;

  const account = buildCmsAccount(row);
  // Absolute rule: OWNER sessions are only valid if tied to the single env-configured PRIMARY_OWNER
  if (account.role === 'OWNER' && !account.isAbsoluteOwner) {
    return null;
  }
  return account;
}

export function requireCmsAuth(req: Request, res: Response, next: NextFunction): void {
  const account = readCmsSession(req);
  if (!account) {
    res.status(401).json({ error: 'Sesi CMS tidak valid.' });
    return;
  }
  req.cmsAccount = account;
  next();
}

export const requireCmsOwner = requireAbsoluteOwner;

export function readStoreSession(req: Request): StoreCustomer | null {
  const cookies = parseCookies(req);
  const token = cookies[STORE_COOKIE];
  if (!token) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const row = queryOne<{
    id: number;
    name: string;
    email: string;
    whatsapp: string;
    username: string;
    email_verified: number;
  }>(
    `SELECT c.id, c.name, c.email, c.whatsapp, c.username, c.email_verified
     FROM sessions s
     JOIN customers c ON c.id = s.subject_id
     WHERE s.token_hash = ? AND s.scope = 'STORE' AND s.expires_at > ?`,
    sha256(token),
    nowSec,
  );
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    whatsapp: row.whatsapp,
    username: row.username,
    emailVerified: row.email_verified === 1,
  };
}

export function requireStoreAuth(req: Request, res: Response, next: NextFunction): void {
  const customer = readStoreSession(req);
  if (!customer) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
    return;
  }
  req.storeCustomer = customer;
  next();
}

export function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin?.replace(/\/+$/, '');
  const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();

  let allowed = false;
  if (!origin) {
    allowed = false;
  } else if (CORS_ORIGINS.has(origin)) {
    allowed = true;
  } else {
    try {
      const originHost = new URL(origin).host;
      if (forwardedHost && originHost === forwardedHost) {
        allowed = true;
      }
    } catch {
      allowed = false;
    }
  }

  if (allowed && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  const MAX_KEYS = 5000;
  let lastPrune = Date.now();
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (now - lastPrune > windowMs || hits.size > MAX_KEYS) {
      lastPrune = now;
      for (const [k, timestamps] of hits) {
        const active = timestamps.filter((ts) => now - ts < windowMs);
        if (active.length === 0) hits.delete(k);
        else hits.set(k, active);
      }
      if (hits.size > MAX_KEYS) {
        const excess = hits.size - MAX_KEYS;
        let removed = 0;
        for (const k of hits.keys()) {
          hits.delete(k);
          if (++removed >= excess) break;
        }
      }
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const bucket = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (bucket.length >= maxRequests) {
      res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
      return;
    }
    bucket.push(now);
    hits.set(key, bucket);
    next();
  };
}
