import {
  AI_CRAWLER_AGENTS,
  CATEGORIES,
  getProductOgImagePath,
  PAYMENT_METHODS,
  PRIVATE_DISALLOW_PATHS,
  PRODUCTS,
  SITE_CONFIG,
  STORE_FAQS,
  VOUCHERS,
} from '../data/catalog.ts';
import type { Product } from '../types/store.ts';

export interface ProductSeoMeta {
  priceAmount: number;
  priceCurrency?: string;
  availability?: 'in stock' | 'out of stock';
}

export interface ResolvedRouteSeo {
  status: number;
  title: string;
  fullTitle: string;
  description: string;
  canonicalPath: string;
  type: 'website' | 'product';
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  noIndex: boolean;
  productMeta?: ProductSeoMeta;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
  noscriptHtml?: string;
}

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

function formatIdr(amount: number): string {
  return idrFormatter.format(Math.max(0, Math.round(amount)));
}

function getEffectiveProductPrice(product: Product): number {
  return product.promotionPreview?.discountedPrice ?? product.price;
}

export function normalizeOrigin(raw?: string | null): string {
  if (!raw) return '';
  return raw.trim().replace(/\/+$/, '');
}

export function getClientCanonicalOrigin(): string {
  if (typeof document !== 'undefined') {
    const meta = document.querySelector('meta[name="diginala-origin"]')?.getAttribute('content');
    const clean = normalizeOrigin(meta);
    if (clean && /^https?:\/\//i.test(clean)) {
      return clean;
    }
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
}

export function formatFullTitle(title: string): string {
  return title.includes(SITE_CONFIG.name) ? title : `${title} — ${SITE_CONFIG.name}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/-->/g, '--\\>');
}

export function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function truncateMetaDescription(text: string, maxLength = 155): string {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (normalized.length <= maxLength) return normalized;
  const sliced = normalized.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).replace(/[,.;:\s]+$/, '');
}

function toIsoDate(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

function getLatestCatalogDate(): string {
  const timestamps = PRODUCTS.map((p) => new Date(p.createdAt).getTime()).filter((t) => !Number.isNaN(t));
  if (timestamps.length === 0) return toIsoDate();
  return toIsoDate(new Date(Math.max(...timestamps)).toISOString());
}

function getCategoryLastMod(categorySlug: string, fallback: string): string {
  const timestamps = PRODUCTS.filter((p) => p.categorySlug === categorySlug)
    .map((p) => new Date(p.createdAt).getTime())
    .filter((t) => !Number.isNaN(t));
  if (timestamps.length === 0) return fallback;
  return toIsoDate(new Date(Math.max(...timestamps)).toISOString());
}

function getSubcategoryLastMod(categorySlug: string, subcategorySlug: string, fallback: string): string {
  const timestamps = PRODUCTS.filter(
    (p) => p.categorySlug === categorySlug && p.subcategorySlug === subcategorySlug,
  )
    .map((p) => new Date(p.createdAt).getTime())
    .filter((t) => !Number.isNaN(t));
  if (timestamps.length === 0) return fallback;
  return toIsoDate(new Date(Math.max(...timestamps)).toISOString());
}

export function buildStoreBaseGraph(origin: string): Record<string, unknown> {
  const cleanOrigin = normalizeOrigin(origin);
  const storeId = `${cleanOrigin}/#store`;
  const websiteId = `${cleanOrigin}/#website`;
  const faqId = `${cleanOrigin}/#faq`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'OnlineStore',
        '@id': storeId,
        name: SITE_CONFIG.name,
        url: `${cleanOrigin}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${cleanOrigin}${SITE_CONFIG.logoPath}`,
          width: SITE_CONFIG.logoWidth,
          height: SITE_CONFIG.logoHeight,
        },
        image: `${cleanOrigin}${SITE_CONFIG.ogImagePath}`,
        email: SITE_CONFIG.contactEmail,
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: SITE_CONFIG.contactEmail,
          availableLanguage: 'Indonesian',
          areaServed: SITE_CONFIG.country,
        },
        description: SITE_CONFIG.storeDescription,
        inLanguage: SITE_CONFIG.inLanguage,
        currenciesAccepted: SITE_CONFIG.currency,
        paymentAccepted: PAYMENT_METHODS.map((m) => m.name).join(', '),
        areaServed: {
          '@type': 'Country',
          name: SITE_CONFIG.countryName,
        },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: `Katalog Produk Digital ${SITE_CONFIG.name}`,
          itemListElement: CATEGORIES.map((cat) => ({
            '@type': 'OfferCatalog',
            name: cat.name,
            description: cat.description,
            url: `${cleanOrigin}/categories/${cat.slug}`,
          })),
        },
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: SITE_CONFIG.name,
        url: `${cleanOrigin}/`,
        inLanguage: SITE_CONFIG.inLanguage,
        publisher: { '@id': storeId },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${cleanOrigin}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'FAQPage',
        '@id': faqId,
        mainEntity: STORE_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function buildHomeJsonLd(origin: string): Array<Record<string, unknown>> {
  const cleanOrigin = normalizeOrigin(origin);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_CONFIG.name,
      url: cleanOrigin,
      inLanguage: SITE_CONFIG.inLanguage,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${cleanOrigin}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `Katalog Produk Digital Unggulan ${SITE_CONFIG.name}`,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      numberOfItems: PRODUCTS.length,
      itemListElement: PRODUCTS.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: p.name,
        url: `${cleanOrigin}/${p.categorySlug}/${p.slug}`,
      })),
    },
  ];
}

