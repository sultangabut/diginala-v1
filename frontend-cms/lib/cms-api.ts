const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
const cmsApiBase = `${apiBaseUrl}/api/v1/cms`;

export class CmsApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "CmsApiError";
  }
}

export type CmsAccount = {
  id: number;
  name: string;
  email: string;
  role?: "OWNER" | "ADMIN";
  isAbsoluteOwner?: boolean;
  permissions?: string[];
  allowPermissions?: string[];
  denyPermissions?: string[];
  policyVersion?: number;
  avatarUrl: string | null;
};

export type CmsProduct = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  description: string;
  price: number;
  type: string;
  fileName?: string | null;
  coverName: string | null;
  coverUrl: string | null;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  subcategoryId: number;
  subcategoryName: string;
  subcategorySlug: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt: string;
};

export type CmsCategory = {
  id: number;
  name: string;
  slug: string | null;
  parentId: number | null;
  iconUrl: string | null;
  children?: CmsCategory[];
};

export type CmsOrder = {
  customerName: string;
  customerEmail: string;
  productName: string;
  sku: string;
  ordersId: string;
  price: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  createdAt: string;
};

export type CmsOrdersPage = {
  orders: CmsOrder[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

type CmsOrderQuery = {
  page: number;
  pageSize: number;
  search: string;
  status?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function responseJson(response: Response): Promise<unknown> {
  const body = await response.text();
  let payload: unknown;

  try {
    payload = body ? JSON.parse(body) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.error === "string"
        ? payload.error
        : `Permintaan gagal (${response.status}).`;
    throw new CmsApiError(message, response.status);
  }

  if (payload === null) {
    throw new CmsApiError("Respons server tidak berisi JSON yang valid.");
  }
  return payload;
}

async function getCsrfToken(signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${cmsApiBase}/auth/csrf`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const payload = await responseJson(response);
  if (!isRecord(payload) || typeof payload.csrfToken !== "string") {
    throw new CmsApiError("Server tidak mengirim token CSRF yang valid.");
  }
  return payload.csrfToken;
}

async function postJson<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<T> {
  return mutateJson<T>(path, "POST", body, signal);
}

async function mutateJson<T>(
  path: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const csrfToken = await getCsrfToken(signal);
  const response = await fetch(`${cmsApiBase}${path}`, {
    method,
    credentials: "include",
    signal,
    headers: {
      "X-CSRF-Token": csrfToken,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return (await responseJson(response)) as T;
}

async function putCmsFile<T>(
  path: string,
  file: File,
  fieldName: "file" | "cover",
): Promise<T> {
  const csrfToken = await getCsrfToken();
  const body = new FormData();
  body.append(fieldName, file);
  const response = await fetch(`${cmsApiBase}${path}`, {
    method: "PUT",
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body,
  });
  return (await responseJson(response)) as T;
}

export async function loginCms(
  email: string,
  password: string,
  signal?: AbortSignal,
): Promise<void> {
  await postJson("/auth/login", { email, password }, signal);
  await getCsrfToken(signal);
}

export async function logoutCms(signal?: AbortSignal): Promise<void> {
  await postJson("/auth/logout", {}, signal);
}

export async function getCmsOwnerStatus(signal?: AbortSignal): Promise<boolean> {
  const response = await fetch(`${cmsApiBase}/auth/owner-status`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const payload = await responseJson(response);
  return isRecord(payload) && payload.ownerConfigured === true;
}

export async function patchCmsProduct(
  id: string,
  product: {
    name: string;
    slug: string;
    sku: string;
    description: string;
    price: number;
    type: string;
    categoryId: number;
    subcategoryId: number;
  },
): Promise<void> {
  await mutateJson(`/products/${encodeURIComponent(id)}`, "PATCH", product);
}

export async function createCmsProduct(
  product: {
    name: string;
    slug: string;
    sku: string;
    description: string;
    price: number;
    categoryId: number;
    subcategoryId: number;
  },
  file: File,
  cover: File,
): Promise<void> {
  const csrfToken = await getCsrfToken();
  const body = new FormData();
  body.append("product", JSON.stringify(product));
  body.append("file", file);
  body.append("cover", cover);
  const response = await fetch(`${cmsApiBase}/products`, {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body,
  });
  await responseJson(response);
}

export async function uploadCmsProductFile(id: string, file: File): Promise<void> {
  await putCmsFile(`/products/${encodeURIComponent(id)}/file`, file, "file");
}

export async function uploadCmsProductCover(
  id: string,
  file: File,
): Promise<void> {
  await putCmsFile(`/products/${encodeURIComponent(id)}/cover`, file, "cover");
}

export async function deleteCmsProduct(
  id: string,
): Promise<{ deleted?: boolean; archived?: boolean }> {
  const payload = await mutateJson(`/products/${encodeURIComponent(id)}`, "DELETE");
  if (!isRecord(payload)) return {};
  return {
    deleted: payload.deleted === true,
    archived: payload.archived === true,
  };
}

export type CmsCategoryWrite = {
  name: string;
  slug?: string;
  parentId?: number | null;
  iconFile?: { data: string; type: string; name: string };
};

function dataUrlToBlob(dataUrl: string, mimeType: string): Blob {
  const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] || "" : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || "application/octet-stream" });
}

async function mutateCategoryForm(
  path: string,
  method: "POST" | "PATCH",
  category: CmsCategoryWrite,
): Promise<void> {
  if (!category.iconFile) {
    await mutateJson(path, method, category);
    return;
  }
  const csrfToken = await getCsrfToken();
  const body = new FormData();
  body.append("name", category.name);
  if (category.slug !== undefined) body.append("slug", category.slug);
  if (category.parentId !== undefined) {
    body.append("parentId", category.parentId === null ? "" : String(category.parentId));
  }
  const blob = dataUrlToBlob(category.iconFile.data, category.iconFile.type);
  body.append("icon", blob, category.iconFile.name || "category-icon");
  const response = await fetch(`${cmsApiBase}${path}`, {
    method,
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body,
  });
  await responseJson(response);
}

export async function createCmsCategory(
  category: CmsCategoryWrite & { slug: string; parentId: number | null },
): Promise<void> {
  await mutateCategoryForm("/categories", "POST", category);
}

export async function patchCmsCategory(
  id: string,
  category: CmsCategoryWrite,
): Promise<void> {
  await mutateCategoryForm(`/categories/${encodeURIComponent(id)}`, "PATCH", category);
}

export async function deleteCmsCategory(id: string): Promise<void> {
  await mutateJson(`/categories/${encodeURIComponent(id)}`, "DELETE");
}

export async function getCmsAccount(
  signal?: AbortSignal,
): Promise<CmsAccount | null> {
  const response = await fetch(`${cmsApiBase}/accounts`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const payload = await responseJson(response);
  if (!isRecord(payload) || !isRecord(payload.account)) {
    throw new CmsApiError("Respons akun CMS tidak valid.");
  }

  const account = payload.account;
  if (
    typeof account.id !== "number" ||
    typeof account.name !== "string" ||
    typeof account.email !== "string" ||
    (account.avatarUrl !== null && typeof account.avatarUrl !== "string")
  ) {
    throw new CmsApiError("Data akun CMS tidak lengkap.");
  }
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role === "OWNER" ? "OWNER" : "ADMIN",
    isAbsoluteOwner: account.isAbsoluteOwner === true,
    permissions: Array.isArray(account.permissions)
      ? account.permissions.filter((p): p is string => typeof p === "string")
      : [],
    allowPermissions: Array.isArray(account.allowPermissions)
      ? account.allowPermissions.filter((p): p is string => typeof p === "string")
      : [],
    denyPermissions: Array.isArray(account.denyPermissions)
      ? account.denyPermissions.filter((p): p is string => typeof p === "string")
      : [],
    policyVersion: typeof account.policyVersion === "number" ? account.policyVersion : 1,
    avatarUrl: account.avatarUrl,
  };
}

export async function getCmsProducts(
  signal?: AbortSignal,
): Promise<CmsProduct[]> {
  const response = await fetch(`${cmsApiBase}/products`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const payload = await responseJson(response);
  if (!isRecord(payload) || !Array.isArray(payload.products)) {
    throw new CmsApiError("Respons daftar produk tidak valid.");
  }
  return payload.products as CmsProduct[];
}

export async function getCmsCategories(
  signal?: AbortSignal,
): Promise<CmsCategory[]> {
  const response = await fetch(`${cmsApiBase}/categories`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const payload = await responseJson(response);
  if (!isRecord(payload) || !Array.isArray(payload.categories)) {
    throw new CmsApiError("Respons daftar kategori tidak valid.");
  }
  return payload.categories as CmsCategory[];
}

export async function getCmsOrders(
  query: CmsOrderQuery,
  signal?: AbortSignal,
): Promise<CmsOrdersPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
    search: query.search,
  });
  if (query.status) params.set("status", query.status);

  const response = await fetch(`${cmsApiBase}/orders?${params}`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const payload = await responseJson(response);
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.orders) ||
    typeof payload.total !== "number" ||
    typeof payload.page !== "number" ||
    typeof payload.pageSize !== "number" ||
    typeof payload.pages !== "number"
  ) {
    throw new CmsApiError("Respons daftar pesanan tidak valid.");
  }
  return payload as CmsOrdersPage;
}

export function cmsAssetUrl(path: string): string {
  if (!apiBaseUrl) return path;
  try {
    return new URL(path, `${apiBaseUrl}/`).toString();
  } catch {
    return path;
  }
}

export type CmsDashboardResponse = {
  dateLabel: string;
  bucketLabel: string;
  revenueByPeriod: Array<{ day: string; current: number; previous: number }>;
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  expiredOrders: number;
  cancelledOrders: number;
  revenue: number;
  previousTotalOrders: number;
  previousPaidOrders: number;
  newCustomers: number;
  customers: number;
  products: number;
  openChats: number;
  categoryRevenue: Array<{ label: string; value: number; color: string }>;
};

export async function getCmsDashboard(
  period: "today" | "week" | "month" | "custom",
  start?: string,
  end?: string,
  signal?: AbortSignal,
): Promise<CmsDashboardResponse> {
  const params = new URLSearchParams({ period });
  if (period === "custom" && start && end) {
    params.set("start", start);
    params.set("end", end);
  }
  const response = await fetch(`${cmsApiBase}/dashboard?${params}`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  return (await responseJson(response)) as CmsDashboardResponse;
}

export async function updateCmsAccount(payload: {
  name: string;
  username?: string;
  password?: string;
  removeAvatar?: boolean;
}): Promise<CmsAccount> {
  const res = await mutateJson<{ account: CmsAccount }>("/accounts", "PATCH", payload);
  return res.account;
}

export async function uploadCmsAvatar(file: File): Promise<string> {
  const csrfToken = await getCsrfToken();
  const body = new FormData();
  body.append("avatar", file);
  const response = await fetch(`${cmsApiBase}/accounts/avatar`, {
    method: "PUT",
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body,
  });
  const payload = (await responseJson(response)) as { avatarUrl: string };
  return payload.avatarUrl;
}

export async function getCmsApiQris(signal?: AbortSignal): Promise<{
  configured: boolean;
  callbackUrl: string;
  updatedAt: string | null;
}> {
  const response = await fetch(`${cmsApiBase}/integrations/apiqris`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  return (await responseJson(response)) as {
    configured: boolean;
    callbackUrl: string;
    updatedAt: string | null;
  };
}

export async function saveCmsApiQris(apiKey: string, webhookSecret: string): Promise<{ configured: boolean; callbackUrl: string }> {
  return mutateJson("/integrations/apiqris", "PUT", { apiKey, webhookSecret });
}

export async function testCmsApiQris(): Promise<{
  ok: boolean;
  callbackUrl: string;
  merchantName?: string;
  mode?: "test" | "live";
}> {
  return mutateJson("/integrations/apiqris/test", "POST", {});
}

export async function deleteCmsApiQris(): Promise<void> {
  await mutateJson("/integrations/apiqris", "DELETE");
}

export type CmsSlider = {
  id: number;
  imageUrl: string;
  altText: string;
  ctaHref: string;
  isActive: boolean;
  sortOrder: number;
};

export async function getCmsSliders(signal?: AbortSignal): Promise<CmsSlider[]> {
  const response = await fetch(`${cmsApiBase}/sliders`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const payload = (await responseJson(response)) as { sliders: CmsSlider[] };
  return payload.sliders ?? [];
}

export async function createCmsSlider(file: File, altText: string, sortOrder: number, ctaHref = "/products"): Promise<void> {
  const csrfToken = await getCsrfToken();
  const body = new FormData();
  body.append("image", file);
  body.append("altText", altText);
  body.append("sortOrder", String(sortOrder));
  body.append("ctaHref", ctaHref);
  const response = await fetch(`${cmsApiBase}/sliders`, {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body,
  });
  await responseJson(response);
}

export async function patchCmsSlider(id: string, data: { altText?: string; sortOrder?: number; isActive?: boolean; ctaHref?: string }): Promise<void> {
  await mutateJson(`/sliders/${encodeURIComponent(id)}`, "PATCH", data);
}

export async function deleteCmsSlider(id: string): Promise<void> {
  await mutateJson(`/sliders/${encodeURIComponent(id)}`, "DELETE");
}

export type CmsPermissionDefinition = {
  key: string;
  group: string;
  label: string;
  defaultForAdmin: boolean;
  sovereignOnly: boolean;
};

export type CmsAdmin = {
  id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  isOwnerLocked?: boolean;
  isActive: boolean;
  allowPermissions?: string[];
  denyPermissions?: string[];
  effectivePermissions?: string[];
  policyVersion?: number;
  avatarUrl: string | null;
  createdAt?: string;
};

export async function getCmsPermissionCatalog(signal?: AbortSignal): Promise<CmsPermissionDefinition[]> {
  const response = await fetch(`${cmsApiBase}/permissions/catalog`, { credentials: "include", signal, cache: "no-store" });
  const payload = (await responseJson(response)) as { catalog: CmsPermissionDefinition[] };
  return payload.catalog ?? [];
}

export async function getCmsAdmins(signal?: AbortSignal): Promise<CmsAdmin[]> {
  const response = await fetch(`${cmsApiBase}/admins`, { credentials: "include", signal, cache: "no-store" });
  const payload = (await responseJson(response)) as { admins: CmsAdmin[] };
  return payload.admins ?? [];
}

export async function createCmsAdmin(data: { name: string; username: string; password: string }): Promise<void> {
  await mutateJson("/admins", "POST", data);
}

export async function patchCmsAdmin(id: string, data: { name?: string; password?: string; isActive?: boolean }): Promise<void> {
  await mutateJson(`/admins/${encodeURIComponent(id)}`, "PATCH", data);
}

export async function updateCmsAdminPermissions(
  id: string,
  allowPermissions: string[],
  denyPermissions: string[],
): Promise<{ allowPermissions: string[]; denyPermissions: string[]; effectivePermissions: string[]; policyVersion: number }> {
  return mutateJson(`/admins/${encodeURIComponent(id)}/permissions`, "PUT", {
    allowPermissions,
    denyPermissions,
  });
}

export async function deleteCmsAdmin(id: string): Promise<void> {
  await mutateJson(`/admins/${encodeURIComponent(id)}`, "DELETE");
}

export type CmsCustomer = {
  id: number;
  name: string;
  email: string;
  whatsapp: string;
  username: string;
  isActive: boolean;
  orderCount: number;
  paidTotal: number;
  lastOrder: string;
  createdAt: string;
};

export async function getCmsCustomers(
  signal?: AbortSignal,
  mode?: "options",
): Promise<CmsCustomer[]> {
  const query = mode === "options" ? "?mode=options" : "";
  const response = await fetch(`${cmsApiBase}/customers${query}`, { credentials: "include", signal, cache: "no-store" });
  const payload = (await responseJson(response)) as { customers: CmsCustomer[] };
  return payload.customers ?? [];
}

export async function patchCmsCustomer(id: string, data: { name?: string; isActive?: boolean }): Promise<void> {
  await mutateJson(`/customers/${encodeURIComponent(id)}`, "PATCH", data);
}

export async function deleteCmsCustomer(id: string): Promise<void> {
  await mutateJson(`/customers/${encodeURIComponent(id)}`, "DELETE");
}

export type CmsPromotion = {
  id: number;
  name: string;
  kind: "Diskon" | "Voucher";
  code: string;
  scope: string;
  targetName: string;
  discountType: "Persentase" | "Nominal";
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number | null;
  isActive: boolean;
  createdAt: string;
};

export async function getCmsPromotions(signal?: AbortSignal): Promise<CmsPromotion[]> {
  const response = await fetch(`${cmsApiBase}/promotions`, { credentials: "include", signal, cache: "no-store" });
  const payload = (await responseJson(response)) as { promotions: CmsPromotion[] };
  return payload.promotions ?? [];
}

export async function createCmsPromotion(data: {
  name: string;
  kind: string;
  code?: string;
  scope: string;
  targetName?: string;
  discountType: string;
  discountValue: number;
  isActive?: boolean;
}): Promise<void> {
  await mutateJson("/promotions", "POST", data);
}

export async function patchCmsPromotion(id: string, data: Record<string, unknown>): Promise<void> {
  await mutateJson(`/promotions/${encodeURIComponent(id)}`, "PATCH", data);
}

export async function deleteCmsPromotion(id: string): Promise<void> {
  await mutateJson(`/promotions/${encodeURIComponent(id)}`, "DELETE");
}

export type CmsNotification = {
  id: number;
  title: string;
  message: string;
  type: string;
  link: string;
  linkLabel: string;
  recipients: string[];
  isActive: boolean;
  createdAt: string;
};

export async function getCmsNotifications(signal?: AbortSignal): Promise<CmsNotification[]> {
  const response = await fetch(`${cmsApiBase}/notifications`, { credentials: "include", signal, cache: "no-store" });
  const payload = (await responseJson(response)) as { notifications: CmsNotification[] };
  return payload.notifications ?? [];
}

export async function createCmsNotification(data: {
  title: string;
  message: string;
  type: string;
  link?: string;
  linkLabel?: string;
  recipients: string[];
  isActive?: boolean;
}): Promise<void> {
  await mutateJson("/notifications", "POST", data);
}

export async function patchCmsNotification(id: string, data: Record<string, unknown>): Promise<void> {
  await mutateJson(`/notifications/${encodeURIComponent(id)}`, "PATCH", data);
}

export async function deleteCmsNotification(id: string): Promise<void> {
  await mutateJson(`/notifications/${encodeURIComponent(id)}`, "DELETE");
}

export type CmsConversation = {
  id: string;
  name: string;
  email: string;
  context: string;
  status: "OPEN" | "CLOSED";
  unread: boolean;
  messages: Array<{ sender: "customer" | "admin"; text: string; time: string }>;
};

export async function getCmsChats(signal?: AbortSignal): Promise<CmsConversation[]> {
  const response = await fetch(`${cmsApiBase}/chats`, { credentials: "include", signal, cache: "no-store" });
  const payload = (await responseJson(response)) as { conversations: CmsConversation[] };
  return payload.conversations ?? [];
}

export async function patchCmsChat(id: string, data: { unread?: boolean; status?: "OPEN" | "CLOSED" }): Promise<void> {
  await mutateJson(`/chats/${encodeURIComponent(id)}`, "PATCH", data);
}

export async function sendCmsChatReply(id: string, text: string): Promise<{ sender: "admin"; text: string; time: string }> {
  const res = await mutateJson<{ message: { sender: "admin"; text: string; time: string } }>(
    `/chats/${encodeURIComponent(id)}/messages`,
    "POST",
    { text },
  );
  return res.message;
}

export async function deleteCmsChat(id: string): Promise<void> {
  await mutateJson(`/chats/${encodeURIComponent(id)}`, "DELETE");
}

export type CmsMailMessage = {
  id: string;
  subject: string;
  sender: string;
  senderEmail: string;
  recipients: string;
  date: string;
  text: string;
  folder: "INBOX" | "Sent";
  unread?: boolean;
};

export async function getCmsMailbox(signal?: AbortSignal): Promise<{
  smtpConfigured: boolean;
  accountEmail: string;
  messages: CmsMailMessage[];
}> {
  const response = await fetch(`${cmsApiBase}/mailbox`, { credentials: "include", signal, cache: "no-store" });
  return (await responseJson(response)) as {
    smtpConfigured: boolean;
    accountEmail: string;
    messages: CmsMailMessage[];
  };
}

export async function sendCmsMail(data: { to: string; subject: string; text: string }): Promise<{ delivered: boolean; message: CmsMailMessage }> {
  return mutateJson("/mailbox", "POST", data);
}

export async function patchCmsMail(id: string, data: { unread: boolean }): Promise<void> {
  await mutateJson(`/mailbox/${encodeURIComponent(id)}`, "PATCH", data);
}

export async function deleteCmsMail(id: string): Promise<void> {
  await mutateJson(`/mailbox/${encodeURIComponent(id)}`, "DELETE");
}

export type CmsSeoSettings = {
  ogImageUrl: string;
  ogImageAlt: string;
  ogImageWidth: number;
  ogImageHeight: number;
  isCustomImage: boolean;
  siteTitle: string;
  siteDescription: string;
  updatedAt: string | null;
};

export async function getCmsSeoSettings(signal?: AbortSignal): Promise<CmsSeoSettings> {
  const response = await fetch(`${cmsApiBase}/seo`, {
    credentials: "include",
    signal,
    cache: "no-store",
  });
  return (await responseJson(response)) as CmsSeoSettings;
}

export async function saveCmsSeoSettings(data: {
  ogImageAlt: string;
  siteTitle: string;
  siteDescription: string;
  imageFile?: File | null;
}): Promise<CmsSeoSettings> {
  if (!data.imageFile) {
    return mutateJson<CmsSeoSettings>("/seo", "PUT", {
      ogImageAlt: data.ogImageAlt,
      siteTitle: data.siteTitle,
      siteDescription: data.siteDescription,
    });
  }
  const csrfToken = await getCsrfToken();
  const body = new FormData();
  body.append("ogImageAlt", data.ogImageAlt);
  body.append("siteTitle", data.siteTitle);
  body.append("siteDescription", data.siteDescription);
  body.append("image", data.imageFile);
  const response = await fetch(`${cmsApiBase}/seo`, {
    method: "PUT",
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body,
  });
  return (await responseJson(response)) as CmsSeoSettings;
}

export async function resetCmsSeoImage(): Promise<CmsSeoSettings> {
  return mutateJson<CmsSeoSettings>("/seo/image", "DELETE");
}
