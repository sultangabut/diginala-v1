import type { Product, Voucher } from '../types/store';

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return idrFormatter.format(Math.max(0, Math.round(amount)));
}

function parseTimestamp(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(iso)) {
    return new Date(`${iso.replace(' ', 'T')}Z`);
  }
  return new Date(iso);
}

export function formatRelativeDate(iso: string): string {
  const date = parseTimestamp(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = parseTimestamp(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(iso: string): string {
  const date = parseTimestamp(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getEffectivePrice(product: Product): number {
  return product.promotionPreview?.discountedPrice ?? product.price;
}

export function getDiscountBadgeText(product: Product): string | null {
  const promo = product.promotionPreview;
  if (!promo) return null;
  if (promo.discountType === 'PERCENT') {
    return `−${promo.discountValue}%`;
  }
  return `−${formatRupiah(promo.discountAmount)}`;
}

export function computeVoucherDiscount(voucher: Voucher, subtotalAfterPromo: number): number {
  if (subtotalAfterPromo < voucher.minSubtotal) return 0;
  let discount = 0;
  if (voucher.discountType === 'PERCENT') {
    discount = Math.round((subtotalAfterPromo * voucher.discountValue) / 100);
    if (voucher.maxDiscount) {
      discount = Math.min(discount, voucher.maxDiscount);
    }
  } else {
    discount = voucher.discountValue;
  }
  return Math.min(discount, subtotalAfterPromo);
}

export function suggestUsernameFromName(name: string): string {
  let suggestion = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 30);
  if (suggestion.length > 0 && suggestion.length < 5) {
    suggestion = suggestion.padEnd(5, '1');
  }
  return suggestion;
}