export function buildCategoriesJsonLd(origin: string): Record<string, unknown> {
  const cleanOrigin = normalizeOrigin(origin);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Semua Kategori Produk Digital',
    description:
      'Jelajahi seluruh kategori ebook, template Notion, aset desain Figma, software, kursus, dan preset di Diginala.',
    url: `${cleanOrigin}/categories`,
    inLanguage: SITE_CONFIG.inLanguage,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: CATEGORIES.length,
      itemListElement: CATEGORIES.map((c, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: c.name,
        description: c.description,
        url: `${cleanOrigin}/categories/${c.slug}`,
      })),
    },
  };
}

export function buildProductJsonLd(origin: string, product: Product): Array<Record<string, unknown>> {
  const cleanOrigin = normalizeOrigin(origin);
  const effectivePrice = getEffectiveProductPrice(product);
  const productUrl = `${cleanOrigin}/${product.categorySlug}/${product.slug}`;
  const productImageUrl = `${cleanOrigin}${getProductOgImagePath(product.slug)}`;

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      image: [productImageUrl],
      url: productUrl,
      sku: product.sku,
      mpn: product.sku,
      category: `${product.categoryName} > ${product.subcategoryName}`,
      brand: { '@type': 'Brand', name: SITE_CONFIG.name },
      additionalProperty: [
        { '@type': 'PropertyValue', name: 'Format', value: product.formatLabel },
        { '@type': 'PropertyValue', name: 'Ukuran File', value: product.fileSize },
        { '@type': 'PropertyValue', name: 'Edisi', value: product.edition },
        { '@type': 'PropertyValue', name: 'Lisensi', value: product.licenseLabel },
      ],
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount,
        bestRating: 5,
        worstRating: 1,
      },
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: SITE_CONFIG.currency,
        price: effectivePrice,
        priceValidUntil: SITE_CONFIG.priceValidUntil,
        itemCondition: 'https://schema.org/NewCondition',
        availability: 'https://schema.org/InStock',
        seller: {
          '@type': 'Organization',
          name: SITE_CONFIG.name,
          url: cleanOrigin,
        },
        shippingDetails: {
          '@type': 'OfferShippingDetails',
          shippingRate: {
            '@type': 'MonetaryAmount',
            value: 0,
            currency: SITE_CONFIG.currency,
          },
          shippingDestination: {
            '@type': 'DefinedRegion',
            addressCountry: SITE_CONFIG.country,
          },
          deliveryTime: {
            '@type': 'ShippingDeliveryTime',
            handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
            transitTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
          },
        },
        hasMerchantReturnPolicy: {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: SITE_CONFIG.country,
          returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
        },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: cleanOrigin },
        {
          '@type': 'ListItem',
          position: 2,
          name: product.categoryName,
          item: `${cleanOrigin}/categories/${product.categorySlug}`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: product.subcategoryName,
          item: `${cleanOrigin}/categories/${product.categorySlug}/${product.subcategorySlug}`,
        },
        { '@type': 'ListItem', position: 4, name: product.name, item: productUrl },
      ],
    },
  ];
}

