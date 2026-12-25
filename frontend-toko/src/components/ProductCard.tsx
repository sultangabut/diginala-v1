import { useState } from 'react';
import { Check, ShoppingCart } from 'lucide-react';
import type { Product } from '../types/store';
import { useStore } from '../context/StoreContext';
import { formatRupiah, getDiscountBadgeText, getEffectivePrice } from '../utils/format';
import { ProductCover } from './ProductCover';

interface ProductCardProps {
  product: Product;
  onNavigate: (href: string) => void;
}

export function ProductCard({ product, onNavigate }: ProductCardProps) {
  const { addToCart, ownedProductIds } = useStore();
  const [justAdded, setJustAdded] = useState(false);

  const href = `/${product.categorySlug}/${product.slug}`;
  const effectivePrice = getEffectivePrice(product);
  const discountLabel = getDiscountBadgeText(product);
  const isOwned = ownedProductIds.has(product.id);

  const handleAdd = () => {
    addToCart(product.id);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <article className="group flex flex-col bg-white rounded-lg border border-[#e5e5e5] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-16px_rgba(0,0,0,0.22)] hover:border-[#a3a3a3]">
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault();
          onNavigate(href);
        }}
        className="block aspect-[4/3] w-full overflow-hidden"
        aria-label={`Lihat detail ${product.name}`}
      >
        <ProductCover
          theme={product.coverTheme}
          layout={product.coverLayout}
          kicker={product.coverKicker}
          title={product.coverTitle}
          subtitle={product.coverSubtitle}
          code={product.coverCode}
          imageUrl={product.coverUrl}
          className="w-full h-full"
        />
      </a>

      <div className="flex flex-col flex-1 p-2.5 sm:p-3 lg:p-3.5 gap-1 sm:gap-1.5">
        <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#6b6b6b] min-w-0">
          <div className="flex items-center gap-1.5 truncate min-w-0">
            <span className="truncate">{product.subcategoryName}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline shrink-0">{product.formatLabel}</span>
          </div>
          {isOwned && (
            <span className="text-[11px] font-semibold text-[#2a5d42] shrink-0">
              Dimiliki
            </span>
          )}
        </div>

        <h3 className="text-[13px] sm:text-sm font-semibold text-[#111111] leading-snug line-clamp-2 min-h-[2.5em]">
          <a
            href={href}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(href);
            }}
            className="hover:text-[#171717] transition-colors"
          >
            {product.name}
          </a>
        </h3>

        <div className="mt-auto pt-1 flex flex-col gap-2">
          <div className="flex flex-col justify-end">
            {product.promotionPreview && (
              <div className="flex items-center gap-1.5 text-[11px] text-[#6b6b6b] tabular-nums">
                <del>{formatRupiah(product.price)}</del>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#8f4f22]">{discountLabel}</span>
              </div>
            )}
            <p className="text-sm sm:text-[15px] font-bold text-[#111111] tabular-nums tracking-[-0.01em]">
              {formatRupiah(effectivePrice)}
            </p>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`w-full inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-3 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-[0.98] ${
              justAdded
                ? 'bg-[#2a5d42] text-white'
                : 'bg-[#f2f2f2] text-[#111111] hover:bg-[#171717] hover:text-white border border-[#e5e5e5] hover:border-[#171717]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ditambahkan</span>
              </>
            ) : (
              <>
                <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Tambah</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
