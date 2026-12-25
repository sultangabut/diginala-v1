import { useEffect } from 'react';
import { buildStoreBaseGraph, getClientCanonicalOrigin } from '../lib/seo.ts';

interface ProductMeta {
  priceAmount: number;
  priceCurrency?: string;
  availability?: 'in stock' | 'out of stock';
}

interface SeoConfig {
  title: string;
  description: string;
  path?: string;
  type?: 'website' | 'product';
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  noIndex?: boolean;
  productMeta?: ProductMeta;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string) {
  document.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(scriptId: string, data?: Record<string, unknown> | Array<Record<string, unknown>>) {
  const existing = document.getElementById(scriptId);
  if (data) {
    const script = existing ?? document.createElement('script');
    script.id = scriptId;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(data);
    if (!existing) {
      document.head.appendChild(script);
    }
  } else if (existing) {
    existing.remove();
  }
}

export function useSeo({
  title,
  description,
  path,
  type = 'website',
  image,
  imageAlt,
  imageWidth,
  imageHeight,
  noIndex = false,
  productMeta,
  jsonLd,
}: SeoConfig) {
  useEffect(() => {
    const origin = getClientCanonicalOrigin();
    const fullTitle = title.includes('Diginala') ? title : `${title} — Diginala`;
    document.title = fullTitle;

    const readMeta = (name: string) =>
      document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') || '';
    const defaultImage = readMeta('diginala-og-image') || `${origin}/og-cover.jpg`;
    const defaultAlt = readMeta('diginala-og-alt') || 'Diginala, toko produk digital';
    const defaultWidth = Number(readMeta('diginala-og-width')) || 1200;
    const defaultHeight = Number(readMeta('diginala-og-height')) || 630;

    const canonicalUrl = `${origin}${path ?? window.location.pathname}`;
    const resolvedImage = image ?? defaultImage;
    const resolvedAlt = imageAlt ?? defaultAlt;
    const resolvedWidth = imageWidth ?? defaultWidth;
    const resolvedHeight = imageHeight ?? defaultHeight;

    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1');
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', resolvedImage);
    upsertMeta('property', 'og:image:alt', resolvedAlt);
    upsertMeta('property', 'og:image:width', String(resolvedWidth));
    upsertMeta('property', 'og:image:height', String(resolvedHeight));
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', resolvedImage);
    upsertMeta('name', 'twitter:image:alt', resolvedAlt);
    upsertCanonical(canonicalUrl);

    if (type === 'product' && productMeta) {
      upsertMeta('property', 'product:price:amount', String(productMeta.priceAmount));
      upsertMeta('property', 'product:price:currency', productMeta.priceCurrency ?? 'IDR');
      upsertMeta('property', 'product:availability', productMeta.availability ?? 'in stock');
    } else {
      removeMeta('property', 'product:price:amount');
      removeMeta('property', 'product:price:currency');
      removeMeta('property', 'product:availability');
    }

    upsertJsonLd('diginala-base-jsonld', buildStoreBaseGraph(origin));
    upsertJsonLd('diginala-route-jsonld', jsonLd);
  }, [title, description, path, type, image, imageAlt, imageWidth, imageHeight, noIndex, productMeta, jsonLd]);
}