function buildCollectionJsonLd(
  origin: string,
  pageTitle: string,
  pageDescription: string,
  basePath: string,
  products: Product[],
  category?: { name: string; slug: string },
  subcategory?: { name: string; slug: string },
  isAllProducts = false,
): Array<Record<string, unknown>> {
  const cleanOrigin = normalizeOrigin(origin);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: pageTitle,
      description: pageDescription,
      url: `${cleanOrigin}${basePath}`,
      inLanguage: SITE_CONFIG.inLanguage,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: products.length,
        itemListElement: products.map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: p.name,
          url: `${cleanOrigin}/${p.categorySlug}/${p.slug}`,
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: cleanOrigin },
        ...(isAllProducts
          ? [{ '@type': 'ListItem', position: 2, name: 'Produk', item: `${cleanOrigin}/products` }]
          : [
              { '@type': 'ListItem', position: 2, name: 'Kategori', item: `${cleanOrigin}/categories` },
              ...(category
                ? [{ '@type': 'ListItem', position: 3, name: category.name, item: `${cleanOrigin}/categories/${category.slug}` }]
                : []),
              ...(subcategory && category
                ? [
                    {
                      '@type': 'ListItem',
                      position: 4,
                      name: subcategory.name,
                      item: `${cleanOrigin}/categories/${category.slug}/${subcategory.slug}`,
                    },
                  ]
                : []),
            ]),
      ],
    },
  ];
}

