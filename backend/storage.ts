import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { STORAGE_DIR } from './config.ts';

export type StorageBucket =
  | 'avatars'
  | 'categories'
  | 'sliders'
  | 'og'
  | 'products/covers'
  | 'products/covers/thumbs'
  | 'products/files'
  | 'temp';

export type ImageOptimizePreset = 'avatar' | 'category' | 'product_cover' | 'slider' | 'og_cover';

const PRESETS: Record<ImageOptimizePreset, { width: number; height: number; fit: 'cover' | 'inside'; quality: number }> = {
  avatar: { width: 512, height: 512, fit: 'cover', quality: 82 },
  category: { width: 256, height: 256, fit: 'inside', quality: 84 },
  product_cover: { width: 1200, height: 1200, fit: 'inside', quality: 82 },
  slider: { width: 1920, height: 1080, fit: 'inside', quality: 82 },
  og_cover: { width: 1200, height: 630, fit: 'cover', quality: 82 },
};

const ALL_BUCKETS: StorageBucket[] = [
  'avatars',
  'categories',
  'sliders',
  'og',
  'products/covers',
  'products/covers/thumbs',
  'products/files',
  'temp',
];

const ALLOWED_PRODUCT_FILE_EXTS = new Set(['.zip', '.rar', '.pdf', '.epub', '.fig', '.psd', '.ai', '.sketch']);
const SAFE_KEY_RE = /^[a-f0-9]{16,32}\.(?:webp|svg|jpg|jpeg|png|zip|rar|pdf|epub|fig|psd|ai|sketch)$/i;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PRODUCT_FILE_BYTES = 250 * 1024 * 1024;

export function ensureStorageDirectories(): void {
  for (const bucket of ALL_BUCKETS) {
    fs.mkdirSync(path.join(STORAGE_DIR, bucket), { recursive: true });
  }
}

export function getTempDir(): string {
  ensureStorageDirectories();
  return path.resolve(STORAGE_DIR, 'temp');
}

export async function safeUnlink(filePath: string | null | undefined): Promise<void> {
  if (!filePath) return;
  try {
    await fsp.unlink(filePath);
  } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) {
      // ignore non-fatal cleanup errors so original errors are preserved
    }
  }
}

export async function cleanupStaleTempFiles(maxAgeMs = 60 * 60 * 1000): Promise<void> {
  const tempDir = getTempDir();
  const cutoff = Date.now() - maxAgeMs;
  try {
    const entries = await fsp.readdir(tempDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const fullPath = path.join(tempDir, entry.name);
      try {
        const stat = await fsp.stat(fullPath);
        if (stat.mtimeMs < cutoff) {
          await fsp.unlink(fullPath);
        }
      } catch {
        // ignore concurrent temp file deletion
      }
    }
  } catch {
    // non-fatal maintenance
  }
}

