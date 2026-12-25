import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import nodemailer from 'nodemailer';
import { CMS_AUTH_SECRET } from './config.ts';

export type ApiQrisCredentials = {
  apiKey: string;
  webhookSecret: string;
};

export type ApiQrisInvoiceStatus = 'pending' | 'paid' | 'expired' | 'cancelled';

export type ApiQrisInvoice = {
  id: string;
  orderId: string;
  amount: number;
  uniqueCode: number;
  totalAmount: number;
  status: ApiQrisInvoiceStatus;
  qrisString: string;
  qrImageUrl: string;
  expiresAt: string;
  paidAt?: string | null;
};

const APIQRIS_BASE = 'https://app.apiqris.com/v1';
const MAX_WEBHOOK_AGE_SEC = 300;

function encryptionKey(secret = CMS_AUTH_SECRET): Buffer {
  return createHash('sha256')
    .update('diginala:payment-gateway:apiqris-credentials:v1\u0000')
    .update(secret)
    .digest();
}

export function encryptApiQrisCredentials(credentials: ApiQrisCredentials): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const payload = JSON.stringify({
    apiKey: credentials.apiKey.trim(),
    webhookSecret: credentials.webhookSecret,
  });
  const ciphertext = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  return [
    'v1',
    iv.toString('base64'),
    cipher.getAuthTag().toString('base64'),
    ciphertext.toString('base64'),
  ].join('.');
}

export function decryptApiQrisCredentials(encrypted: string): ApiQrisCredentials {
  const [version, ivText, tagText, cipherText, extra] = encrypted.split('.');
  if (version !== 'v1' || !ivText || !tagText || !cipherText || extra !== undefined) {
    throw new Error('Format kredensial APIQris tidak valid.');
  }
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivText, 'base64'));
  decipher.setAuthTag(Buffer.from(tagText, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(cipherText, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  const parsed = JSON.parse(plain) as Partial<ApiQrisCredentials>;
  if (!parsed.apiKey || !parsed.webhookSecret) {
    throw new Error('Data kredensial APIQris tidak lengkap.');
  }
  return { apiKey: parsed.apiKey, webhookSecret: parsed.webhookSecret };
}

export function verifyApiQrisWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!secret || !signatureHeader) return false;
  const parts = new Map<string, string>();
  for (const segment of signatureHeader.split(',')) {
    const [k, v, ...rest] = segment.trim().split('=');
    if (!k || !v || rest.length > 0 || parts.has(k)) return false;
    parts.set(k, v);
  }
  const t = parts.get('t');
  const v1 = parts.get('v1');
  if (!t || !/^\d+$/.test(t) || !v1 || !/^[a-f0-9]{64}$/i.test(v1)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - Number(t)) > MAX_WEBHOOK_AGE_SEC) return false;

  const expected = createHmac('sha256', secret).update(`${t}.`).update(rawBody).digest();
  const provided = Buffer.from(v1, 'hex');
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

export function createApiQrisClient(apiKey: string) {
  async function callApi<T>(endpoint: string, method: 'GET' | 'POST', body?: Record<string, unknown>): Promise<T> {
    const res = await fetch(`${APIQRIS_BASE}${endpoint}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
    const text = await res.text();
    const json = (() => {
      try {
        return JSON.parse(text) as Record<string, unknown>;
      } catch {
        return null;
      }
    })();
    if (!res.ok) {
      const errObj = json?.error as { message?: string } | undefined;
      throw new Error(errObj?.message || `APIQris mengembalikan HTTP ${res.status}.`);
    }
    return json as T;
  }

  return {
    async createInvoice(input: {
      amount: number;
      orderId: string;
      callbackUrl?: string;
      description?: string;
      customerWhatsapp?: string;
    }): Promise<ApiQrisInvoice> {
      const raw = await callApi<Record<string, unknown>>('/invoices', 'POST', {
        amount: input.amount,
        order_id: input.orderId,
        ...(input.callbackUrl ? { callback_url: input.callbackUrl } : {}),
        ...(input.description ? { description: input.description } : {}),
        ...(input.customerWhatsapp ? { customer_whatsapp: input.customerWhatsapp } : {}),
      });
      const id = raw?.id ? String(raw.id) : '';
      const totalAmount = Number(raw?.total_amount);
      if (!id || !Number.isFinite(totalAmount) || totalAmount <= 0) {
        throw new Error('Respons pembuatan invoice APIQris tidak lengkap.');
      }
      return {
        id,
        orderId: String(raw.order_id || input.orderId),
        amount: Number(raw.amount) || input.amount,
        uniqueCode: Number(raw.unique_code) || 0,
        totalAmount,
        status: (String(raw.status || 'pending').toLowerCase() as ApiQrisInvoiceStatus),
        qrisString: String(raw.qris_string || ''),
        qrImageUrl: String(raw.qr_image_url || ''),
        expiresAt: String(raw.expires_at || ''),
        paidAt: raw.paid_at ? String(raw.paid_at) : null,
      };
    },
    async getAccount() {
      return callApi<{ id: string; name: string; mode: 'test' | 'live'; pending_invoices: number }>('/me', 'GET');
    },
  };
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASSWORD);
}

export async function sendMail(input: { to: string; subject: string; text: string; html?: string }): Promise<boolean> {
  if (!isSmtpConfigured()) return false;
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass: process.env.SMTP_PASSWORD!,
    },
  });
  await transporter.sendMail({
    from: process.env.MAIL_FROM?.trim() || `Diginala <${process.env.SMTP_USER!.trim()}>`,
    to: input.to,
    subject: input.subject,
    text: input.text,
    ...(input.html ? { html: input.html } : {}),
  });
  return true;
}
