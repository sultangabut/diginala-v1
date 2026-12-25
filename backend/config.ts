import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function findRootDir(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, 'package.json')) && fs.existsSync(path.join(dir, 'tsconfig.base.json'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

export const ROOT_DIR = findRootDir();
export const APP_BUILD_DIR = path.resolve(ROOT_DIR, 'app_build');
export const STORAGE_DIR = path.resolve(ROOT_DIR, process.env.STORAGE_DIR?.trim() || 'storage');

export const DATABASE_DIR = path.resolve(ROOT_DIR, 'database');

function resolveDatabasePath(): string {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return path.resolve(DATABASE_DIR, 'diginala.db');
  const filePart = raw.startsWith('file:') ? raw.slice('file:'.length) : raw;
  const resolved = path.isAbsolute(filePart) ? path.resolve(filePart) : path.resolve(ROOT_DIR, filePart);
  if (resolved !== DATABASE_DIR && resolved.startsWith(`${DATABASE_DIR}${path.sep}`)) {
    return resolved;
  }
  return path.resolve(DATABASE_DIR, 'diginala.db');
}

export const DATABASE_PATH = resolveDatabasePath();

export const DOMAINS = {
  api: (process.env.API_URL?.trim() || 'https://api.diginala.com').replace(/\/+$/, ''),
  cms: (process.env.CMS_URL?.trim() || 'https://cms.diginala.com').replace(/\/+$/, ''),
  toko: (process.env.SITE_URL?.trim() || 'https://diginala.com').replace(/\/+$/, ''),
} as const;

export const PORTS = {
  toko: Number(process.env.PORT) || 3000,
  api: Number(process.env.API_PORT || process.env.PORT) || 4000,
  cms: Number(process.env.CMS_PORT) || 3001,
} as const;

export const HOST = process.env.HOST?.trim() || '0.0.0.0';
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral fallback avoids hardcoded secrets while keeping single-process preview usable.
export const CMS_AUTH_SECRET = process.env.CMS_AUTH_SECRET?.trim() || randomBytes(32).toString('hex');
export const TOKO_AUTH_SECRET = process.env.TOKO_AUTH_SECRET?.trim() || randomBytes(32).toString('hex');

const DEFAULT_ORIGINS = [
  'https://diginala.com',
  'https://www.diginala.com',
  'https://cms.diginala.com',
  'https://api.diginala.com',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:4000',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
];

export const CORS_ORIGINS = new Set(
  [
    ...DEFAULT_ORIGINS,
    ...(process.env.CORS_ORIGINS || '').split(','),
  ]
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);

export const OWNER_ENV = {
  name: process.env.OWNER_NAME?.trim() || '',
  email: process.env.OWNER_EMAIL?.trim().toLowerCase() || '',
  password: process.env.OWNER_PASSWORD || '',
} as const;