export function resolveBucketPath(bucket: StorageBucket, filename: string): string | null {
  if (!SAFE_KEY_RE.test(filename)) return null;
  const baseDir = path.resolve(STORAGE_DIR, bucket);
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

export function sanitizeOriginalName(name: string, fallback = 'file'): string {
  const cleaned = String(name || '')
    .replace(/[\\/]/g, '_')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 180);
  return cleaned || fallback;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`;
}

export function sanitizeSvg(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('<svg') && !trimmed.includes('<svg')) return null;
  // Strip dangerous elements, event handlers, and external URLs
  const stripped = trimmed
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<(?:script|foreignObject|iframe|object|embed|style)[\s\S]*?<\/(?:script|foreignObject|iframe|object|embed|style)>/gi, '')
    .replace(/<(?:script|foreignObject|iframe|object|embed|style)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript|data|https?):[^"]*"|'\s*(?:javascript|data|https?):[^']*')/gi, '');
  if (!/<svg[\s>]/i.test(stripped) || !/<\/svg>/i.test(stripped)) return null;
  return stripped;
}

export async function saveOptimizedImage(
  bucket: Exclude<StorageBucket, 'products/files' | 'temp'>,
  inputBuffer: Buffer,
  preset: ImageOptimizePreset,
  mimeHint?: string,
): Promise<{ key: string; url: string; mime: string; bytes: number }> {
  ensureStorageDirectories();
  if (inputBuffer.length === 0 || inputBuffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Ukuran gambar tidak valid (maksimal 10 MB).');
  }

  // Keep category SVG icons clean and lightweight without rasterizing
  if (bucket === 'categories' && (mimeHint === 'image/svg+xml' || inputBuffer.slice(0, 200).toString('utf8').includes('<svg'))) {
    const safeSvg = sanitizeSvg(inputBuffer.toString('utf8'));
    if (!safeSvg) throw new Error('Berkas SVG tidak valid atau tidak aman.');
    const key = `${randomBytes(12).toString('hex')}.svg`;
    const filePath = resolveBucketPath(bucket, key);
    if (!filePath) throw new Error('Gagal menentukan path penyimpanan.');
    const content = Buffer.from(safeSvg, 'utf8');
    await fsp.writeFile(filePath, content, { flag: 'wx' });
    return { key, url: `/media/${bucket}/${key}`, mime: 'image/svg+xml', bytes: content.length };
  }

  const rule = PRESETS[preset];
  const optimized = await sharp(inputBuffer, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({
      width: rule.width,
      height: rule.height,
      fit: rule.fit,
      withoutEnlargement: true,
    })
    .webp({ quality: rule.quality, effort: 4 })
    .toBuffer();

  const key = `${randomBytes(12).toString('hex')}.webp`;
  const filePath = resolveBucketPath(bucket, key);
  if (!filePath) throw new Error('Gagal menentukan path penyimpanan.');
  await fsp.writeFile(filePath, optimized, { flag: 'wx' });

  // Pre-generate a lightweight 480px WebP thumbnail for product cards (zero runtime resize CPU)
  if (bucket === 'products/covers') {
    const thumbPath = resolveBucketPath('products/covers/thumbs', key);
    if (thumbPath) {
      try {
        const thumb = await sharp(optimized)
          .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 78, effort: 4 })
          .toBuffer();
        await fsp.writeFile(thumbPath, thumb, { flag: 'wx' });
      } catch {
        // Non-fatal: GET ?size=thumb falls back cleanly to the full cover
      }
    }
  }

  return {
    key,
    url: `/media/${bucket}/${key}`,
    mime: 'image/webp',
    bytes: optimized.length,
  };
}

export async function saveProductFile(
  inputBuffer: Buffer,
  originalName: string,
): Promise<{ key: string; originalName: string; sizeLabel: string; bytes: number }> {
  ensureStorageDirectories();
  if (inputBuffer.length === 0 || inputBuffer.length > MAX_PRODUCT_FILE_BYTES) {
    throw new Error('Ukuran berkas produk tidak valid.');
  }
  const safeName = sanitizeOriginalName(originalName, 'product.zip');
  const ext = path.extname(safeName).toLowerCase();
  if (!ALLOWED_PRODUCT_FILE_EXTS.has(ext)) {
    throw new Error('Format berkas produk tidak didukung. Gunakan zip, rar, pdf, epub, fig, psd, ai, atau sketch.');
  }
  const key = `${randomBytes(16).toString('hex')}${ext}`;
  const filePath = resolveBucketPath('products/files', key);
  if (!filePath) throw new Error('Gagal menentukan path penyimpanan.');
  await fsp.writeFile(filePath, inputBuffer, { flag: 'wx' });
  return {
    key,
    originalName: safeName,
    sizeLabel: formatBytes(inputBuffer.length),
    bytes: inputBuffer.length,
  };
}

export async function saveProductFileFromDisk(
  tempPath: string,
  originalName: string,
  knownSize?: number,
): Promise<{ key: string; originalName: string; sizeLabel: string; bytes: number }> {
  ensureStorageDirectories();
  const stat = await fsp.stat(tempPath);
  const bytes = knownSize && knownSize > 0 ? knownSize : stat.size;
  if (bytes <= 0 || bytes > MAX_PRODUCT_FILE_BYTES) {
    throw new Error('Ukuran berkas produk tidak valid.');
  }
  const safeName = sanitizeOriginalName(originalName, 'product.zip');
  const ext = path.extname(safeName).toLowerCase();
  if (!ALLOWED_PRODUCT_FILE_EXTS.has(ext)) {
    throw new Error('Format berkas produk tidak didukung. Gunakan zip, rar, pdf, epub, fig, psd, ai, atau sketch.');
  }
  const key = `${randomBytes(16).toString('hex')}${ext}`;
  const filePath = resolveBucketPath('products/files', key);
  if (!filePath) throw new Error('Gagal menentukan path penyimpanan.');
  try {
    await fsp.rename(tempPath, filePath);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'EXDEV') {
      await fsp.copyFile(tempPath, filePath);
      await safeUnlink(tempPath);
    } else {
      throw error;
    }
  }
  return {
    key,
    originalName: safeName,
    sizeLabel: formatBytes(bytes),
    bytes,
  };
}

export function getMimeForStorageKey(key: string): string {
  const ext = path.extname(key).toLowerCase();
  const mimes: Record<string, string> = {
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.zip': 'application/zip',
    '.rar': 'application/vnd.rar',
    '.pdf': 'application/pdf',
    '.epub': 'application/epub+zip',
  };
  return mimes[ext] || 'application/octet-stream';
}

export async function readStorageFile(
  bucket: StorageBucket,
  key: string,
): Promise<{ data: Buffer; mime: string } | null> {
  const filePath = resolveBucketPath(bucket, key);
  if (!filePath) return null;
  try {
    const data = await fsp.readFile(filePath);
    return { data, mime: getMimeForStorageKey(key) };
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

export async function deleteStorageFile(bucket: StorageBucket, key: string | null | undefined): Promise<void> {
  if (!key) return;
  const normalizedKey = key.includes('/') ? path.posix.basename(key) : key;
  const filePath = resolveBucketPath(bucket, normalizedKey);
  if (!filePath) return;
  try {
    await fsp.unlink(filePath);
  } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) {
      throw error;
    }
  }
  if (bucket === 'products/covers') {
    const thumbPath = resolveBucketPath('products/covers/thumbs', normalizedKey);
    if (thumbPath) await safeUnlink(thumbPath);
  }
}