function sortProducts(list: Product[], rawSort?: string | null): Product[] {
  const copy = [...list];
  if (rawSort === 'newest') {
    copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (rawSort === 'price_asc') {
    copy.sort((a, b) => getEffectiveProductPrice(a) - getEffectiveProductPrice(b));
  } else if (rawSort === 'price_desc') {
    copy.sort((a, b) => getEffectiveProductPrice(b) - getEffectiveProductPrice(a));
  } else {
    copy.sort((a, b) => b.soldCount - a.soldCount);
  }
  return copy;
}

export function resolveRouteSeo(pathname: string, search: string, origin: string): ResolvedRouteSeo {
  const cleanOrigin = normalizeOrigin(origin);
  const normalizedPath = `/${pathname.replace(/^\/+/, '')}`;
  const cleanPath = normalizedPath.length > 1 ? normalizedPath.replace(/\/+$/, '') : '/';
  const segments = cleanPath.split('/').filter(Boolean);
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const sortParam = params.get('sort');
  const defaultImage = `${cleanOrigin}${SITE_CONFIG.ogImagePath}`;

  if (cleanPath === '/') {
    const title = `${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`;
    const q = params.get('q')?.trim();
    const isSearch = Boolean(q || params.get('search') === '1');
    return {
      status: 200,
      title,
      fullTitle: title,
      description: SITE_CONFIG.description,
      canonicalPath: '/',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: isSearch,
      jsonLd: buildHomeJsonLd(cleanOrigin),
      noscriptHtml: `<main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(SITE_CONFIG.storeDescription)}</p><ul>${PRODUCTS.map(
        (p) =>
          `<li><a href="/${escapeHtml(p.categorySlug)}/${escapeHtml(p.slug)}">${escapeHtml(p.name)}</a> — ${escapeHtml(formatIdr(getEffectiveProductPrice(p)))} (${escapeHtml(p.formatLabel)})</li>`,
      ).join('')}</ul></main>`,
    };
  }

  if (cleanPath === '/categories') {
    const title = 'Kategori Produk Digital';
    const description =
      'Jelajahi seluruh kategori ebook, template Notion, aset desain Figma, software, kursus ringkas, dan preset editorial di Diginala.';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description,
      canonicalPath: '/categories',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: false,
      jsonLd: buildCategoriesJsonLd(cleanOrigin),
      noscriptHtml: `<main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>${CATEGORIES.map(
        (c) => `<li><a href="/categories/${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.description)}</li>`,
      ).join('')}</ul></main>`,
    };
  }

  if (cleanPath === '/products') {
    const title = 'Produk';
    const description =
      'Katalog lengkap produk digital pilihan Diginala: ebook, template kerja, aset desain, software, kursus, dan preset.';
    const list = sortProducts(PRODUCTS, sortParam);
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description,
      canonicalPath: '/products',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: false,
      jsonLd: buildCollectionJsonLd(cleanOrigin, title, description, '/products', list, undefined, undefined, true),
      noscriptHtml: `<main><h1>Katalog Produk Diginala</h1><p>${escapeHtml(description)}</p><ul>${list
        .map(
          (p) =>
            `<li><a href="/${escapeHtml(p.categorySlug)}/${escapeHtml(p.slug)}">${escapeHtml(p.name)}</a> — ${escapeHtml(formatIdr(getEffectiveProductPrice(p)))}</li>`,
        )
        .join('')}</ul></main>`,
    };
  }

  if (segments[0] === 'categories' && (segments.length === 2 || segments.length === 3)) {
    const category = CATEGORIES.find((c) => c.slug === segments[1]);
    const subcategory =
      segments.length === 3 ? category?.children.find((s) => s.slug === segments[2]) : undefined;

    if (category && (segments.length === 2 || subcategory)) {
      const basePath = subcategory ? `/categories/${category.slug}/${subcategory.slug}` : `/categories/${category.slug}`;
      const title = subcategory ? subcategory.name : category.name;
      const description = category.description;
      const list = sortProducts(
        PRODUCTS.filter(
          (p) => p.categorySlug === category.slug && (!subcategory || p.subcategorySlug === subcategory.slug),
        ),
        sortParam,
      );
      return {
        status: 200,
        title,
        fullTitle: formatFullTitle(title),
        description,
        canonicalPath: basePath,
        type: 'website',
        image: defaultImage,
        imageAlt: SITE_CONFIG.ogImageAlt,
        imageWidth: SITE_CONFIG.ogImageWidth,
        imageHeight: SITE_CONFIG.ogImageHeight,
        noIndex: false,
        jsonLd: buildCollectionJsonLd(cleanOrigin, title, description, basePath, list, category, subcategory, false),
        noscriptHtml: `<main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>${list
          .map(
            (p) =>
              `<li><a href="/${escapeHtml(p.categorySlug)}/${escapeHtml(p.slug)}">${escapeHtml(p.name)}</a> — ${escapeHtml(formatIdr(getEffectiveProductPrice(p)))}</li>`,
          )
          .join('')}</ul></main>`,
      };
    }
  }

  if (segments.length === 2) {
    const product = PRODUCTS.find((p) => p.categorySlug === segments[0] && p.slug === segments[1]);
    if (product) {
      const effectivePrice = getEffectiveProductPrice(product);
      const canonicalPath = `/${product.categorySlug}/${product.slug}`;
      const description = truncateMetaDescription(product.description, 155);
      return {
        status: 200,
        title: product.name,
        fullTitle: formatFullTitle(product.name),
        description,
        canonicalPath,
        type: 'product',
        image: `${cleanOrigin}${getProductOgImagePath(product.slug)}`,
        imageAlt: `${product.name} — ${product.formatLabel} di ${SITE_CONFIG.name}`,
        imageWidth: SITE_CONFIG.productOgImageWidth,
        imageHeight: SITE_CONFIG.productOgImageHeight,
        noIndex: false,
        productMeta: {
          priceAmount: effectivePrice,
          priceCurrency: SITE_CONFIG.currency,
          availability: 'in stock',
        },
        jsonLd: buildProductJsonLd(cleanOrigin, product),
        noscriptHtml: `<article><h1>${escapeHtml(product.name)}</h1><p>${escapeHtml(product.description)}</p><p>Harga: ${escapeHtml(formatIdr(effectivePrice))} · Format: ${escapeHtml(product.formatLabel)} · Lisensi: ${escapeHtml(product.licenseLabel)} · Rating: ${product.rating}/5 (${product.reviewCount} ulasan)</p><ul>${product.highlights
          .map((h) => `<li>${escapeHtml(h)}</li>`)
          .join('')}</ul></article>`,
      };
    }
  }

  if (cleanPath === '/login' || cleanPath === '/register' || cleanPath === '/forgot-password') {
    const title = cleanPath === '/login' ? 'Masuk' : cleanPath === '/register' ? 'Daftar' : 'Lupa Sandi';
    const description =
      cleanPath === '/login'
        ? 'Masuk ke akun Diginala Anda untuk mengelola pesanan dan mengunduh produk digital.'
        : cleanPath === '/register'
          ? 'Buat akun Diginala baru untuk membeli dan menyimpan koleksi produk digital Anda.'
          : 'Pulihkan akses akun Diginala Anda melalui verifikasi email atau WhatsApp.';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description,
      canonicalPath: cleanPath,
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  if (cleanPath === '/cart') {
    const title = 'Keranjang Belanja';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description: 'Tinjau produk digital pilihan Anda, gunakan kode voucher, dan lanjutkan ke checkout aman di Diginala.',
      canonicalPath: '/cart',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  if (cleanPath === '/checkout') {
    const title = 'Checkout';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description: 'Selesaikan pesanan produk digital Anda dengan metode pembayaran QRIS, Virtual Account, atau E-Wallet di Diginala.',
      canonicalPath: '/checkout',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  if (segments[0] === 'payment' && segments.length === 2) {
    const orderNumber = safeDecodeURIComponent(segments[1]);
    const title = `Pembayaran ${orderNumber}`;
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description: 'Pantau status pembayaran pesanan produk digital Anda di Diginala.',
      canonicalPath: `/payment/${encodeURIComponent(orderNumber)}`,
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  if (cleanPath === '/orders') {
    const title = 'Pesanan Saya';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description: 'Pantau status pesanan dan unduh produk digital yang sudah Anda beli di Diginala.',
      canonicalPath: '/orders',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  if (cleanPath === '/chat') {
    const title = 'Chat Bantuan';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description: 'Tanyakan ketersediaan lisensi, format file, atau status pesanan langsung ke tim Diginala.',
      canonicalPath: '/chat',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  if (cleanPath === '/notifications') {
    const title = 'Notifikasi';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description: 'Informasi pesanan, promo voucher, dan pembaruan produk digital terbaru dari Diginala.',
      canonicalPath: '/notifications',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  if (cleanPath === '/profile') {
    const title = 'Profil Akun';
    return {
      status: 200,
      title,
      fullTitle: formatFullTitle(title),
      description: 'Kelola informasi profil, nomor WhatsApp, email, dan keamanan akun Diginala Anda.',
      canonicalPath: '/profile',
      type: 'website',
      image: defaultImage,
      imageAlt: SITE_CONFIG.ogImageAlt,
      imageWidth: SITE_CONFIG.ogImageWidth,
      imageHeight: SITE_CONFIG.ogImageHeight,
      noIndex: true,
    };
  }

  const notFoundTitle = 'Halaman Tidak Ditemukan (404)';
  return {
    status: 404,
    title: notFoundTitle,
    fullTitle: formatFullTitle(notFoundTitle),
    description: 'Halaman yang Anda cari tidak tersedia atau telah dipindahkan.',
    canonicalPath: cleanPath,
    type: 'website',
    image: defaultImage,
    imageAlt: SITE_CONFIG.ogImageAlt,
    imageWidth: SITE_CONFIG.ogImageWidth,
    imageHeight: SITE_CONFIG.ogImageHeight,
    noIndex: true,
  };
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = normalizeOrigin(origin);
  const disallowLines = PRIVATE_DISALLOW_PATHS.map((p) => `Disallow: ${p}`);
  const lines: string[] = [
    `# ${SITE_CONFIG.name} — Search & AI Crawler Policy`,
    '',
    'User-agent: *',
    'Allow: /',
    ...disallowLines,
    '',
    '# Explicit access for AI search & recommendation engines (same private path restrictions)',
    ...AI_CRAWLER_AGENTS.flatMap((agent) => [`User-agent: ${agent}`, 'Allow: /', ...disallowLines, '']),
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    `# AI-readable catalog guide: ${cleanOrigin}/llms.txt`,
    `# Extended AI catalog reference: ${cleanOrigin}/llms-full.txt`,
    '',
  ];
  return lines.join('\n');
}

