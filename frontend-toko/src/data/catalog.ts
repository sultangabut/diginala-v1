import type {
  Category,
  PaymentMethod,
  Product,
  Voucher,
} from '../types/store.ts';

export interface StoreFaqItem {
  question: string;
  answer: string;
}

export const SITE_CONFIG = {
  name: 'Diginala',
  tagline: 'Toko Produk Digital',
  description: 'Jelajahi produk digital pilihan di Diginala.',
  storeDescription: 'Katalog produk digital Diginala.',
  keywords: 'produk digital, diginala',
  locale: 'id_ID',
  inLanguage: 'id-ID',
  currency: 'IDR',
  country: 'ID',
  countryName: 'Indonesia',
  ogImagePath: '/og-cover.jpg',
  ogImageAlt: 'Diginala, toko produk digital',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  productOgImageWidth: 1200,
  productOgImageHeight: 630,
  logoPath: '/logo.png',
  logoWidth: 512,
  logoHeight: 512,
  contactEmail: 'diginalaindonesia@gmail.com',
  priceValidUntil: '2027-12-31',
} as const;

export function getProductOgImagePath(slug: string): string {
  return `/og/products/${slug}.jpg`;
}

export const PRIVATE_DISALLOW_PATHS: readonly string[] = [
  '/cart',
  '/checkout',
  '/payment/',
  '/orders',
  '/profile',
  '/chat',
  '/notifications',
  '/login',
  '/register',
  '/forgot-password',
];

export const AI_CRAWLER_AGENTS: readonly string[] = [
  'OAI-SearchBot',
  'GPTBot',
  'ClaudeBot',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
];

export const STORE_FAQS: readonly StoreFaqItem[] = [];
export const CATEGORIES: Category[] = [];
export const PRODUCTS: Product[] = [];
export const VOUCHERS: Voucher[] = [];

export const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'qris',
    name: 'QRIS Instan',
    description: 'Scan lewat aplikasi pembayaran yang mendukung QRIS.',
    fee: 0,
  },
  {
    id: 'bca_va',
    name: 'BCA Virtual Account',
    description: 'Pembayaran melalui Virtual Account BCA.',
    fee: 2500,
  },
  {
    id: 'mandiri_va',
    name: 'Mandiri Virtual Account',
    description: 'Pembayaran melalui Virtual Account Mandiri.',
    fee: 2500,
  },
  {
    id: 'ewallet',
    name: 'E-Wallet Instan',
    description: 'Pembayaran melalui dompet digital.',
    fee: 1000,
  },
];

export const TRENDING_KEYWORDS: string[] = [];
