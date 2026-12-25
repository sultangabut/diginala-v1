import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CartItem,
  Category,
  ChatConversation,
  HeroSlide,
  NotificationItem,
  Order,
  Product,
  ToastMessage,
  UserProfile,
  Voucher,
} from '../types/store';
import { computeVoucherDiscount, getEffectivePrice } from '../utils/format';
import { getStoreAssetUrl, storeApi } from '../lib/storeApi';
import { mapCategories, mapOrder, mapProducts } from '../lib/storeData';

interface StoreState {
  isAuthenticated: boolean;
  user: UserProfile;
  cart: CartItem[];
  appliedVoucherCode: string | null;
  orders: Order[];
  conversations: ChatConversation[];
  notifications: NotificationItem[];
  searchHistory: string[];
}

const STORAGE_KEY = 'diginala_storefront_v3';
export const SUPPORT_CONVERSATION_ID = 'conv-support';

export function isSupportConversation(conv: Pick<ChatConversation, 'id' | 'productId'>): boolean {
  return conv.id === SUPPORT_CONVERSATION_ID || conv.productId === null;
}

function normalizeConversations(list: ChatConversation[]): ChatConversation[] {
  return [...list].sort((a, b) => {
    const aPinned = isSupportConversation(a) || Boolean(a.isPinned);
    const bPinned = isSupportConversation(b) || Boolean(b.isPinned);
    if (aPinned !== bPinned) return aPinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

const DEFAULT_STATE: StoreState = {
  isAuthenticated: false,
  user: {
    name: '',
    email: '',
    emailVerified: false,
    whatsapp: '',
    username: '',
  },
  cart: [],
  appliedVoucherCode: null,
  orders: [],
  conversations: [],
  notifications: [],
  searchHistory: [],
};

function sanitizeUser(raw: unknown): UserProfile {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE.user;
  const candidate = raw as Partial<UserProfile>;
  return {
    name: typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name : DEFAULT_STATE.user.name,
    email: typeof candidate.email === 'string' && candidate.email.includes('@') ? candidate.email : DEFAULT_STATE.user.email,
    emailVerified: typeof candidate.emailVerified === 'boolean' ? candidate.emailVerified : false,
    whatsapp: typeof candidate.whatsapp === 'string' && candidate.whatsapp.trim() ? candidate.whatsapp : DEFAULT_STATE.user.whatsapp,
    username: typeof candidate.username === 'string' && candidate.username.trim() ? candidate.username : DEFAULT_STATE.user.username,
  };
}

function loadInitialState(): StoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.removeItem('diginala_storefront_v1');
      window.localStorage.removeItem('diginala_storefront_v2');
      return DEFAULT_STATE;
    }

    const parsed = JSON.parse(raw) as Partial<StoreState>;
    const rawCart = Array.isArray(parsed.cart)
      ? parsed.cart.filter(
          (item): item is CartItem =>
            item !== null &&
            typeof item === 'object' &&
            typeof item.productId === 'number' &&
            typeof item.quantity === 'number' &&
            item.quantity > 0,
        )
      : DEFAULT_STATE.cart;

    return {
      isAuthenticated: false,
      user: DEFAULT_STATE.user,
      cart: rawCart,
      appliedVoucherCode: typeof parsed.appliedVoucherCode === 'string' ? parsed.appliedVoucherCode : null,
      orders: DEFAULT_STATE.orders,
      conversations: DEFAULT_STATE.conversations,
      notifications: DEFAULT_STATE.notifications,
      searchHistory: Array.isArray(parsed.searchHistory)
        ? parsed.searchHistory.filter((s): s is string => typeof s === 'string')
        : DEFAULT_STATE.searchHistory,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface CartTotals {
  selectedCount: number;
  /** Sum of original unit prices before product promos */
  originalSubtotal: number;
  /** Sum of effective prices after product promos (used for voucher threshold) */
  subtotal: number;
  promoSavings: number;
  voucher: Voucher | null;
  voucherEligible: boolean;
  voucherDiscount: number;
  total: number;
}

interface StoreContextValue extends StoreState {
  products: Product[];
  categories: Category[];
  sliders: HeroSlide[];
  vouchers: Voucher[];
  trendingKeywords: string[];
  catalogLoading: boolean;
  catalogError: string | null;
  ordersLoading: boolean;
  ordersError: string | null;
  ordersLoaded: boolean;
  invoiceError: { orderNumber: string; message: string } | null;
  invoiceLoading: boolean;
  cartCount: number;
  unreadNotificationCount: number;
  unreadChatCount: number;
  ownedProductIds: Set<number>;
  cartTotals: CartTotals;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (
    text: string,
    tone?: ToastMessage['tone'],
    options?: { actionLabel?: string; actionHref?: string; onAction?: () => void },
  ) => void;
  getProductById: (id: number) => Product | undefined;
  addToCart: (productId: number, options?: { silent?: boolean }) => void;
  updateCartQuantity: (productId: number, delta: number) => void;
  toggleCartItemSelected: (productId: number) => void;
  toggleSelectAllCart: (selected: boolean) => void;
  removeCartItem: (productId: number) => void;
  removeSelectedCartItems: () => void;
  applyVoucher: (code: string, targetSubtotal?: number) => { ok: boolean; message: string };
  clearVoucher: () => void;
  placeOrder: (
    items: Array<{ productId: number; quantity: number }>,
    voucherCode?: string | null,
    removeFromCart?: boolean,
  ) => Promise<Order>;
  createInvoice: (orderNumber: string, existingOrder?: Order) => Promise<Order>;
  refreshOrders: () => Promise<void>;
  sendChatMessage: (conversationId: string | null, text: string, productId: number | null) => Promise<string>;
  markConversationRead: (conversationId: string) => void;
  setActiveChatConversation: (conversationId: string | null) => void;
  deleteConversation: (conversationId: string) => void;
  clearAllConversations: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addSearchHistory: (term: string) => void;
  removeSearchHistoryItem: (term: string) => void;
  clearSearchHistory: () => void;
  refreshSession: () => Promise<boolean>;
  logout: () => Promise<boolean>;
  updateProfile: (patch: Partial<UserProfile>, customMessage?: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoreState>(loadInitialState);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sliders, setSliders] = useState<HeroSlide[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [trendingKeywords, setTrendingKeywords] = useState<string[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [invoiceError, setInvoiceError] = useState<{ orderNumber: string; message: string } | null>(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const productsRef = useRef<Product[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);
  const activeChatConvRef = useRef<string | null>(null);
  const stateRef = useRef<StoreState>(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          cart: state.cart,
          appliedVoucherCode: state.appliedVoucherCode,
          searchHistory: state.searchHistory,
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [state.cart, state.appliedVoucherCode, state.searchHistory]);

  // Clean up pending timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'neutral',
      options?: { actionLabel?: string; actionHref?: string; onAction?: () => void },
    ) => {
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current);
      }
      setToast({
        id: Date.now() + Math.floor(Math.random() * 1000),
        text,
        tone,
        actionLabel: options?.actionLabel,
        actionHref: options?.actionHref,
        onAction: options?.onAction,
      });
      toastTimer.current = window.setTimeout(() => {
        setToast(null);
        toastTimer.current = null;
      }, 3600);
    },
    [],
  );

  const getProductById = useCallback((id: number) => products.find((p) => p.id === id), [products]);

  const refreshNotifications = useCallback(async () => {
    try {
      const result = await storeApi<{ notifications?: NotificationItem[] }>('/notifications');
      const items = Array.isArray(result.notifications) ? result.notifications : [];
      setState((prev) => ({ ...prev, notifications: items }));
    } catch {
      // keep existing notifications on transient error
    }
  }, []);

  const refreshChats = useCallback(async () => {
    try {
      const result = await storeApi<{ conversations?: ChatConversation[] }>('/chats');
      const items = Array.isArray(result.conversations) ? result.conversations : [];
      setState((prev) => ({ ...prev, conversations: normalizeConversations(items) }));
    } catch (error) {
      if ((error as { status?: number }).status === 401) {
        setState((prev) => ({ ...prev, conversations: [] }));
      }
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const session = await storeApi<{ authenticated: boolean }>('/auth/session');
      if (!session.authenticated) {
        setState((prev) => ({
          ...prev,
          isAuthenticated: false,
          user: DEFAULT_STATE.user,
          orders: [],
          conversations: [],
        }));
        setOrdersLoaded(false);
        void refreshNotifications();
        return false;
      }
      const result = await storeApi<{ customer: UserProfile }>('/auth/me');
      setState((prev) => ({ ...prev, isAuthenticated: true, user: sanitizeUser(result.customer) }));
      setOrdersLoaded(false);
      void refreshNotifications();
      void refreshChats();
      return true;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        isAuthenticated: false,
        user: DEFAULT_STATE.user,
        orders: [],
        conversations: [],
      }));
      setOrdersLoaded(false);
      throw error;
    }
  }, [refreshChats, refreshNotifications]);

  const refreshOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const result = await storeApi<{ orders: unknown[] }>('/orders');
      const orders = Array.isArray(result.orders)
        ? result.orders.map((order) => mapOrder(order, productsRef.current))
        : [];
      setState((prev) => ({ ...prev, orders }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Pesanan tidak dapat dimuat.';
      setOrdersError(message);
      if ((error as { status?: number }).status === 401) {
        setState((prev) => ({
          ...prev,
          isAuthenticated: false,
          user: DEFAULT_STATE.user,
          orders: [],
          conversations: [],
        }));
      }
      throw error;
    } finally {
      setOrdersLoading(false);
      setOrdersLoaded(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const [categoryPayload, productPayload, sliderResult, promoResult, trendingResult] = await Promise.all([
          storeApi<unknown>('/categories'),
          storeApi<unknown>('/products'),
          storeApi<{ sliders?: Array<{ id: number; imageUrl: string; altText: string; ctaHref: string }> }>('/sliders').catch(() => ({ sliders: [] })),
          storeApi<{ vouchers?: Array<{ code: string; label: string; discountType: string; discountValue: number; minSubtotal: number; maxDiscount?: number }> }>('/promotions').catch(() => ({ vouchers: [] })),
          storeApi<{ keywords?: string[] }>('/products/trending').catch(() => ({ keywords: [] })),
        ]);
        if (!active) return;
        const nextCategories = mapCategories(categoryPayload);
        const nextProducts = mapProducts(productPayload, nextCategories);
        setCategories(nextCategories);
        setProducts(nextProducts);
        setSliders(
          (sliderResult.sliders ?? []).map((s) => ({
            id: s.id,
            imageUrl: getStoreAssetUrl(s.imageUrl) || s.imageUrl,
            altText: s.altText,
            ctaHref: s.ctaHref,
          })),
        );
        setVouchers(
          (promoResult.vouchers ?? []).map((v) => ({
            code: v.code,
            title: v.label,
            description:
              v.discountType === 'percent'
                ? `Diskon ${v.discountValue}%${v.minSubtotal > 0 ? ` · min. Rp${v.minSubtotal.toLocaleString('id-ID')}` : ''}`
                : `Potongan Rp${v.discountValue.toLocaleString('id-ID')}${v.minSubtotal > 0 ? ` · min. Rp${v.minSubtotal.toLocaleString('id-ID')}` : ''}`,
            discountType: v.discountType === 'percent' ? 'PERCENT' : 'FIXED',
            discountValue: v.discountValue,
            minSubtotal: v.minSubtotal,
            maxDiscount: v.maxDiscount,
          })),
        );
        setTrendingKeywords(trendingResult.keywords ?? []);
        productsRef.current = nextProducts;
        if (stateRef.current.isAuthenticated) void refreshOrders().catch(() => undefined);
      } catch (error) {
        if (active) setCatalogError(error instanceof Error ? error.message : 'Katalog tidak dapat dimuat.');
      } finally {
        if (active) setCatalogLoading(false);
      }
    };
    void loadCatalog();
    void refreshSession()
      .then((authenticated) => authenticated ? refreshOrders() : undefined)
      .catch(() => undefined);
    return () => { active = false; };
  }, [refreshOrders, refreshSession]);

  const cartCount = useMemo(
    () => state.cart.reduce((sum, item) => sum + item.quantity, 0),
    [state.cart],
  );

  const unreadNotificationCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications],
  );

  const unreadChatCount = useMemo(
    () => state.conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [state.conversations],
  );

  const ownedProductIds = useMemo(() => {
    const ids = new Set<number>();
    for (const order of state.orders) {
      if (order.status === 'paid') {
        for (const item of order.items) {
          ids.add(item.productId);
        }
      }
    }
    return ids;
  }, [state.orders]);

  const cartTotals = useMemo<CartTotals>(() => {
    let selectedCount = 0;
    let originalSubtotal = 0;
    let subtotal = 0;

    for (const item of state.cart) {
      if (!item.selected) continue;
      const product = products.find((p) => p.id === item.productId);
      if (!product) continue;
      selectedCount += item.quantity;
      originalSubtotal += product.price * item.quantity;
      subtotal += getEffectivePrice(product) * item.quantity;
    }

    const promoSavings = Math.max(0, originalSubtotal - subtotal);
    const voucher = state.appliedVoucherCode
      ? vouchers.find((v) => v.code === state.appliedVoucherCode) ?? null
      : null;
    const voucherEligible = Boolean(voucher && subtotal >= voucher.minSubtotal);
    const voucherDiscount = voucher && voucherEligible ? computeVoucherDiscount(voucher, subtotal) : 0;
    const total = Math.max(0, subtotal - voucherDiscount);

    return {
      selectedCount,
      originalSubtotal,
      subtotal,
      promoSavings,
      voucher,
      voucherEligible,
      voucherDiscount,
      total,
    };
  }, [state.cart, state.appliedVoucherCode, products, vouchers]);

  const addToCart = useCallback(
    (productId: number, options?: { silent?: boolean }) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      setState((prev) => {
        const exists = prev.cart.find((item) => item.productId === productId);
        const nextCart = exists
          ? prev.cart.map((item) =>
              item.productId === productId
                ? { ...item, quantity: Math.min(99, item.quantity + 1), selected: true }
                : item,
            )
          : [...prev.cart, { productId, quantity: 1, selected: true }];
        return { ...prev, cart: nextCart };
      });
      if (!options?.silent) {
        showToast(`${product.name} ditambahkan ke keranjang.`, 'success', {
          actionLabel: 'Lihat',
          actionHref: '/cart',
        });
      }
    },
    [products, showToast],
  );

  const updateCartQuantity = useCallback(
    (productId: number, delta: number) => {
      const target = stateRef.current.cart.find((i) => i.productId === productId);
      if (!target) return;
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) {
        const snapshot = target;
        setState((prev) => ({
          ...prev,
          cart: prev.cart.filter((item) => item.productId !== productId),
        }));
        showToast('Produk dihapus dari keranjang.', 'neutral', {
          actionLabel: 'Urungkan',
          onAction: () => {
            setState((s) => {
              if (s.cart.some((i) => i.productId === snapshot.productId)) return s;
              return { ...s, cart: [...s.cart, snapshot] };
            });
          },
        });
        return;
      }
      setState((prev) => ({
        ...prev,
        cart: prev.cart.map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(99, nextQty) }
            : item,
        ),
      }));
    },
    [showToast],
  );

  const toggleCartItemSelected = useCallback((productId: number) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((item) =>
        item.productId === productId ? { ...item, selected: !item.selected } : item,
      ),
    }));
  }, []);

  const toggleSelectAllCart = useCallback((selected: boolean) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((item) => ({ ...item, selected })),
    }));
  }, []);

  const removeCartItem = useCallback(
    (productId: number) => {
      const currentCart = stateRef.current.cart;
      const idx = currentCart.findIndex((item) => item.productId === productId);
      if (idx === -1) return;
      const snapshot = currentCart[idx];
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter((item) => item.productId !== productId),
      }));
      showToast('Produk dihapus dari keranjang.', 'neutral', {
        actionLabel: 'Urungkan',
        onAction: () => {
          setState((s) => {
            if (s.cart.some((i) => i.productId === snapshot.productId)) return s;
            const copy = [...s.cart];
            copy.splice(Math.min(idx, copy.length), 0, snapshot);
            return { ...s, cart: copy };
          });
        },
      });
    },
    [showToast],
  );

  const removeSelectedCartItems = useCallback(() => {
    const removed = stateRef.current.cart.filter((item) => item.selected);
    if (!removed.length) return;
    const count = removed.length;
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((item) => !item.selected),
    }));
    showToast(`${count} produk dihapus dari keranjang.`, 'neutral', {
      actionLabel: 'Urungkan',
      onAction: () => {
        setState((s) => {
          const existingIds = new Set(s.cart.map((i) => i.productId));
          const restored = removed.filter((r) => !existingIds.has(r.productId));
          return { ...s, cart: [...restored, ...s.cart] };
        });
      },
    });
  }, [showToast]);

  const applyVoucher = useCallback(
    (rawCode: string, targetSubtotal?: number): { ok: boolean; message: string } => {
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        return { ok: false, message: 'Masukkan kode voucher terlebih dahulu.' };
      }
      const voucher = vouchers.find((v) => v.code === code);
      if (!voucher) {
        return { ok: false, message: 'Kode voucher tidak ditemukan.' };
      }
      const compareSubtotal = targetSubtotal ?? cartTotals.subtotal;
      if (compareSubtotal < voucher.minSubtotal) {
        return {
          ok: false,
          message: `Minimal belanja Rp${voucher.minSubtotal.toLocaleString('id-ID')} untuk memakai ${voucher.code}.`,
        };
      }
      setState((prev) => ({ ...prev, appliedVoucherCode: voucher.code }));
      return {
        ok: true,
        message: `Voucher ${voucher.code} diterapkan.`,
      };
    },
    [cartTotals.subtotal, vouchers],
  );

  const clearVoucher = useCallback(() => {
    setState((prev) => ({ ...prev, appliedVoucherCode: null }));
  }, []);

  const placeOrder = useCallback(async (
    items: Array<{ productId: number; quantity: number }>,
    voucherCode?: string | null,
    removeFromCart = false,
  ): Promise<Order> => {
    const body = {
      items,
      ...(voucherCode ? { voucherCode } : {}),
    };
    const result = await storeApi<{ order: unknown }>('/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    const order = mapOrder(result.order, productsRef.current);
    setState((prev) => ({
      ...prev,
      cart: removeFromCart
        ? prev.cart.filter((item) => !items.some((ordered) => ordered.productId === item.productId))
        : prev.cart,
      appliedVoucherCode: removeFromCart ? null : prev.appliedVoucherCode,
      orders: [order, ...prev.orders.filter((current) => current.orderNumber !== order.orderNumber)],
    }));
    setInvoiceError(null);
    return order;
  }, []);

  const createInvoice = useCallback(async (orderNumber: string, knownOrder?: Order): Promise<Order> => {
    setInvoiceError(null);
    setInvoiceLoading(true);
    try {
      const result = await storeApi<{
        invoice: {
          orderNumber: string;
          amount: number;
          id: string | null;
          qrisString: string | null;
          qrImageUrl: string | null;
          uniqueCode: number | null;
          totalAmount: number | null;
          status: string;
          expiresAt: string | null;
          paidAt: string | null;
        };
      }>(`/orders/${encodeURIComponent(orderNumber)}/invoice`, { method: 'POST' });
      const invoice = result?.invoice;
      const existing = stateRef.current.orders.find((order) => order.orderNumber === orderNumber) ?? knownOrder;
      const paymentStatus = typeof invoice?.status === 'string' ? invoice.status.toUpperCase() : '';
      const isFreePaid = paymentStatus === 'PAID' && invoice.amount === 0 && invoice.totalAmount === 0;
      if (
        !invoice ||
        invoice.orderNumber !== orderNumber ||
        !existing ||
        !invoice.id ||
        invoice.amount !== existing.total ||
        (!isFreePaid && !invoice.qrImageUrl) ||
        typeof invoice.uniqueCode !== 'number' ||
        typeof invoice.totalAmount !== 'number' ||
        invoice.totalAmount !== invoice.amount + invoice.uniqueCode ||
        (!isFreePaid && (!invoice.expiresAt || Number.isNaN(Date.parse(invoice.expiresAt)))) ||
        !['PENDING', 'PAID', 'EXPIRED', 'CANCELLED'].includes(paymentStatus)
      ) {
        throw new Error('Respons invoice tidak cocok dengan pesanan.');
      }
      const status: Order['status'] =
        paymentStatus === 'PAID' ? 'paid'
          : paymentStatus === 'EXPIRED' ? 'expired'
            : paymentStatus === 'CANCELLED' ? 'cancelled'
              : 'pending';
      const updated: Order = {
        ...existing,
        status,
        total: invoice.amount,
        invoiceId: invoice.id,
        qrisString: invoice.qrisString ?? '',
        qrisImageUrl: invoice.qrImageUrl || null,
        paymentUniqueCode: invoice.uniqueCode,
        paymentTotalAmount: invoice.totalAmount,
        paymentStatus,
        expiresAt: invoice.expiresAt ?? existing.expiresAt,
        paidAt: invoice.paidAt,
      };
      setState((prev) => ({
        ...prev,
        orders: prev.orders.some((order) => order.orderNumber === orderNumber)
          ? prev.orders.map((order) => order.orderNumber === orderNumber ? updated : order)
          : [updated, ...prev.orders],
      }));
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invoice pembayaran tidak dapat dibuat.';
      setInvoiceError({ orderNumber, message });
      throw error;
    } finally {
      setInvoiceLoading(false);
    }
  }, []);

  const sendChatMessage = useCallback(
    async (conversationId: string | null, text: string, productId: number | null): Promise<string> => {
      const trimmed = text.trim();
      if (!trimmed) return conversationId ?? '';
      if (!stateRef.current.isAuthenticated) {
        const message = 'Silakan masuk untuk mengirim pesan.';
        showToast(message, 'error');
        throw new Error(message);
      }

      const numericConvId = conversationId && /^\d+$/.test(conversationId) ? Number(conversationId) : null;
      try {
        const result = await storeApi<{
          conversationId: string;
          message: { id: string; sender: 'user' | 'store'; text: string; timestamp: string };
        }>('/chats/messages', {
          method: 'POST',
          body: JSON.stringify({
            conversationId: numericConvId,
            productId: numericConvId ? null : productId,
            text: trimmed,
          }),
        });
        const targetId = result.conversationId;
        const product = productId ? products.find((p) => p.id === productId) : undefined;
        setState((prev) => {
          const exists = prev.conversations.find((c) => c.id === targetId);
          const nextConversations = exists
            ? prev.conversations.map((c) =>
                c.id === targetId
                  ? {
                      ...c,
                      updatedAt: result.message.timestamp,
                      unreadCount: 0,
                      messages: [...c.messages, result.message],
                    }
                  : c,
              )
            : [
                {
                  id: targetId,
                  title: product ? product.name : 'Bantuan Umum Diginala',
                  productId: product ? product.id : null,
                  isPinned: !product,
                  updatedAt: result.message.timestamp,
                  unreadCount: 0,
                  messages: [result.message],
                },
                ...prev.conversations,
              ];
          return { ...prev, conversations: normalizeConversations(nextConversations) };
        });
        return targetId;
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Pesan gagal dikirim.', 'error');
        throw error;
      }
    },
    [products, showToast],
  );

  const markConversationRead = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId && c.unreadCount > 0 ? { ...c, unreadCount: 0 } : c,
      ),
    }));
    if (stateRef.current.isAuthenticated && /^\d+$/.test(conversationId)) {
      void storeApi(`/chats/${encodeURIComponent(conversationId)}/read`, { method: 'PATCH' }).catch(() => undefined);
    }
  }, []);

  const setActiveChatConversation = useCallback((conversationId: string | null) => {
    activeChatConvRef.current = conversationId;
  }, []);

  const deleteConversation = useCallback(
    (conversationId: string) => {
      const current = stateRef.current.conversations;
      const snapshot = current.find((c) => c.id === conversationId);
      if (!snapshot || isSupportConversation(snapshot)) return;

      if (!stateRef.current.isAuthenticated || !/^\d+$/.test(conversationId)) return;

      void storeApi(`/chats/${encodeURIComponent(conversationId)}`, { method: 'DELETE' })
        .then(() => {
          if (activeChatConvRef.current === conversationId) {
            activeChatConvRef.current = null;
          }
          setState((prev) => ({
            ...prev,
            conversations: normalizeConversations(
              prev.conversations.filter((c) => c.id !== conversationId),
            ),
          }));
          showToast('Percakapan dihapus.', 'neutral');
        })
        .catch((error) => {
          showToast(error instanceof Error ? error.message : 'Percakapan gagal dihapus.', 'error');
        });
    },
    [showToast],
  );

  const clearAllConversations = useCallback(() => {
    const removed = stateRef.current.conversations.filter(
      (c) => !isSupportConversation(c) && /^\d+$/.test(c.id),
    );
    if (!removed.length || !stateRef.current.isAuthenticated) return;

    void Promise.allSettled(
      removed.map((c) => storeApi(`/chats/${encodeURIComponent(c.id)}`, { method: 'DELETE' })),
    ).then((results) => {
      const deletedIds = new Set<string>();
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled') deletedIds.add(removed[idx].id);
      });
      if (deletedIds.size === 0) {
        showToast('Percakapan gagal dihapus.', 'error');
        return;
      }
      if (activeChatConvRef.current && deletedIds.has(activeChatConvRef.current)) {
        activeChatConvRef.current = null;
      }
      setState((prev) => ({
        ...prev,
        conversations: normalizeConversations(
          prev.conversations.filter((c) => !deletedIds.has(c.id)),
        ),
      }));
      showToast(`${deletedIds.size} percakapan dihapus.`, 'neutral');
    });
  }, [showToast]);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    if (stateRef.current.isAuthenticated && /^\d+$/.test(id)) {
      void storeApi(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }).catch(() => undefined);
    }
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (stateRef.current.isAuthenticated) {
      void storeApi('/notifications/read-all', { method: 'POST' }).catch(() => undefined);
    }
    showToast('Semua notifikasi ditandai sudah dibaca.', 'success');
  }, [showToast]);

  const addSearchHistory = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      searchHistory: [
        clean,
        ...prev.searchHistory.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 8),
    }));
  }, []);

  const removeSearchHistoryItem = useCallback((term: string) => {
    setState((prev) => ({
      ...prev,
      searchHistory: prev.searchHistory.filter((item) => item !== term),
    }));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setState((prev) => ({ ...prev, searchHistory: [] }));
  }, []);

  const logout = useCallback(async (): Promise<boolean> => {
    try {
      await storeApi<{ authenticated: boolean }>('/auth/logout', { method: 'POST' });
      setState((prev) => ({
        ...prev,
        isAuthenticated: false,
        user: DEFAULT_STATE.user,
        orders: [],
        conversations: [],
      }));
      setOrdersLoaded(false);
      void refreshNotifications();
      showToast('Anda telah keluar dari akun.', 'neutral');
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Tidak dapat keluar dari akun.', 'error');
      return false;
    }
  }, [refreshNotifications, showToast]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>, customMessage?: string): Promise<void> => {
      try {
        const result = await storeApi<{ customer: UserProfile }>('/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.whatsapp !== undefined ? { whatsapp: patch.whatsapp } : {}),
            ...(patch.username !== undefined ? { username: patch.username } : {}),
          }),
        });
        setState((prev) => ({
          ...prev,
          user: sanitizeUser(result.customer),
        }));
        showToast(customMessage ?? 'Perubahan profil berhasil disimpan.', 'success');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Perubahan profil gagal disimpan.';
        showToast(message, 'error');
        throw error;
      }
    },
    [showToast],
  );

  const value: StoreContextValue = {
    ...state,
    products,
    categories,
    sliders,
    vouchers,
    trendingKeywords,
    catalogLoading,
    catalogError,
    ordersLoading,
    ordersError,
    ordersLoaded,
    invoiceError,
    invoiceLoading,
    cartCount,
    unreadNotificationCount,
    unreadChatCount,
    ownedProductIds,
    cartTotals,
    toast,
    dismissToast,
    showToast,
    getProductById,
    addToCart,
    updateCartQuantity,
    toggleCartItemSelected,
    toggleSelectAllCart,
    removeCartItem,
    removeSelectedCartItems,
    applyVoucher,
    clearVoucher,
    placeOrder,
    createInvoice,
    refreshOrders,
    sendChatMessage,
    markConversationRead,
    setActiveChatConversation,
    deleteConversation,
    clearAllConversations,
    markNotificationRead,
    markAllNotificationsRead,
    addSearchHistory,
    removeSearchHistoryItem,
    clearSearchHistory,
    refreshSession,
    logout,
    updateProfile,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore harus digunakan di dalam StoreProvider.');
  return ctx;
}
