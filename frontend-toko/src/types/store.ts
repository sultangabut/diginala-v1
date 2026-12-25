export type BottomBarPage = 'home' | 'categories' | 'orders' | 'cart' | 'profile';

export type DiscountType = 'PERCENT' | 'FIXED';

export interface PromotionPreview {
  discountedPrice: number;
  discountAmount: number;
  discountType: DiscountType;
  discountValue: number;
  label?: string;
}

export type CoverTheme =
  | 'sage'
  | 'forest'
  | 'linen'
  | 'slate'
  | 'terracotta'
  | 'charcoal'
  | 'moss'
  | 'sand';

export type CoverLayout = 'editorial' | 'grid' | 'minimal' | 'architect' | 'poster' | 'stack';

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: number;
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  subcategorySlug: string;
  subcategoryName: string;
  coverUrl?: string;
  description: string;
  highlights: string[];
  formatLabel: string;
  fileSize: string;
  edition: string;
  licenseLabel: string;
  rating: number;
  reviewCount: number;
  soldCount: number;
  createdAt: string;
  isNew?: boolean;
  isBestSeller?: boolean;
  promotionPreview: PromotionPreview | null;
  coverTheme: CoverTheme;
  coverLayout: CoverLayout;
  coverKicker: string;
  coverTitle: string;
  coverSubtitle: string;
  coverCode: string;
}

export interface Subcategory {
  id: number;
  name: string;
  slug: string;
  iconName: string;
  parentSlug: string;
  iconUrl?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  iconName: string;
  children: Subcategory[];
  iconUrl?: string;
}

export interface HeroSlide {
  id: number;
  imageUrl: string;
  ctaHref: string;
  altText: string;
}

export interface Voucher {
  code: string;
  title: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minSubtotal: number;
  maxDiscount?: number;
}

export interface CartItem {
  productId: number;
  quantity: number;
  selected: boolean;
}

export type OrderStatus = 'pending' | 'paid' | 'expired' | 'cancelled';

export type PaymentMethodId = 'qris' | 'bca_va' | 'mandiri_va' | 'ewallet';

export interface PaymentMethod {
  id: PaymentMethodId;
  name: string;
  description: string;
  fee: number;
}

export interface OrderItem {
  productId: number;
  productName: string;
  categorySlug: string;
  productSlug: string;
  formatLabel: string;
  fileSize: string;
  quantity: number;
  unitPrice: number;
  originalUnitPrice: number;
  lineTotal: number;
  coverTheme: CoverTheme;
  coverLayout: CoverLayout;
  coverKicker: string;
  coverTitle: string;
  coverSubtitle: string;
  coverCode: string;
  coverUrl?: string;
  hasDownload?: boolean;
  fileName?: string | null;
}

export interface Order {
  orderNumber: string;
  createdAt: string;
  expiresAt: string;
  status: OrderStatus;
  paymentMethod: PaymentMethodId;
  paymentMethodName: string;
  subtotal: number;
  promoDiscount: number;
  voucherCode: string | null;
  voucherDiscount: number;
  fee: number;
  total: number;
  qrisString: string;
  items: OrderItem[];
  qrisImageUrl?: string | null;
  paymentStatus?: string;
  invoiceId?: string | null;
  paymentUniqueCode?: number | null;
  paymentTotalAmount?: number | null;
  paidAt?: string | null;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'store';
  text: string;
  timestamp: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  productId: number | null;
  isPinned?: boolean;
  updatedAt: string;
  unreadCount: number;
  messages: ChatMessage[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'pesanan' | 'promo' | 'sistem';
  createdAt: string;
  read: boolean;
  href: string;
}

export interface UserProfile {
  name: string;
  email: string;
  emailVerified: boolean;
  whatsapp: string;
  username: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}