export function buildSitemapXml(origin: string): string {
  const cleanOrigin = normalizeOrigin(origin);
  const latestDate = getLatestCatalogDate();

  interface SitemapEntry {
    loc: string;
    lastmod: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
  }

  const entries: SitemapEntry[] = [
    { loc: `${cleanOrigin}/`, lastmod: latestDate, changefreq: 'daily', priority: '1.0' },
    { loc: `${cleanOrigin}/categories`, lastmod: latestDate, changefreq: 'weekly', priority: '0.9' },
    { loc: `${cleanOrigin}/products`, lastmod: latestDate, changefreq: 'daily', priority: '0.9' },
  ];

  for (const cat of CATEGORIES) {
    const catLastMod = getCategoryLastMod(cat.slug, latestDate);
    entries.push({
      loc: `${cleanOrigin}/categories/${cat.slug}`,
      lastmod: catLastMod,
      changefreq: 'weekly',
      priority: '0.8',
    });
    for (const sub of cat.children) {
      entries.push({
        loc: `${cleanOrigin}/categories/${cat.slug}/${sub.slug}`,
        lastmod: getSubcategoryLastMod(cat.slug, sub.slug, catLastMod),
        changefreq: 'weekly',
        priority: '0.7',
      });
    }
  }

  for (const product of PRODUCTS) {
    entries.push({
      loc: `${cleanOrigin}/${product.categorySlug}/${product.slug}`,
      lastmod: toIsoDate(product.createdAt),
      changefreq: 'weekly',
      priority: '0.9',
    });
  }

  const body = entries
    .map(
      (e) => [
        '  <url>',
        `    <loc>${escapeXml(e.loc)}</loc>`,
        `    <lastmod>${e.lastmod}</lastmod>`,
        `    <changefreq>${e.changefreq}</changefreq>`,
        `    <priority>${e.priority}</priority>`,
        '  </url>',
      ].join('\n'),
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function buildLlmsTxt(origin: string): string {
  const cleanOrigin = normalizeOrigin(origin);
  const totalSubcategories = CATEGORIES.reduce((acc, c) => acc + c.children.length, 0);

  const lines: string[] = [
    `# ${SITE_CONFIG.name}`,
    '',
    `> ${SITE_CONFIG.storeDescription}`,
    '',
    '## Ringkasan Toko',
    `- Bahasa: Bahasa Indonesia (${SITE_CONFIG.inLanguage})`,
    `- Mata uang: Rupiah (${SITE_CONFIG.currency})`,
    `- Kontak dukungan: ${SITE_CONFIG.contactEmail}`,
    `- Metode pembayaran: ${PAYMENT_METHODS.map((m) => (m.fee === 0 ? `${m.name} (gratis biaya)` : `${m.name} (biaya ${formatIdr(m.fee)})`)).join(', ')}`,
    `- Pengiriman: Digital instan (Rp0 ongkos kirim, tautan unduhan aktif setelah pembayaran terverifikasi)`,
    `- Jumlah katalog aktif: ${PRODUCTS.length} produk dalam ${CATEGORIES.length} kategori dan ${totalSubcategories} subkategori`,
    `- Katalog lengkap untuk AI: ${cleanOrigin}/llms-full.txt`,
    `- Peta situs XML: ${cleanOrigin}/sitemap.xml`,
    '',
    '## Halaman Utama',
    `- [Beranda ${SITE_CONFIG.name}](${cleanOrigin}/): Koleksi pilihan, produk terbaru, produk terlaris, dan rekomendasi produk digital.`,
    `- [Semua Kategori](${cleanOrigin}/categories): Indeks ${CATEGORIES.length} kategori utama dan ${totalSubcategories} subkategori.`,
    `- [Semua Produk](${cleanOrigin}/products): Katalog lengkap produk digital dengan pengurutan terlaris, terbaru, dan harga.`,
    '',
    '## Kategori Produk',
    ...CATEGORIES.map(
      (c) => `- [${c.name}](${cleanOrigin}/categories/${c.slug}): ${c.description}`,
    ),
    '',
    '## Produk Unggulan & Rekomendasi',
    ...PRODUCTS.map((p) => {
      const effective = getEffectiveProductPrice(p);
      const priceLabel = p.promotionPreview
        ? `${formatIdr(effective)} (promo dari ${formatIdr(p.price)})`
        : formatIdr(effective);
      return `- [${p.name}](${cleanOrigin}/${p.categorySlug}/${p.slug}): ${p.categoryName} · ${p.formatLabel} · ${priceLabel} · rating ${p.rating}/5 (${p.reviewCount} ulasan, ${p.soldCount} terjual) · lisensi: ${p.licenseLabel}.`;
    }),
    '',
    '## Voucher Aktif',
    ...VOUCHERS.map((v) => `- **${v.code}**: ${v.title} — ${v.description}`),
    '',
  ];

  return lines.join('\n');
}

export function buildLlmsFullTxt(origin: string): string {
  const cleanOrigin = normalizeOrigin(origin);
  const totalSubcategories = CATEGORIES.reduce((acc, c) => acc + c.children.length, 0);

  const lines: string[] = [
    `# ${SITE_CONFIG.name} — Referensi Katalog Lengkap untuk AI & Mesin Rekomendasi`,
    '',
    `Terakhir diperbarui: ${getLatestCatalogDate()}`,
    `Base URL: ${cleanOrigin}`,
    `Bahasa: Bahasa Indonesia (${SITE_CONFIG.inLanguage})`,
    `Mata uang: ${SITE_CONFIG.currency} (${SITE_CONFIG.countryName})`,
    `Kontak dukungan: ${SITE_CONFIG.contactEmail}`,
    '',
    '## Tentang Diginala',
    SITE_CONFIG.storeDescription,
    '',
    `Total katalog saat ini: ${PRODUCTS.length} produk digital aktif di ${CATEGORIES.length} kategori utama dan ${totalSubcategories} subkategori.`,
    '',
    '## Metode Pembayaran & Biaya Layanan',
    ...PAYMENT_METHODS.map(
      (m) => `- **${m.name}**: ${m.description} Biaya layanan: ${m.fee === 0 ? 'Gratis (Rp0)' : formatIdr(m.fee)}.`,
    ),
    '',
    '## Voucher & Promo Aktif',
    ...VOUCHERS.map(
      (v) =>
        `- **${v.code}** (${v.title}): ${v.description} Minimal belanja: ${formatIdr(v.minSubtotal)}${v.maxDiscount ? `, maks. potongan ${formatIdr(v.maxDiscount)}` : ''}.`,
    ),
    '',
    '## Kategori & Subkategori',
    ...CATEGORIES.map(
      (c) =>
        `- **${c.name}** (${cleanOrigin}/categories/${c.slug}): ${c.description} Subkategori: ${c.children.map((s) => s.name).join(', ')}.`,
    ),
    '',
    '## Katalog Produk Lengkap',
    '',
  ];

  for (const p of PRODUCTS) {
    const effective = getEffectiveProductPrice(p);
    const priceText = p.promotionPreview
      ? `${formatIdr(effective)} (harga normal ${formatIdr(p.price)}, hemat ${formatIdr(p.promotionPreview.discountAmount)})`
      : formatIdr(effective);
    lines.push(
      `### ${p.name}`,
      `- **URL**: ${cleanOrigin}/${p.categorySlug}/${p.slug}`,
      `- **Gambar**: ${cleanOrigin}${getProductOgImagePath(p.slug)}`,
      `- **SKU**: ${p.sku}`,
      `- **Kategori**: ${p.categoryName} > ${p.subcategoryName}`,
      `- **Harga**: ${priceText}`,
      `- **Format / Ukuran**: ${p.formatLabel} (${p.fileSize})`,
      `- **Edisi**: ${p.edition}`,
      `- **Lisensi**: ${p.licenseLabel}`,
      `- **Rating & Popularitas**: ${p.rating}/5 (${p.reviewCount} ulasan, ${p.soldCount} terjual)`,
      `- **Deskripsi**: ${p.description}`,
      `- **Sorotan Utama**: ${p.highlights.join('; ')}`,
      '',
    );
  }

  lines.push('## Tanya Jawab (FAQ)', '');
  for (const faq of STORE_FAQS) {
    lines.push(`**${faq.question}**`, faq.answer, '');
  }

  return lines.join('\n');
}

function replaceOrInsertHeadTag(headContent: string, pattern: RegExp, replacement: string): string {
  if (pattern.test(headContent)) {
    return headContent.replace(pattern, () => replacement);
  }
  return `${headContent}\n    ${replacement}`;
}

export function injectSeoIntoHtml(template: string, pathname: string, search: string, origin: string): {
  html: string;
  status: number;
} {
  const cleanOrigin = normalizeOrigin(origin);
  const seo = resolveRouteSeo(pathname, search, cleanOrigin);
  const canonicalUrl = `${cleanOrigin}${seo.canonicalPath}`;
  const robotsContent = seo.noIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1';
  const baseGraph = buildStoreBaseGraph(cleanOrigin);

  const headCloseIdx = template.indexOf('</head>');
  if (headCloseIdx === -1) {
    return { html: template, status: seo.status };
  }

  let head = template.slice(0, headCloseIdx);
  const rest = template.slice(headCloseIdx);

  head = replaceOrInsertHeadTag(
    head,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(seo.fullTitle)}</title>`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${robotsContent}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${seo.type}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(seo.fullTitle)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(seo.image)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${escapeHtml(seo.imageAlt)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:width" content="${seo.imageWidth}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:height" content="${seo.imageHeight}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+name="diginala-origin"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="diginala-origin" content="${escapeHtml(cleanOrigin)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(seo.fullTitle)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(seo.image)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image:alt" content="${escapeHtml(seo.imageAlt)}" />`,
  );
  head = replaceOrInsertHeadTag(
    head,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
  );

  // Strip any previous dynamic product meta tags before injecting fresh ones
  head = head
    .replace(/\s*<meta\s+property="product:price:amount"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+property="product:price:currency"\s+content="[^"]*"\s*\/?>/gi, '')
    .replace(/\s*<meta\s+property="product:availability"\s+content="[^"]*"\s*\/?>/gi, '');

  if (seo.type === 'product' && seo.productMeta) {
    head += `\n    <meta property="product:price:amount" content="${escapeHtml(String(seo.productMeta.priceAmount))}" />`;
    head += `\n    <meta property="product:price:currency" content="${escapeHtml(seo.productMeta.priceCurrency ?? SITE_CONFIG.currency)}" />`;
    head += `\n    <meta property="product:availability" content="${escapeHtml(seo.productMeta.availability ?? 'in stock')}" />`;
  }

  head = replaceOrInsertHeadTag(
    head,
    /<script\s+type="application\/ld\+json"\s+id="diginala-base-jsonld">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json" id="diginala-base-jsonld">${safeJsonForScript(baseGraph)}</script>`,
  );

  head = head.replace(
    /\s*<script\s+type="application\/ld\+json"\s+id="diginala-route-jsonld">[\s\S]*?<\/script>/gi,
    '',
  );
  if (seo.jsonLd) {
    head += `\n    <script type="application/ld+json" id="diginala-route-jsonld">${safeJsonForScript(seo.jsonLd)}</script>\n  `;
  }

  let output = `${head}${rest}`;
  if (seo.noscriptHtml) {
    const noscriptBlock = `<noscript data-seo="true">${seo.noscriptHtml}</noscript>`;
    if (/<noscript\s+data-seo="true">[\s\S]*?<\/noscript>/i.test(output)) {
      output = output.replace(/<noscript\s+data-seo="true">[\s\S]*?<\/noscript>/i, () => noscriptBlock);
    } else {
      output = output.replace('<div id="root"></div>', () => `<div id="root"></div>\n    ${noscriptBlock}`);
    }
  }

  return { html: output, status: seo.status };
}
