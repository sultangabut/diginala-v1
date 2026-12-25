import type { Category, CoverLayout, CoverTheme, Order, OrderItem, Product, Subcategory } from '../types/store';
import { getStoreAssetUrl } from './storeApi';

const COVER_THEMES: CoverTheme[] = ['sage', 'forest', 'linen', 'slate', 'terracotta', 'charcoal', 'moss', 'sand'];
const COVER_LAYOUTS: CoverLayout[] = ['editorial', 'grid', 'minimal', 'architect', 'poster', 'stack'];

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function string(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'produk';
}

export function mapCategories(value: unknown): Category[] {
  const rawCategories = record(value).categories;
  if (!Array.isArray(rawCategories)) throw new Error('Format data kategori tidak valid.');
  return rawCategories.map((rawCategory, categoryIndex) => {
    const category = record(rawCategory);
    const id = number(category.id, categoryIndex + 1);
    const name = string(category.name, `Kategori ${id}`);
    const slug = string(category.slug, slugify(name));
    const children = Array.isArray(category.children) ? category.children : [];
    return {
      id,
      name,
      slug,
      description: string(category.description),
      iconName: 'layers',
      iconUrl: getStoreAssetUrl(string(category.iconUrl) || null),
      children: children.map((rawChild, childIndex): Subcategory => {
        const child = record(rawChild);
        const childId = number(child.id, childIndex + 1);
        const childName = string(child.name, `Subkategori ${childId}`);
        return {
          id: childId,
          name: childName,
          slug: string(child.slug, slugify(childName)),
          iconName: 'file-text',
          iconUrl: getStoreAssetUrl(string(child.iconUrl) || null),
          parentSlug: slug,
        };
      }),
    };
  });
}

export function mapProducts(value: unknown, categories: Category[]): Product[] {
  const rawProducts = record(value).products;
  if (!Array.isArray(rawProducts)) throw new Error('Format data produk tidak valid.');
  const categoriesById = new Map(categories.map((category) => [category.id, category]));
  return rawProducts.map((rawProduct, productIndex) => {
    const product = record(rawProduct);
    const id = number(product.id, productIndex + 1);
    const name = string(product.name, `Produk ${id}`);
    const categoryId = number(product.categoryId);
    const category = categoriesById.get(categoryId);
    const categoryName = string(product.categoryName, category?.name ?? 'Produk');
    const categorySlug = string(product.categorySlug, category?.slug ?? 'produk');
    const subcategoryName = string(product.subcategoryName, category?.children[0]?.name ?? 'Produk digital');
    const subcategorySlug = string(product.subcategorySlug, category?.children[0]?.slug ?? 'digital');
    const imagePath = string(product.coverUrl);
    const theme = COVER_THEMES[id % COVER_THEMES.length];
    const layout = COVER_LAYOUTS[id % COVER_LAYOUTS.length];
    const price = number(product.price);
    const rawPromotion = record(product.promotionPreview);
    const hasPromotion = typeof rawPromotion.discountedPrice === 'number';
    const promotionPreview = hasPromotion
      ? {
          discountedPrice: number(rawPromotion.discountedPrice),
          discountAmount: number(rawPromotion.discountAmount),
          discountType: rawPromotion.discountType === 'PERCENT' ? 'PERCENT' as const : 'FIXED' as const,
          discountValue: number(rawPromotion.discountValue),
        }
      : null;
    return {
      id,
      name,
      slug: string(product.slug, slugify(name)),
      sku: string(product.sku, `PRD-${id}`),
      price,
      categoryId,
      categorySlug,
      categoryName,
      subcategorySlug,
      subcategoryName,
      description: string(product.description),
      highlights: [],
      formatLabel: string(product.formatLabel, 'Produk digital'),
      fileSize: string(product.fileSize, '—'),
      edition: string(product.edition),
      licenseLabel: string(product.licenseLabel, 'Lisensi digital'),
      rating: number(product.rating),
      reviewCount: number(product.reviewCount),
      soldCount: number(product.soldCount),
      createdAt: string(product.createdAt, new Date(0).toISOString()),
      promotionPreview,
      coverTheme: theme,
      coverLayout: layout,
      coverKicker: categoryName,
      coverTitle: name,
      coverSubtitle: subcategoryName,
      coverCode: string(product.sku, `DL-${id}`),
      ...(imagePath ? { coverUrl: getStoreAssetUrl(imagePath) } : {}),
    };
  });
}

export function mapOrder(value: unknown, products: Product[]): Order {
  const order = record(value);
  const productById = new Map(products.map((product) => [product.id, product]));
  const rawItems = Array.isArray(order.items) ? order.items : [];
  const items = rawItems.map((rawItem): OrderItem => {
    const item = record(rawItem);
    const productId = number(item.productId);
    const product = productById.get(productId);
    const productName = string(item.productName, product?.name ?? `Produk ${productId}`);
    const quantity = number(item.quantity, 1);
    const unitPrice = number(item.unitPrice);
    return {
      productId,
      productName,
      categorySlug: product?.categorySlug ?? 'produk',
      productSlug: product?.slug ?? slugify(productName),
      formatLabel: product?.formatLabel ?? 'Produk digital',
      fileSize: product?.fileSize ?? '—',
      quantity,
      unitPrice,
      originalUnitPrice: unitPrice,
      lineTotal: number(item.lineTotal, unitPrice * quantity),
      coverTheme: product?.coverTheme ?? 'sage',
      coverLayout: product?.coverLayout ?? 'editorial',
      coverKicker: product?.coverKicker ?? 'Diginala',
      coverTitle: product?.coverTitle ?? productName,
      coverSubtitle: product?.coverSubtitle ?? '',
      coverCode: product?.coverCode ?? string(item.sku, `DL-${productId}`),
      ...(product?.coverUrl ? { coverUrl: product.coverUrl } : {}),
      hasDownload: Boolean(item.hasDownload),
      fileName: string(item.fileName) || null,
    };
  });

  const apiStatus = string(order.status).toUpperCase();
  const apiPaymentStatus = string(order.paymentStatus).toUpperCase();
  const status: Order['status'] =
    apiStatus === 'COMPLETED' || apiPaymentStatus === 'PAID'
      ? 'paid'
      : apiStatus === 'EXPIRED' || apiPaymentStatus === 'EXPIRED'
        ? 'expired'
        : apiStatus === 'CANCELLED' || apiPaymentStatus === 'CANCELLED'
          ? 'cancelled'
          : 'pending';
  return {
    orderNumber: string(order.orderNumber, 'Pesanan'),
    createdAt: string(order.createdAt, new Date().toISOString()),
    expiresAt: string(order.paymentExpiresAt, ''),
    status,
    paymentMethod: 'qris',
    paymentMethodName: 'QRIS',
    subtotal: number(order.subtotal),
    promoDiscount: 0,
    voucherCode: string(order.promotionCode) || null,
    voucherDiscount: number(order.discountTotal),
    fee: 0,
    total: number(order.total),
    qrisString: string(order.apiQrisQrString),
    qrisImageUrl: string(order.apiQrisQrImageUrl) || null,
    paymentStatus: apiPaymentStatus || apiStatus,
    invoiceId: string(order.apiQrisInvoiceId) || null,
    paymentUniqueCode: typeof order.apiQrisUniqueCode === 'number' ? order.apiQrisUniqueCode : null,
    paymentTotalAmount: typeof order.apiQrisTotalAmount === 'number' ? order.apiQrisTotalAmount : null,
    paidAt: string(order.paidAt) || null,
    items,
  };
}
