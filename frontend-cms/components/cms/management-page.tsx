
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUpDown,
  Ban,
  CheckCircle2,
  FileArchive,
  Check,
  ChevronLeft,
  ChevronRight,
  HandHelping,
  Layers3,
  ListFilter,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  RefreshCw,
  Search,
  Shapes,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Alert,
  Input,
  Modal,
  MultiSelect,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { useProfileState } from "@/components/layout/profile-state";
import { AdminPermissionsModal } from "./admin-permissions-modal";
import {
  cmsAssetUrl,
  createCmsAdmin,
  createCmsCategory,
  createCmsNotification,
  createCmsProduct,
  createCmsPromotion,
  createCmsSlider,
  deleteCmsAdmin,
  deleteCmsCategory,
  deleteCmsCustomer,
  deleteCmsNotification,
  deleteCmsProduct,
  deleteCmsPromotion,
  deleteCmsSlider,
  getCmsAdmins,
  getCmsCategories,
  getCmsCustomers,
  getCmsNotifications,
  getCmsProducts,
  getCmsPromotions,
  getCmsSliders,
  patchCmsAdmin,
  patchCmsCategory,
  patchCmsCustomer,
  patchCmsNotification,
  patchCmsProduct,
  patchCmsPromotion,
  patchCmsSlider,
  uploadCmsProductFile,
  uploadCmsProductCover,
  type CmsCategory,
} from "@/lib/cms-api";

type CmsRow = Record<string, string> & { id: string };

function mapProductRow(product: Awaited<ReturnType<typeof getCmsProducts>>[number]): CmsRow {
  return {
    id: String(product.id),
    apiRecord: "true",
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    category: product.categoryName || "—",
    categoryId: String(product.categoryId),
    subcategory: product.subcategoryName || "—",
    subcategoryId: String(product.subcategoryId),
    price: String(product.price),
    description: product.description,
    type: product.type,
    file: product.fileName ?? "",
    coverName: product.coverName ?? "—",
    cover: product.coverName ?? "",
    coverUrl: product.coverUrl ? cmsAssetUrl(product.coverUrl) : "",
    uploader: "—",
    status: product.isActive === false ? "Diarsipkan" : "Aktif",
  };
}

function mapCategoryRows(categories: CmsCategory[]): CmsRow[] {
  const flattened = flattenCmsCategories(categories);
  const categoryNames = new Map(flattened.map((category) => [category.id, category.name]));
  return flattened.map((category) => ({
    id: String(category.id),
    apiRecord: "true",
    name: category.name,
    slug: category.slug ?? "",
    parent:
      category.parentId === null
        ? "—"
        : categoryNames.get(category.parentId) ?? "—",
    parentId: category.parentId === null ? "" : String(category.parentId),
    iconData: category.iconUrl ? cmsAssetUrl(category.iconUrl) : "",
    status: "—",
  }));
}

function flattenCmsCategories(categories: CmsCategory[]): CmsCategory[] {
  const byId = new Map<number, CmsCategory>();
  for (const category of categories) {
    byId.set(category.id, category);
    for (const child of category.children ?? []) {
      byId.set(child.id, child);
    }
  }
  return [...byId.values()];
}
type Field = {
  key: string;
  label: string;
  type?:
    | "text"
    | "email"
    | "url"
    | "number"
    | "password"
    | "datetime-local"
    | "select"
    | "multi-select"
    | "textarea"
    | "file";
  options?: string[];
  pattern?: string;
  required?: boolean;
  accept?: string;
};
type PageConfig = {
  title: string;
  noun: string;
  columns: Array<{ key: string; label: string }>;
  fields: Field[];
  initialRows: CmsRow[];
};
type ListFilter = { key: string; label: string };
type CustomerSortKey =
  | "name"
  | "email"
  | "orderCount"
  | "paidTotal"
  | "lastOrder"
  | "status";
function isCustomerSortKey(key: string): key is CustomerSortKey {
  return (
    key === "name" ||
    key === "email" ||
    key === "orderCount" ||
    key === "paidTotal" ||
    key === "lastOrder" ||
    key === "status"
  );
}
const customerRows: CmsRow[] = [];
const notificationCustomers = customerRows.map(({ id, name }) => ({
  value: id,
  label: name,
}));
type ProductFilters = {
  category: string[];
  subcategory: string[];
  uploader: string[];
  status: string[];
  fileType: string[];
};

const emptyProductFilters: ProductFilters = {
  category: [],
  subcategory: [],
  uploader: [],
  status: [],
  fileType: [],
};
const productCurrency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const promotionCurrency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const customerDateTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function getCustomerActivity(row: CmsRow) {
  if (row.online === "true") {
    return { label: "ONLINE", detail: "AKTIF SEKARANG", online: true };
  }

  const timestamp = new Date(row.lastOrder).getTime();
  if (!Number.isFinite(timestamp)) {
    return { label: "—", detail: "", online: false };
  }

  const elapsedMinutes = Math.round(Math.abs(Date.now() - timestamp) / 60_000);
  let amount = elapsedMinutes;
  let unit: Intl.RelativeTimeFormatUnit = "minute";
  if (elapsedMinutes >= 60 * 24) {
    amount = Math.round(elapsedMinutes / (60 * 24));
    unit = "day";
  } else if (elapsedMinutes >= 60) {
    amount = Math.round(elapsedMinutes / 60);
    unit = "hour";
  }
  const direction = timestamp > Date.now() ? 1 : -1;
  const relativeTime = new Intl.RelativeTimeFormat("id-ID", {
    numeric: "always",
  }).format(direction * amount, unit);

  return {
    label: relativeTime.toLocaleUpperCase("id-ID"),
    detail: customerDateTime.format(new Date(timestamp)).toLocaleUpperCase("id-ID"),
    online: false,
  };
}

function CustomerActivityCell({ row }: { row: CmsRow }) {
  const activity = getCustomerActivity(row);
  return (
    <div className="min-w-[140px] space-y-0.5">
      <p
        className={`m-0 text-[11px] font-semibold tracking-wide ${
          activity.online ? "text-[#111111]" : "text-slate-700"
        }`}
      >
        {activity.label}
      </p>
      {activity.detail && (
        <p className="m-0 whitespace-nowrap text-[10px] tracking-wide text-slate-400">
          {activity.detail}
        </p>
      )}
    </div>
  );
}

function getDisplayValue(section: string, row: CmsRow, key: string) {
  if (section === "customers") {
    if (key === "paidTotal") {
      return productCurrency.format(Number(row.paidTotal) || 0);
    }
  }
  if (section === "notifications" && key === "recipients") {
    return getRecipientIds(row.recipients)
      .map(
        (id) =>
          notificationCustomers.find((customer) => customer.value === id)
            ?.label ?? id,
      )
      .join(", ") || "—";
  }
  if (section === "promotions") {
    if (key === "discount") {
      const discount = Number(row.discount);
      return row.discountType === "Persentase"
        ? `${discount}%`
        : promotionCurrency.format(discount);
    }
    if (key === "target") {
      if (row.scope === "Global") return "Semua";
      if (row.scope === "Kategori") return row.category || "—";
      if (row.scope === "Subkategori") return row.subcategory || "—";
      if (row.scope === "Produk") return row.product || "—";
    }
  }
  return row[key] || "—";
}

function getRecipientIds(value: string | undefined) {
  return value ? value.split("|").filter(Boolean) : [];
}

function readSquareImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") {
        reject(new Error("Gambar tidak dapat dibaca."));
        return;
      }

      const image = new Image();
      image.onload = () => {
        if (
          image.naturalWidth === 0 ||
          image.naturalWidth !== image.naturalHeight
        ) {
          reject(new Error("Gambar kategori harus berbentuk persegi (rasio 1:1)."));
          return;
        }
        resolve(dataUrl);
      };
      image.onerror = () =>
        reject(new Error("Format gambar tidak dapat dibaca."));
      image.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function getCategoryIconFile(dataUrl: string, name: string) {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) return undefined;
  return { type: match[1], data: match[2], name };
}

const adminConfig: PageConfig = {
  title: "Admin",
  noun: "admin",
  columns: [
    { key: "name", label: "Nama" },
    { key: "username", label: "Username" },
    { key: "email", label: "Email" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "name", label: "Nama", required: true },
    {
      key: "username",
      label: "Username",
      required: true,
      pattern: "[A-Za-z0-9._-]+",
    },
    { key: "password", label: "Sandi", type: "password", required: true },
  ],
  initialRows: [],
};

const customerConfig: PageConfig = {
  title: "Pelanggan",
  noun: "pelanggan",
  columns: [
    { key: "name", label: "Nama" },
    { key: "email", label: "Email" },
    { key: "orderCount", label: "Pesanan" },
    { key: "paidTotal", label: "Belanja" },
    { key: "lastOrder", label: "AKTIVITAS" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "name", label: "Nama", required: true },
    { key: "email", label: "Email", type: "email", required: true },
  ],
  initialRows: customerRows,
};

const categoryConfig: PageConfig = {
  title: "Kategori",
  noun: "kategori",
  columns: [
    { key: "name", label: "Nama" },
    { key: "icon", label: "Gambar" },
    { key: "slug", label: "Slug" },
    { key: "parent", label: "Induk" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "name", label: "Nama", required: true },
    { key: "slug", label: "Slug", pattern: "[a-z0-9]+(?:-[a-z0-9]+)*", required: true },
    { key: "parent", label: "Induk", type: "select" },
    { key: "status", label: "Status", type: "select", options: ["Aktif", "Nonaktif"], required: true },
    { key: "icon", label: "Gambar", type: "file", required: true, accept: "image/*" },
  ],
  initialRows: [],
};

const sliderConfig: PageConfig = {
  title: "Slider",
  noun: "slider",
  columns: [
    { key: "title", label: "Judul" },
    { key: "image", label: "Gambar" },
    { key: "order", label: "Urutan" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "title", label: "Alternatif", required: true },
    { key: "image", label: "Gambar", type: "file", required: true, accept: "image/*" },
    { key: "order", label: "Urutan", type: "number", required: true },
    { key: "status", label: "Status", type: "select", options: ["Aktif", "Nonaktif"], required: true },
  ],
  initialRows: [],
};

const productConfig: PageConfig = {
  title: "Produk",
  noun: "produk",
  columns: [
    { key: "name", label: "Nama" },
    { key: "sku", label: "SKU" },
    { key: "category", label: "Kategori" },
    { key: "uploader", label: "Pengunggah" },
    { key: "price", label: "Harga" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "name", label: "Nama", required: true },
    { key: "slug", label: "Slug", pattern: "[a-z0-9]+(?:-[a-z0-9]+)*", required: true },
    { key: "sku", label: "SKU", required: true },
    { key: "category", label: "Kategori", type: "select", options: ["Digital", "Layanan", "Produk"], required: true },
    { key: "subcategory", label: "Subkategori", type: "select", options: ["Kelas", "E-book", "Konsultasi"], required: true },
    { key: "price", label: "Harga", type: "number", required: true },
    { key: "description", label: "Deskripsi", type: "textarea", required: true },
    {
      key: "file",
      label: "File",
      type: "file",
      required: true,
      accept:
        ".zip,.rar,application/zip,application/vnd.rar,application/x-rar-compressed",
    },
    {
      key: "cover",
      label: "Foto sampul",
      type: "file",
      required: true,
      accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    },
    { key: "status", label: "Status", type: "select", options: ["Aktif", "Nonaktif"], required: true },
  ],
  initialRows: [],
};

const promotionConfig: PageConfig = {
  title: "Promosi",
  noun: "promosi",
  columns: [],
  fields: [
    { key: "name", label: "Nama", required: true },
    { key: "code", label: "Kode", required: true },
    {
      key: "scope",
      label: "Cakupan",
      type: "select",
      options: ["Global", "Kategori", "Subkategori", "Produk"],
      required: true,
    },
    {
      key: "category",
      label: "Kategori",
      type: "select",
      options: productConfig.fields.find((field) => field.key === "category")
        ?.options,
      required: true,
    },
    {
      key: "subcategory",
      label: "Subkategori",
      type: "select",
      required: true,
    },
    {
      key: "product",
      label: "Produk",
      type: "select",
      options: productConfig.initialRows.map((row) => row.name),
      required: true,
    },
    { key: "discountType", label: "Jenis", type: "select", options: ["Persentase", "Nominal"], required: true },
    { key: "discount", label: "Nilai", type: "number", required: true },
    { key: "status", label: "Status", type: "select", options: ["Aktif", "Nonaktif"], required: true },
  ],
  initialRows: [],
};

const notificationConfig: PageConfig = {
  title: "Notifikasi",
  noun: "notifikasi",
  columns: [
    { key: "title", label: "Judul" },
    { key: "type", label: "Jenis" },
    { key: "recipients", label: "Penerima" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "title", label: "Judul", required: true },
    { key: "type", label: "Jenis", type: "select", options: ["Informasi", "Promosi", "Peringatan"], required: true },
    { key: "message", label: "Pesan", type: "textarea", required: true },
    { key: "link", label: "Tautan", type: "url" },
    { key: "linkLabel", label: "Tombol" },
    { key: "recipients", label: "Penerima", type: "multi-select", required: true },
    { key: "status", label: "Status", type: "select", options: ["Aktif", "Nonaktif"], required: true },
  ],
  initialRows: [],
};

const configs: Record<string, PageConfig> = {
  admins: adminConfig,
  customers: customerConfig,
  categories: categoryConfig,
  sliders: sliderConfig,
  products: productConfig,
  promotions: promotionConfig,
  notifications: notificationConfig,
};

const listFiltersBySection: Record<string, ListFilter[]> = {
  customers: [
    { key: "online", label: "Aktivitas" },
    { key: "status", label: "Status" },
  ],
  admins: [
    { key: "status", label: "Status" },
  ],
  sliders: [{ key: "status", label: "Status" }],
  categories: [{ key: "status", label: "Status" }],
  promotions: [
    { key: "status", label: "Status" },
    { key: "scope", label: "Cakupan" },
  ],
  notifications: [
    { key: "status", label: "Status" },
    { key: "type", label: "Jenis" },
    { key: "recipients", label: "Penerima" },
  ],
};

function statusVariant(status: string) {
  if (["Aktif", "Terkirim", "Selesai"].includes(status)) return "success";
  if (["Nonaktif", "Draft"].includes(status)) return "neutral";
  return "warning";
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function getFieldOptions(field: Field, values: Record<string, string>) {
  if (field.key === "category" && values.scope === "Subkategori") {
    return (field.options ?? []).filter(
      (category) => getProductSubcategoryOptions(category).length > 0,
    );
  }
  if (field.key !== "subcategory") return field.options ?? [];
  if (values.category === "Digital") return ["E-book", "Template"];
  if (values.category === "Layanan") return ["Kelas", "Konsultasi"];
  return [];
}

function getProductSubcategoryOptions(category: string) {
  if (category === "Digital") return ["E-book", "Template"];
  if (category === "Layanan") return ["Kelas", "Konsultasi"];
  return [];
}

function ManagementPage({ section }: { section: string }) {
  const config = configs[section];
  const { profile } = useProfileState();
  const [rows, setRows] = useState(config.initialRows);
  const [apiLoading, setApiLoading] = useState(
    section === "products" || section === "categories",
  );
  const [apiError, setApiError] = useState("");
  const [apiMutationError, setApiMutationError] = useState("");
  const [apiMutationNotice, setApiMutationNotice] = useState("");
  const [apiMutationLoading, setApiMutationLoading] = useState(false);
  const [categoryOptionsError, setCategoryOptionsError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [query, setQuery] = useState("");
  const [customerSortKey, setCustomerSortKey] =
    useState<CustomerSortKey>("name");
  const [customerSortDescending, setCustomerSortDescending] = useState(false);
  const [customerPage, setCustomerPage] = useState(1);
  const [customerPageSize, setCustomerPageSize] = useState(10);
  const [adminPage, setAdminPage] = useState(1);
  const [adminPageSize, setAdminPageSize] = useState(10);
  const [listPage, setListPage] = useState(1);
  const [categoryType, setCategoryType] = useState<"parent" | "child">("parent");
  const [categoryImagePreview, setCategoryImagePreview] = useState("");
  const [categoryImageError, setCategoryImageError] = useState("");
  const [productFile, setProductFile] = useState<File | null>(null);
  const [productCoverFile, setProductCoverFile] = useState<File | null>(null);
  const [sliderImageFile, setSliderImageFile] = useState<File | null>(null);
  const [productCoverError, setProductCoverError] = useState("");
  const [catalogCategories, setCatalogCategories] = useState<CmsCategory[]>([]);
  const [notificationRecipientOptions, setNotificationRecipientOptions] = useState<Array<{ value: string; label: string }>>([]);
  const categoryImageRequest = useRef(0);
  const [listFilters, setListFilters] = useState<Record<string, string[]>>({});
  const [draftCustomerFilters, setDraftCustomerFilters] = useState<
    Record<string, string[]>
  >({});
  const [draftAdminFilters, setDraftAdminFilters] = useState<
    Record<string, string[]>
  >({});
  const [draftNotificationFilters, setDraftNotificationFilters] = useState<
    Record<string, string[]>
  >({});
  const [draftManagementFilters, setDraftManagementFilters] = useState<
    Record<string, string[]>
  >({});
  const [productFilters, setProductFilters] =
    useState<ProductFilters>(emptyProductFilters);
  const [draftProductFilters, setDraftProductFilters] =
    useState<ProductFilters>(emptyProductFilters);
  const [productPage, setProductPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [modalOpen, setModalOpen] = useState(false);
  const [notificationFilterOpen, setNotificationFilterOpen] = useState(false);
  const [productFilterOpen, setProductFilterOpen] = useState(false);
  const [customerFilterOpen, setCustomerFilterOpen] = useState(false);
  const [adminFilterOpen, setAdminFilterOpen] = useState(false);
  const [managementFilterOpen, setManagementFilterOpen] = useState(false);
  const [promotionTab, setPromotionTab] = useState<"discount" | "voucher">(
    "discount",
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [editing, setEditing] = useState<CmsRow | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [permissionTarget, setPermissionTarget] = useState<{
    id: string;
    name: string;
    allowPermissions: string[];
    denyPermissions: string[];
  } | null>(null);
  const isProducts = section === "products";
  const isCustomers = section === "customers";
  const isAdmins = section === "admins";
  const adminUsername = (formValues.username ?? "").trim().toLowerCase();
  const adminUsernameFormatValid = /^[a-z0-9._-]+$/.test(adminUsername);
  const adminUsernameAvailable = !rows.some(
    (row) =>
      row.id !== editing?.id &&
      row.username?.toLowerCase() === adminUsername,
  );
  const canUseAdminUsername =
    adminUsernameFormatValid && adminUsernameAvailable;
  const isCategories = section === "categories";
  const isNotifications = section === "notifications";
  const isSliders = section === "sliders";
  const isPromotions = section === "promotions";
  const isStatusList =
    isNotifications || isSliders || isPromotions || isCategories;
  useEffect(() => {
    const controller = new AbortController();
    async function loadRows() {
      setApiLoading(true);
      setApiError("");
      try {
        let apiRows: CmsRow[] = [];
        if (isProducts) {
          const [productsResult, categoriesResult] = await Promise.allSettled([
            getCmsProducts(controller.signal),
            getCmsCategories(controller.signal),
          ]);
          if (categoriesResult.status === "fulfilled") {
            setCatalogCategories(flattenCmsCategories(categoriesResult.value));
            setCategoryOptionsError("");
          } else {
            setCatalogCategories([]);
            setCategoryOptionsError(
              categoriesResult.reason instanceof Error
                ? categoriesResult.reason.message
                : "Daftar kategori produk tidak dapat dimuat.",
            );
          }
          if (productsResult.status === "rejected") throw productsResult.reason;
          apiRows = productsResult.value.map(mapProductRow);
        } else if (isCategories) {
          const categories = await getCmsCategories(controller.signal);
          setCatalogCategories(flattenCmsCategories(categories));
          setCategoryOptionsError("");
          apiRows = mapCategoryRows(categories);
        } else if (isSliders) {
          const sliders = await getCmsSliders(controller.signal);
          apiRows = sliders.map((s) => ({
            id: String(s.id),
            apiRecord: "true",
            title: s.altText,
            image: s.imageUrl.split("/").pop() || s.altText,
            iconData: cmsAssetUrl(s.imageUrl),
            order: String(s.sortOrder),
            status: s.isActive ? "Aktif" : "Nonaktif",
          }));
        } else if (isAdmins) {
          const admins = await getCmsAdmins(controller.signal);
          apiRows = admins.map((a) => ({
            id: String(a.id),
            apiRecord: "true",
            name: a.name,
            username: a.username,
            email: a.email,
            role: a.role === "OWNER" ? "Owner" : "Admin",
            ownerLocked: a.isOwnerLocked || a.role === "OWNER" ? "true" : "false",
            allowPermissions: JSON.stringify(a.allowPermissions ?? []),
            denyPermissions: JSON.stringify(a.denyPermissions ?? []),
            status: a.isActive ? "Aktif" : "Nonaktif",
          }));
        } else if (isCustomers) {
          const customers = await getCmsCustomers(controller.signal);
          apiRows = customers.map((c) => ({
            id: String(c.id),
            apiRecord: "true",
            name: c.name,
            email: c.email,
            orderCount: String(c.orderCount),
            paidTotal: String(c.paidTotal),
            lastOrder: c.lastOrder,
            online: "false",
            status: c.isActive ? "Aktif" : "Nonaktif",
          }));
        } else if (isPromotions) {
          const promotions = await getCmsPromotions(controller.signal);
          apiRows = promotions.map((p) => ({
            id: String(p.id),
            apiRecord: "true",
            name: p.name,
            kind: p.kind,
            code: p.code,
            scope: p.scope,
            category: p.scope === "Kategori" ? p.targetName : "",
            subcategory: p.scope === "Subkategori" ? p.targetName : "",
            product: p.scope === "Produk" ? p.targetName : "",
            discountType: p.discountType,
            discount: String(p.discountValue),
            status: p.isActive ? "Aktif" : "Nonaktif",
          }));
        } else if (isNotifications) {
          const [notifications, customers] = await Promise.all([
            getCmsNotifications(controller.signal),
            getCmsCustomers(controller.signal, "options").catch(() => []),
          ]);
          setNotificationRecipientOptions(
            customers.map((c) => ({ value: String(c.id), label: c.name })),
          );
          apiRows = notifications.map((n) => ({
            id: String(n.id),
            apiRecord: "true",
            title: n.title,
            message: n.message,
            type: n.type,
            link: n.link,
            linkLabel: n.linkLabel,
            recipients: n.recipients.join("|"),
            status: n.isActive ? "Aktif" : "Nonaktif",
          }));
        } else {
          return;
        }
        setRows(apiRows);
        setSelected([]);
      } catch (error) {
        if (controller.signal.aborted) return;
        setApiError(
          error instanceof Error
            ? error.message
            : "Data CMS tidak dapat dimuat.",
        );
      } finally {
        if (!controller.signal.aborted) setApiLoading(false);
      }
    }

    void loadRows();
    return () => controller.abort();
  }, [isAdmins, isCategories, isCustomers, isNotifications, isProducts, isPromotions, isSliders, reloadCount]);

  const statusRecordLabel = isNotifications
    ? "notifikasi"
    : isSliders
      ? "slider"
      : isPromotions
        ? "promosi"
        : "kategori";
  const promotionKind = promotionTab === "discount" ? "Diskon" : "Voucher";
  const visibleFields = config.fields.filter((field) => {
    if (
      (isProducts || isCategories) &&
      field.key === "status"
    ) {
      return false;
    }
    if (isCategories && field.key === "parent") return categoryType === "child";
    if (!isPromotions) return true;
    if (field.key === "code") return promotionTab === "voucher";
    if (field.key === "category") {
      return formValues.scope === "Kategori" || formValues.scope === "Subkategori";
    }
    if (field.key === "subcategory") return formValues.scope === "Subkategori";
    if (field.key === "product") return formValues.scope === "Produk";
    return true;
  });
  const visibleColumns = isPromotions
    ? [
        { key: "name", label: "Nama" },
        ...(promotionTab === "voucher"
          ? [{ key: "code", label: "Kode" }]
          : []),
        { key: "scope", label: "Cakupan" },
        { key: "target", label: "Target" },
        { key: "discount", label: "Potongan" },
        { key: "status", label: "Status" },
      ]
    : config.columns;
  const listFilterDefinitions = useMemo(
    () => listFiltersBySection[section] ?? [],
    [section],
  );
  const parentCategoryOptions = rows
    .filter((row) => row.parent === "—")
    .map((row) => row.name);
  const productCategoryOptions = catalogCategories.filter(
    (category) =>
      category.parentId === null &&
      catalogCategories.some((child) => child.parentId === category.id),
  );
  const selectedProductCategoryOptions = productCategoryOptions.filter(
    (category) => category.name === formValues.category,
  );
  const selectedProductCategory =
    selectedProductCategoryOptions.length === 1
      ? selectedProductCategoryOptions[0]
      : null;
  const productSubcategoryOptions = selectedProductCategory
    ? catalogCategories.filter(
        (category) => category.parentId === selectedProductCategory.id,
      )
    : [];
  const productCategories = [
    ...new Set(rows.map((row) => row.category).filter((value) => value && value !== "—")),
  ].sort((left, right) => left.localeCompare(right));
  const productSubcategories = [
    ...new Set(rows.map((row) => row.subcategory).filter((value) => value && value !== "—")),
  ].sort((left, right) => left.localeCompare(right));
  const activeNotificationFilterCount = listFilterDefinitions.filter(
    ({ key }) => (listFilters[key]?.length ?? 0) > 0,
  ).length;
  const activeCustomerFilterCount = listFilterDefinitions.filter(
    ({ key }) => (listFilters[key]?.length ?? 0) > 0,
  ).length;
  const activeAdminFilterCount = listFilterDefinitions.filter(
    ({ key }) => (listFilters[key]?.length ?? 0) > 0,
  ).length;
  const activeManagementFilterCount = listFilterDefinitions.filter(
    ({ key }) => (listFilters[key]?.length ?? 0) > 0,
  ).length;
  const hasActiveDraftCustomerFilters = listFilterDefinitions.some(
    ({ key }) => (draftCustomerFilters[key]?.length ?? 0) > 0,
  );
  const hasActiveDraftAdminFilters = listFilterDefinitions.some(
    ({ key }) => (draftAdminFilters[key]?.length ?? 0) > 0,
  );
  const hasActiveDraftNotificationFilters = listFilterDefinitions.some(
    ({ key }) => (draftNotificationFilters[key]?.length ?? 0) > 0,
  );
  const hasActiveDraftManagementFilters = listFilterDefinitions.some(
    ({ key }) => (draftManagementFilters[key]?.length ?? 0) > 0,
  );
  const activeProductFilterCount = [
    productFilters.category.length > 0,
    productFilters.subcategory.length > 0,
    productFilters.uploader.length > 0,
    productFilters.status.length > 0,
    productFilters.fileType.length > 0,
  ].filter(Boolean).length;
  const activeToolbarFilterCount = isProducts
    ? activeProductFilterCount
    : isCustomers
      ? activeCustomerFilterCount
      : isAdmins
        ? activeAdminFilterCount
        : isNotifications
          ? activeNotificationFilterCount
          : activeManagementFilterCount;
  const hasActiveDraftProductFilters =
    draftProductFilters.category.length > 0 ||
    draftProductFilters.subcategory.length > 0 ||
    draftProductFilters.uploader.length > 0 ||
    draftProductFilters.status.length > 0 ||
    draftProductFilters.fileType.length > 0;

  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        const matchesQuery = Object.entries(row)
          .filter(([key]) => key !== "iconData")
          .map(([, value]) => value)
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase());
        const fileExtension = row.file?.split(".").pop()?.toLowerCase() ?? "";
        const matchesProductFilters =
          !isProducts ||
          ((productFilters.category.length === 0 ||
            productFilters.category.includes(row.category)) &&
            (productFilters.subcategory.length === 0 ||
              productFilters.subcategory.includes(row.subcategory)) &&
            (productFilters.uploader.length === 0 ||
              productFilters.uploader.includes(row.uploader)) &&
            (productFilters.status.length === 0 ||
              productFilters.status.includes(row.status)) &&
            (productFilters.fileType.length === 0 ||
              productFilters.fileType.includes(fileExtension)));
        const matchesCategoryType =
          !isCategories ||
          categoryType === (row.parent === "—" ? "parent" : "child");
        const matchesPromotionTab =
          !isPromotions || row.kind === promotionKind;
        const matchesListFilters = listFilterDefinitions.every(({ key }) => {
          const selectedValues = listFilters[key] ?? [];
          if (selectedValues.length === 0) return true;
          if (isNotifications && key === "recipients") {
            return getRecipientIds(row.recipients).some((id) =>
              selectedValues.includes(id),
            );
          }
          return selectedValues.includes(row[key]);
        });
        return (
          matchesQuery &&
          matchesProductFilters &&
          matchesCategoryType &&
          matchesPromotionTab &&
          matchesListFilters
        );
      }),
    [
      categoryType,
      isCategories,
      isNotifications,
      isProducts,
      isPromotions,
      listFilterDefinitions,
      listFilters,
      promotionKind,
      productFilters,
      query,
      rows,
    ],
  );
  const productPageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const customerPageCount = Math.max(
    1,
    Math.ceil(filteredRows.length / customerPageSize),
  );
  const currentCustomerPage = Math.min(customerPage, customerPageCount);
  const adminPageCount = Math.max(1, Math.ceil(filteredRows.length / adminPageSize));
  const currentAdminPage = Math.min(adminPage, adminPageCount);
  const listPageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentListPage = Math.min(listPage, listPageCount);
  const visibleRows = isProducts
    ? filteredRows.slice((productPage - 1) * pageSize, productPage * pageSize)
    : isCustomers
      ? [...filteredRows].sort((left, right) => {
          const comparison =
            customerSortKey === "orderCount" || customerSortKey === "paidTotal"
              ? Number(left[customerSortKey]) - Number(right[customerSortKey])
              : String(left[customerSortKey] ?? "").localeCompare(
                  String(right[customerSortKey] ?? ""),
                );
          return customerSortDescending ? -comparison : comparison;
        }).slice(
          (currentCustomerPage - 1) * customerPageSize,
          currentCustomerPage * customerPageSize,
        )
      : isAdmins
        ? filteredRows.slice(
            (currentAdminPage - 1) * adminPageSize,
            currentAdminPage * adminPageSize,
          )
        : isNotifications || isSliders || isPromotions || isCategories
          ? filteredRows.slice(
              (currentListPage - 1) * pageSize,
              currentListPage * pageSize,
            )
        : filteredRows;
  const activeProductCount = rows.filter((row) => row.status === "Aktif").length;
  const inactiveProductCount = rows.filter((row) => row.status === "Nonaktif").length;
  const hasProductStatus = rows.some(
    (row) => row.status !== "—" && Boolean(row.status),
  );
  const productCategoryCount = new Set(rows.map((row) => row.category).filter(Boolean)).size;
  const selectedActiveProducts = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Aktif",
  ).length;
  const selectedInactiveProducts = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Nonaktif",
  ).length;
  const selectedActiveCustomers = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Aktif",
  ).length;
  const selectedInactiveCustomers = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Nonaktif",
  ).length;
  const selectedActiveAdmins = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Aktif",
  ).length;
  const selectedInactiveAdmins = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Nonaktif",
  ).length;
  const selectedActiveStatusRows = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Aktif",
  ).length;
  const selectedInactiveStatusRows = rows.filter(
    (row) => selected.includes(row.id) && row.status === "Nonaktif",
  ).length;
  const deletingApiProduct =
    isProducts &&
    rows.some(
      (row) => row.id === deleteId && row.apiRecord === "true",
    );

  function startCreate() {
    setProductPage(1);
    setListPage(1);
    setProductFile(null);
    setProductCoverFile(null);
    setProductCoverError("");
    categoryImageRequest.current += 1;
    setCategoryImagePreview("");
    setCategoryImageError("");
    setEditing(null);
    const values = Object.fromEntries(
      config.fields.map((field) => [field.key, ""]),
    );
    if (isCategories) {
      values.parent = categoryType === "parent" ? "—" : "";
    }
    if (isPromotions) values.kind = promotionKind;
    setFormValues(values);
    setFormError("");
    setModalOpen(true);
  }

  function sortCustomers(key: CustomerSortKey) {
    setCustomerPage(1);
    if (customerSortKey === key) {
      setCustomerSortDescending((current) => !current);
    } else {
      setCustomerSortKey(key);
      setCustomerSortDescending(false);
    }
  }

  function startEdit(row: CmsRow) {
    setProductFile(null);
    setProductCoverFile(null);
    setProductCoverError("");
    categoryImageRequest.current += 1;
    setCategoryImagePreview(row.iconData ?? "");
    setCategoryImageError("");
    if (isCategories) {
      setCategoryType(row.parent === "—" ? "parent" : "child");
    }
    if (isPromotions) {
      setPromotionTab(row.kind === "Voucher" ? "voucher" : "discount");
    }
    setEditing(row);
    setFormValues({ ...row });
    setFormError("");
    setModalOpen(true);
  }

  function toggleCustomerStatus(id: string) {
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? {
              ...row,
              status: row.status === "Aktif" ? "Nonaktif" : "Aktif",
            }
          : row,
      ),
    );
  }

  function toggleAdminStatus(id: string) {
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? {
              ...row,
              status: row.status === "Aktif" ? "Nonaktif" : "Aktif",
            }
          : row,
      ),
    );
  }

  function toggleVisibleCustomerSelection(checked: boolean) {
    setSelected((current) =>
      checked
        ? [...new Set([...current, ...visibleRows.map((row) => row.id)])]
        : current.filter((id) => !visibleRows.some((row) => row.id === id)),
    );
  }

  function toggleVisibleAdminSelection(checked: boolean) {
    setSelected((current) =>
      checked
        ? [...new Set([...current, ...visibleRows.map((row) => row.id)])]
        : current.filter((id) => !visibleRows.some((row) => row.id === id)),
    );
  }

  function toggleVisibleStatusSelection(checked: boolean) {
    setSelected((current) =>
      checked
        ? [...new Set([...current, ...visibleRows.map((row) => row.id)])]
        : current.filter((id) => !visibleRows.some((row) => row.id === id)),
    );
  }

  async function applyBulkStatus(status: "Aktif" | "Nonaktif") {
    const ids = [...selected];
    if (ids.length === 0) return;
    const isActive = status === "Aktif";
    setApiMutationError("");
    try {
      for (const id of ids) {
        if (isCustomers) await patchCmsCustomer(id, { isActive });
        else if (isAdmins) await patchCmsAdmin(id, { isActive });
        else if (isSliders) await patchCmsSlider(id, { isActive });
        else if (isPromotions) await patchCmsPromotion(id, { isActive });
        else if (isNotifications) await patchCmsNotification(id, { isActive });
      }
      setRows((current) =>
        current.map((row) => (ids.includes(row.id) ? { ...row, status } : row)),
      );
      setSelected([]);
    } catch (error) {
      setApiMutationError(
        error instanceof Error ? error.message : "Status gagal diperbarui.",
      );
    }
  }

  function setSelectedCustomerStatus(status: "Aktif" | "Nonaktif") {
    void applyBulkStatus(status);
  }

  function setSelectedAdminStatus(status: "Aktif" | "Nonaktif") {
    void applyBulkStatus(status);
  }

  function setSelectedProductStatus(status: "Aktif" | "Nonaktif") {
    setRows((current) =>
      current.map((row) =>
        selected.includes(row.id) ? { ...row, status } : row,
      ),
    );
    setSelected([]);
  }

  function setSelectedStatusList(status: "Aktif" | "Nonaktif") {
    void applyBulkStatus(status);
  }

  function setSelectedManagementStatus(status: "Aktif" | "Nonaktif") {
    void applyBulkStatus(status);
  }

  async function saveRow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = { ...formValues };
    if (isProducts) values.uploader = profile.name;
    if (isCategories) {
      const selectedParent = formValues.parent?.trim() ?? "";
      if (
        categoryType === "child" &&
        !parentCategoryOptions.includes(selectedParent)
      ) {
        setFormError("Pilih kategori induk terlebih dahulu.");
        return;
      }
      values.parent = categoryType === "parent" ? "—" : selectedParent;
    }
    if (isCategories && categoryImageError) return;
    if (isCategories && !editing && !categoryImagePreview) {
      setFormError("Unggah gambar kategori berbentuk persegi (rasio 1:1).");
      return;
    }
    if (isCategories && categoryImagePreview) {
      values.iconData = categoryImagePreview;
    }
    if (isAdmins) {
      const username = formValues.username.trim().toLowerCase();
      if (!/^[a-z0-9._-]+$/.test(username)) {
        setFormError(
          "Username hanya boleh berisi huruf, angka, titik, garis bawah, dan tanda hubung.",
        );
        return;
      }
      if (
        rows.some(
          (row) =>
            row.id !== editing?.id &&
            row.username?.toLowerCase() === username,
        )
      ) {
        setFormError("Username sudah digunakan.");
        return;
      }
      values.username = username;
      values.email = `${username}@diginala.com`;
      values.role = "Admin";
      if (!editing) values.status = "Aktif";
    }
    if (isNotifications && getRecipientIds(formValues.recipients).length === 0) {
      setFormError("Pilih minimal satu customer.");
      return;
    }
    if (isPromotions) {
      const kind = formValues.kind || promotionKind;
      const code = formValues.code?.trim().toUpperCase() ?? "";
      if (
        kind === "Voucher" &&
        rows.some(
          (row) =>
            row.kind === "Voucher" &&
            row.id !== editing?.id &&
            row.code?.trim().toUpperCase() === code,
        )
      ) {
        setFormError("Kode voucher sudah digunakan.");
        return;
      }

      values.kind = kind;
      if (kind === "Voucher") {
        values.code = code;
      } else {
        delete values.code;
      }
      if (values.scope !== "Kategori" && values.scope !== "Subkategori") {
        delete values.category;
      }
      if (values.scope !== "Subkategori") delete values.subcategory;
      if (values.scope !== "Produk") delete values.product;
    }

    if (isProducts && (!editing || editing.apiRecord === "true")) {
      if (productCoverError) {
        setFormError(productCoverError);
        return;
      }
      const price = Number(formValues.price);
      if (!Number.isSafeInteger(price) || price < 0) {
        setFormError("Harga harus berupa bilangan bulat Rupiah.");
        return;
      }

      let categoryId: number;
      let subcategoryId: number;
      if (editing) {
        categoryId = Number(editing.categoryId);
        subcategoryId = Number(editing.subcategoryId);
      } else {
        const categoryMatches = productCategoryOptions.filter(
          (category) => category.name === formValues.category,
        );
        if (categoryMatches.length !== 1) {
          setFormError(
            categoryMatches.length === 0
              ? "Pilih kategori yang tersedia."
              : "Nama kategori tidak unik; pilihannya tidak dapat dipetakan dengan aman.",
          );
          return;
        }
        categoryId = categoryMatches[0].id;
        const subcategoryMatches = catalogCategories.filter(
          (category) =>
            category.parentId === categoryId &&
            category.name === formValues.subcategory,
        );
        if (subcategoryMatches.length !== 1) {
          setFormError(
            subcategoryMatches.length === 0
              ? "Pilih subkategori di bawah kategori yang dipilih."
              : "Nama subkategori tidak unik; pilihannya tidak dapat dipetakan dengan aman.",
          );
          return;
        }
        subcategoryId = subcategoryMatches[0].id;
      }

      if (
        !Number.isSafeInteger(categoryId) ||
        categoryId < 1 ||
        !Number.isSafeInteger(subcategoryId) ||
        subcategoryId < 1
      ) {
        setFormError("Kategori produk tidak valid. Muat ulang data produk.");
        return;
      }
      if ((!editing || !editing.file) && !productFile) {
        setFormError("Pilih file produk .zip atau .rar.");
        return;
      }
      if (productFile && !/\.(?:zip|rar)$/i.test(productFile.name)) {
        setFormError("File produk harus berformat .zip atau .rar.");
        return;
      }
      if ((!editing || !editing.cover) && !productCoverFile) {
        setFormError("Pilih foto sampul produk.");
        return;
      }
      if (
        productCoverFile &&
        !["image/jpeg", "image/png", "image/webp"].includes(
          productCoverFile.type,
        )
      ) {
        setFormError("Foto sampul harus JPEG, PNG, atau WebP.");
        return;
      }

      setApiMutationError("");
      setApiMutationLoading(true);
      setFormError("");
      try {
        const productPayload = {
          name: formValues.name.trim(),
          slug: formValues.slug.trim(),
          sku: formValues.sku.trim(),
          description: formValues.description.trim(),
          price,
          categoryId,
          subcategoryId,
        };
        if (editing) {
          if (productFile) await uploadCmsProductFile(editing.id, productFile);
          if (productCoverFile) {
            await uploadCmsProductCover(editing.id, productCoverFile);
          }
          await patchCmsProduct(editing.id, {
            ...productPayload,
            type: editing.type || "REUSABLE",
          });
        } else {
          if (!productFile || !productCoverFile) {
            throw new Error("File produk dan foto sampul wajib dipilih.");
          }
          await createCmsProduct(
            productPayload,
            productFile,
            productCoverFile,
          );
        }
        setModalOpen(false);
        setProductFile(null);
        setProductCoverFile(null);
        setReloadCount((current) => current + 1);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Produk tidak dapat disimpan.";
        setFormError(message);
        setApiMutationError(message);
        setReloadCount((current) => current + 1);
      } finally {
        setApiMutationLoading(false);
      }
      return;
    }

    if (isCategories) {
      const iconFile = getCategoryIconFile(
        categoryImagePreview,
        formValues.icon || "category-icon",
      );
      const categoryPayload = {
        name: formValues.name.trim(),
        ...(formValues.slug.trim()
          ? { slug: formValues.slug.trim() }
          : {}),
        ...(iconFile ? { iconFile } : {}),
      };

      setApiMutationError("");
      setApiMutationLoading(true);
      setFormError("");
      try {
        if (editing) {
          await patchCmsCategory(editing.id, categoryPayload);
        } else {
          const parentId =
            categoryType === "parent"
              ? null
              : Number(
                  rows.find(
                    (row) =>
                      row.parent === "—" && row.name === formValues.parent,
                  )?.id,
                );
          if (
            categoryType === "child" &&
            (parentId === null ||
              !Number.isSafeInteger(parentId) ||
              parentId < 1)
          ) {
            throw new Error("Kategori induk tidak ditemukan. Muat ulang daftar.");
          }
          if (!categoryPayload.slug) {
            throw new Error("Slug kategori wajib diisi.");
          }
          if (!iconFile) {
            throw new Error("Unggah ikon kategori SVG, JPG, PNG, atau WebP.");
          }
          await createCmsCategory({
            ...categoryPayload,
            slug: categoryPayload.slug,
            parentId,
            iconFile,
          });
        }
        setModalOpen(false);
        setReloadCount((current) => current + 1);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Kategori tidak dapat disimpan.";
        setFormError(message);
        setApiMutationError(message);
      } finally {
        setApiMutationLoading(false);
      }
      return;
    }

    if (isSliders || isAdmins || isCustomers || isPromotions || isNotifications) {
      setApiMutationError("");
      setApiMutationLoading(true);
      setFormError("");
      try {
        if (isSliders) {
          const altText = (values.title || "").trim();
          const sortOrder = Number(values.order) || 0;
          const isActive = (values.status || "Aktif") === "Aktif";
          if (editing) {
            await patchCmsSlider(editing.id, { altText, sortOrder, isActive });
          } else {
            if (!sliderImageFile) throw new Error("Pilih berkas gambar slider.");
            await createCmsSlider(sliderImageFile, altText, sortOrder);
          }
          setSliderImageFile(null);
        } else if (isAdmins) {
          if (editing) {
            await patchCmsAdmin(editing.id, {
              name: values.name.trim(),
              password: formValues.password || undefined,
              isActive: (values.status || "Aktif") === "Aktif",
            });
          } else {
            await createCmsAdmin({
              name: values.name.trim(),
              username: values.username.trim().toLowerCase(),
              password: formValues.password || "",
            });
          }
        } else if (isCustomers && editing) {
          await patchCmsCustomer(editing.id, {
            name: values.name.trim(),
            isActive: (values.status || "Aktif") === "Aktif",
          });
        } else if (isPromotions) {
          const scope = values.scope || "Global";
          const targetName =
            scope === "Kategori"
              ? values.category || ""
              : scope === "Subkategori"
                ? values.subcategory || ""
                : scope === "Produk"
                  ? values.product || ""
                  : "";
          const payload = {
            name: values.name.trim(),
            kind: values.kind || promotionKind,
            code: values.code?.trim().toUpperCase(),
            scope,
            targetName,
            discountType: values.discountType || "Persentase",
            discountValue: Number(values.discount),
            isActive: (values.status || "Aktif") === "Aktif",
          };
          if (editing) await patchCmsPromotion(editing.id, payload);
          else await createCmsPromotion(payload);
        } else if (isNotifications) {
          const payload = {
            title: values.title.trim(),
            message: values.message.trim(),
            type: values.type || "Informasi",
            link: values.link || "",
            linkLabel: values.linkLabel || "",
            recipients: getRecipientIds(values.recipients),
            isActive: (values.status || "Aktif") === "Aktif",
          };
          if (editing) await patchCmsNotification(editing.id, payload);
          else await createCmsNotification(payload);
        }
        setModalOpen(false);
        setListPage(1);
        setReloadCount((current) => current + 1);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Data tidak dapat disimpan.";
        setFormError(message);
        setApiMutationError(message);
      } finally {
        setApiMutationLoading(false);
      }
      return;
    }

    const rowValues = Object.fromEntries(
      Object.entries(values).filter(([key]) => key !== "password"),
    );
    if (editing) {
      setRows((current) =>
        current.map((row) => (row.id === editing.id ? { ...row, ...rowValues } : row)),
      );
    } else {
      setRows((current) => [{ id: createId(), ...rowValues }, ...current]);
    }
    setListPage(1);
    setFormError("");
    setModalOpen(false);
  }

  async function deleteRow() {
    if (!deleteId) return;
    const row = rows.find((item) => item.id === deleteId);
    if (
      row &&
      (isCategories ||
        (isProducts && row.apiRecord === "true") ||
        isSliders ||
        isAdmins ||
        isCustomers ||
        isPromotions ||
        isNotifications)
    ) {
      setApiMutationError("");
      setApiMutationNotice("");
      setApiMutationLoading(true);
      try {
        if (isCategories) await deleteCmsCategory(deleteId);
        else if (isProducts) {
          const result = await deleteCmsProduct(deleteId);
          if (result.archived) {
            setApiMutationNotice(
              `Produk "${row.name}" diarsipkan karena sudah terkait pesanan pembeli agar tautan unduhan tetap aktif.`,
            );
          }
        }
        else if (isSliders) await deleteCmsSlider(deleteId);
        else if (isAdmins) await deleteCmsAdmin(deleteId);
        else if (isCustomers) await deleteCmsCustomer(deleteId);
        else if (isPromotions) await deleteCmsPromotion(deleteId);
        else if (isNotifications) await deleteCmsNotification(deleteId);
        setSelected((current) => current.filter((id) => id !== deleteId));
        setDeleteId(null);
        setReloadCount((current) => current + 1);
      } catch (error) {
        setApiMutationError(
          error instanceof Error ? error.message : "Data tidak dapat dihapus.",
        );
      } finally {
        setApiMutationLoading(false);
      }
      return;
    }

    setRows((current) => current.filter((row) => row.id !== deleteId));
    setSelected((current) => current.filter((id) => id !== deleteId));
    setProductPage(1);
    setListPage(1);
    setAdminPage(1);
    setDeleteId(null);
  }

  async function deleteSelected() {
    const selectedIds = [...selected];
    const selectedApiRows = rows
      .filter(
        (row) =>
          selectedIds.includes(row.id) &&
          (isCategories ||
            (isProducts && row.apiRecord === "true") ||
            isSliders ||
            (isAdmins && row.ownerLocked !== "true") ||
            isCustomers ||
            isPromotions ||
            isNotifications),
      )
      .sort((left, right) =>
        isCategories
          ? Number(left.parent === "—") - Number(right.parent === "—")
          : 0,
      );

    if (selectedApiRows.length > 0) {
      setApiMutationError("");
      setApiMutationNotice("");
      setApiMutationLoading(true);
      let failed = false;
      let archivedCount = 0;
      try {
        for (const row of selectedApiRows) {
          if (isCategories) await deleteCmsCategory(row.id);
          else if (isProducts) {
            const result = await deleteCmsProduct(row.id);
            if (result.archived) archivedCount += 1;
          }
          else if (isSliders) await deleteCmsSlider(row.id);
          else if (isAdmins) await deleteCmsAdmin(row.id);
          else if (isCustomers) await deleteCmsCustomer(row.id);
          else if (isPromotions) await deleteCmsPromotion(row.id);
          else if (isNotifications) await deleteCmsNotification(row.id);
        }
      } catch (error) {
        failed = true;
        setApiMutationError(
          error instanceof Error ? error.message : "Sebagian data gagal dihapus.",
        );
      } finally {
        setApiMutationLoading(false);
      }
      if (archivedCount > 0) {
        setApiMutationNotice(
          `${archivedCount} produk diarsipkan karena sudah terkait pesanan pembeli agar tautan unduhan tetap aktif.`,
        );
      }
      setReloadCount((current) => current + 1);
      if (!failed) setApiMutationError("");
    } else {
      setRows((current) => current.filter((row) => !selectedIds.includes(row.id)));
    }
    setSelected([]);
    setProductPage(1);
    setCustomerPage(1);
    setAdminPage(1);
    setListPage(1);
  }

  function openProductFilterModal() {
    setDraftProductFilters(productFilters);
    setProductFilterOpen(true);
  }

  function closeProductFilterModal() {
    setDraftProductFilters(productFilters);
    setProductFilterOpen(false);
  }

  function applyProductFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProductFilters(draftProductFilters);
    setProductPage(1);
    setSelected([]);
    setProductFilterOpen(false);
  }

  function openNotificationFilterModal() {
    setDraftNotificationFilters(listFilters);
    setNotificationFilterOpen(true);
  }

  function closeNotificationFilterModal() {
    setDraftNotificationFilters(listFilters);
    setNotificationFilterOpen(false);
  }

  function applyNotificationFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListFilters(draftNotificationFilters);
    setProductPage(1);
    setListPage(1);
    setSelected([]);
    setNotificationFilterOpen(false);
  }

  function openCustomerFilterModal() {
    setDraftCustomerFilters(listFilters);
    setCustomerFilterOpen(true);
  }

  function closeCustomerFilterModal() {
    setDraftCustomerFilters(listFilters);
    setCustomerFilterOpen(false);
  }

  function applyCustomerFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListFilters(draftCustomerFilters);
    setCustomerPage(1);
    setSelected([]);
    setCustomerFilterOpen(false);
  }

  function openAdminFilterModal() {
    setDraftAdminFilters(listFilters);
    setAdminFilterOpen(true);
  }

  function closeAdminFilterModal() {
    setDraftAdminFilters(listFilters);
    setAdminFilterOpen(false);
  }

  function applyAdminFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListFilters(draftAdminFilters);
    setAdminPage(1);
    setSelected([]);
    setAdminFilterOpen(false);
  }

  function openManagementFilterModal() {
    setDraftManagementFilters(listFilters);
    setManagementFilterOpen(true);
  }

  function closeManagementFilterModal() {
    setDraftManagementFilters(listFilters);
    setManagementFilterOpen(false);
  }

  function applyManagementFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListFilters(draftManagementFilters);
    setListPage(1);
    setSelected([]);
    setManagementFilterOpen(false);
  }

  function resetToolbarFilters() {
    setQuery("");
    setListFilters({});
    setDraftNotificationFilters({});
    setDraftManagementFilters({});
    setProductFilters({ ...emptyProductFilters });
    setDraftProductFilters({ ...emptyProductFilters });
    setProductPage(1);
    setCustomerPage(1);
    setAdminPage(1);
    setListPage(1);
    setSelected([]);
  }

  return (
    <>
      {(isProducts || isCategories) && (
        <div className="mb-3 space-y-2">
          <Alert variant="info" className="text-xs leading-5">
            {isProducts
              ? "Daftar dimuat langsung dari server CMS. Perubahan metadata, file, sampul, dan penghapusan produk tersimpan ke database."
              : "Daftar dimuat langsung dari server CMS. Perubahan kategori tersimpan ke database."}
          </Alert>
          {isProducts && categoryOptionsError && (
            <Alert variant="danger" role="alert" className="flex items-center justify-between gap-3 text-xs">
              <span>
                Kategori produk tidak dapat dimuat: {categoryOptionsError}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={apiLoading}
                onClick={() => setReloadCount((current) => current + 1)}
              >
                Coba lagi
              </Button>
            </Alert>
          )}
          {apiLoading && (
            <p role="status" className="m-0 text-xs text-slate-500">
              Memuat data CMS…
            </p>
          )}
          {apiError && (
            <Alert variant="danger" role="alert" className="flex items-center justify-between gap-3 text-xs">
              <span>{apiError}</span>
              <Button
                size="sm"
                variant="outline"
                disabled={apiLoading}
                onClick={() => setReloadCount((current) => current + 1)}
              >
                Coba lagi
              </Button>
            </Alert>
          )}
          {apiMutationError && (
            <Alert variant="danger" role="alert" className="text-xs">
              {apiMutationError}
            </Alert>
          )}
          {apiMutationNotice && (
            <Alert variant="warning" role="status" className="text-xs">
              {apiMutationNotice}
            </Alert>
          )}
        </div>
      )}
      {isProducts && (
        <section className="mb-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Card className="flex items-center gap-2.5 rounded-lg p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-hover">
                <Package size={16} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs text-slate-500">Total</p>
                <p className="mt-0.5 text-base font-semibold text-slate-950">{rows.length}</p>
              </div>
            </Card>
            <Card className="flex items-center gap-2.5 rounded-lg p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f2f2f2] text-[#171717]">
                <CheckCircle2 size={16} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs text-slate-500">Aktif</p>
                <p className="mt-0.5 text-base font-semibold text-slate-950">
                  {hasProductStatus ? activeProductCount : "—"}
                </p>
              </div>
            </Card>
            <Card className="flex items-center gap-2.5 rounded-lg p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700">
                <Layers3 size={16} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs text-slate-500">Nonaktif</p>
                <p className="mt-0.5 text-base font-semibold text-slate-950">
                  {hasProductStatus ? inactiveProductCount : "—"}
                </p>
              </div>
            </Card>
            <Card className="flex items-center gap-2.5 rounded-lg p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                <Shapes size={16} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs text-slate-500">Kategori</p>
                <p className="mt-0.5 text-base font-semibold text-slate-950">{productCategoryCount}</p>
              </div>
            </Card>
          </div>
        </section>
      )}
      {isPromotions && (
        <div
          role="tablist"
          aria-label="Jenis promosi"
          className="mb-3 flex border-b border-slate-200"
        >
          {(["discount", "voucher"] as const).map((tab) => (
            <Button
              key={tab}
              type="button"
              role="tab"
              aria-selected={promotionTab === tab}
              variant="ghost"
              size="sm"
              onClick={() => {
                setPromotionTab(tab);
                setQuery("");
                setProductPage(1);
                setListPage(1);
                setSelected([]);
              }}
              className={`rounded-b-none border-b-2 ${
                promotionTab === tab
                  ? "border-brand text-brand-hover"
                  : "border-transparent"
              }`}
            >
              {tab === "discount" ? "Diskon" : "Voucher"}
            </Button>
          ))}
        </div>
      )}
      {isCategories && (
        <div
          role="tablist"
          aria-label="Jenis kategori"
          className="mb-3 flex border-b border-slate-200"
        >
          {(["parent", "child"] as const).map((tab) => (
            <Button
              key={tab}
              type="button"
              role="tab"
              aria-selected={categoryType === tab}
              variant="ghost"
              size="sm"
              onClick={() => {
                setCategoryType(tab);
                setListPage(1);
                setSelected([]);
              }}
              className={`rounded-b-none border-b-2 ${
                categoryType === tab
                  ? "border-brand text-brand-hover"
                  : "border-transparent"
              }`}
            >
              {tab === "parent" ? "INDUK" : "SUB-KATEGORI"}
            </Button>
          ))}
        </div>
      )}
      <Card className="rounded-lg">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {(isAdmins ||
              isCustomers ||
              isProducts ||
              isCategories ||
              isPromotions ||
              isNotifications ||
              isSliders) && (
              <span className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-800">
                BISMILLAH
                <HandHelping size={18} aria-hidden="true" />
              </span>
            )}
            {!isProducts &&
              !isCustomers &&
              !isAdmins &&
              !isCategories &&
              !isPromotions &&
              !isNotifications &&
              !isSliders && (
              <Badge variant="neutral">{filteredRows.length}</Badge>
            )}
            {isProducts && selected.length > 0 && (
              <span className="text-xs font-medium text-slate-500">
                {selected.length} DIPILIH
              </span>
            )}
            {isProducts && selected.length > 0 && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Nonaktifkan produk terpilih"
                  title="Nonaktifkan"
                  disabled={selectedActiveProducts === 0}
                  onClick={() => setSelectedProductStatus("Nonaktif")}
                  className="size-[34px] p-0 text-slate-800 hover:bg-transparent hover:text-slate-950"
                >
                  <Ban size={16} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Aktifkan produk terpilih"
                  title="Aktifkan"
                  disabled={selectedInactiveProducts === 0}
                  onClick={() => setSelectedProductStatus("Aktif")}
                  className="size-[34px] p-0 text-[#171717] hover:bg-transparent hover:text-[#262626]"
                >
                  <CheckCircle2
                    size={16}
                    className="size-4 shrink-0 text-[#171717]"
                    aria-hidden="true"
                  />
                </Button>
              </>
            )}
            {isProducts && selected.length > 0 && (
              <Button
                variant="danger-ghost"
                size="icon"
                onClick={() => setBulkDeleteOpen(true)}
                aria-label={`Hapus ${selected.length} produk terpilih`}
                title="Hapus"
                className="size-[34px]"
              >
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            )}
            {isCustomers && selected.length > 0 && (
              <>
                <span className="text-xs font-medium text-slate-500">
                  {selected.length} DIPILIH
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Nonaktifkan pelanggan terpilih"
                  title="Nonaktifkan"
                  disabled={selectedActiveCustomers === 0}
                  onClick={() => setSelectedCustomerStatus("Nonaktif")}
                  className="size-[34px] p-0 text-slate-800 hover:bg-transparent hover:text-slate-950"
                >
                  <Ban
                    size={16}
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Aktifkan pelanggan terpilih"
                  title="Aktifkan"
                  disabled={selectedInactiveCustomers === 0}
                  onClick={() => setSelectedCustomerStatus("Aktif")}
                  className="size-[34px] p-0 text-[#171717] hover:bg-transparent hover:text-[#262626]"
                >
                  <CheckCircle2
                    size={16}
                    className="size-4 shrink-0 text-[#171717]"
                    aria-hidden="true"
                  />
                </Button>
                <Button
                  variant="danger-ghost"
                  size="icon"
                  onClick={() => setBulkDeleteOpen(true)}
                  aria-label={`Hapus ${selected.length} pelanggan terpilih`}
                  title="Hapus"
                  className="size-[34px]"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </>
            )}
            {isAdmins && selected.length > 0 && (
              <>
                <span className="text-xs font-medium text-slate-500">
                  {selected.length} DIPILIH
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Nonaktifkan admin terpilih"
                  title="Nonaktifkan"
                  disabled={selectedActiveAdmins === 0}
                  onClick={() => setSelectedAdminStatus("Nonaktif")}
                  className="size-[34px] p-0 text-slate-800 hover:bg-transparent hover:text-slate-950"
                >
                  <Ban
                    size={16}
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Aktifkan admin terpilih"
                  title="Aktifkan"
                  disabled={selectedInactiveAdmins === 0}
                  onClick={() => setSelectedAdminStatus("Aktif")}
                  className="size-[34px] p-0 text-[#171717] hover:bg-transparent hover:text-[#262626]"
                >
                  <CheckCircle2
                    size={16}
                    className="size-4 shrink-0 text-[#171717]"
                    aria-hidden="true"
                  />
                </Button>
                <Button
                  variant="danger-ghost"
                  size="icon"
                  onClick={() => setBulkDeleteOpen(true)}
                  aria-label={`Hapus ${selected.length} admin terpilih`}
                  title="Hapus"
                  className="size-[34px]"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </>
            )}
            {isStatusList && selected.length > 0 && (
              <>
                <span className="text-xs font-medium text-slate-500">
                  {selected.length} DIPILIH
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Nonaktifkan ${statusRecordLabel} terpilih`}
                  title="Nonaktifkan"
                  disabled={selectedActiveStatusRows === 0}
                  onClick={() =>
                    isNotifications || isSliders
                      ? setSelectedStatusList("Nonaktif")
                      : setSelectedManagementStatus("Nonaktif")
                  }
                  className="size-[34px] p-0 text-slate-800 hover:bg-transparent hover:text-slate-950"
                >
                  <Ban size={16} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Aktifkan ${statusRecordLabel} terpilih`}
                  title="Aktifkan"
                  disabled={selectedInactiveStatusRows === 0}
                  onClick={() =>
                    isNotifications || isSliders
                      ? setSelectedStatusList("Aktif")
                      : setSelectedManagementStatus("Aktif")
                  }
                  className="size-[34px] p-0 text-[#171717] hover:bg-transparent hover:text-[#262626]"
                >
                  <CheckCircle2
                    size={16}
                    className="size-4 shrink-0 text-[#171717]"
                    aria-hidden="true"
                  />
                </Button>
                <Button
                  variant="danger-ghost"
                  size="icon"
                  onClick={() => setBulkDeleteOpen(true)}
                  aria-label={`Hapus ${selected.length} ${statusRecordLabel} terpilih`}
                  title="Hapus"
                  className="size-[34px]"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </>
            )}
          </div>
          {isAdmins || isProducts || isSliders || isCategories ? (
            <div className="flex items-center gap-1">
              {(isProducts || isCategories) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Muat ulang ${config.title.toLowerCase()} dari CMS`}
                  title="Muat ulang dari CMS"
                  disabled={apiLoading}
                  onClick={() => setReloadCount((current) => current + 1)}
                  className="size-[34px]"
                >
                  <RefreshCw size={16} aria-hidden="true" />
                </Button>
              )}
              <Button
                size="sm"
                onClick={startCreate}
                aria-label={`Tambah ${
                  isProducts
                    ? "produk"
                    : isSliders
                      ? "slider"
                      : isCategories
                        ? "kategori"
                        : "admin"
                }`}
              >
                <Plus size={15} aria-hidden="true" />
                Tambah
              </Button>
            </div>
          ) : !isCustomers ? (
            <div className="flex items-center gap-1">
              {section === "promotions" || isNotifications ? (
                <Button size="sm" onClick={startCreate}>
                  <Plus size={15} aria-hidden="true" />
                  Tambah
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Muat ulang daftar"
                  onClick={() => {
                    setRows(config.initialRows);
                    setSelected([]);
                  }}
                  className="size-[34px]"
                >
                  <RefreshCw size={16} aria-hidden="true" />
                </Button>
              )}
            </div>
          ) : null}
        </header>

        <div
          className={`flex flex-col gap-3 ${
            isCustomers || isAdmins || isCategories || isPromotions
              ? "p-3 sm:p-4"
              : "p-4"
          } sm:flex-row sm:flex-wrap sm:items-center sm:px-4`}
        >
          <div
            className={`flex min-w-0 flex-1 items-center gap-2 sm:min-w-[260px] ${
              isCustomers || isAdmins || isCategories || isPromotions
                ? "flex-wrap"
                : ""
            }`}
          >
            <div
              className={`flex min-w-0 items-center gap-2 ${
                isCustomers || isAdmins || isCategories || isPromotions
                  ? "w-full basis-full sm:w-auto sm:basis-auto sm:flex-1"
                  : "flex-1"
              }`}
            >
            <label className="relative min-w-0 flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  setProductPage(1);
                  setListPage(1);
                  setSelected([]);
                  if (isCustomers) {
                    setCustomerPage(1);
                  } else if (isAdmins) {
                    setAdminPage(1);
                  }
                }}
                placeholder="Cari"
                aria-label={`Cari ${config.title.toLowerCase()}`}
                className="pl-9"
              />
            </label>
            </div>
            {(isCustomers ||
              isAdmins ||
              isProducts ||
              isCategories ||
              isPromotions ||
              isNotifications ||
              isSliders) && (
              <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:contents">
                <Button
                  variant="outline"
                  onClick={
                    isProducts
                      ? openProductFilterModal
                      : isCustomers
                        ? openCustomerFilterModal
                        : isAdmins
                          ? openAdminFilterModal
                          : isNotifications
                            ? openNotificationFilterModal
                            : openManagementFilterModal
                  }
                  aria-label={`Filter ${config.title.toLowerCase()}${
                    activeToolbarFilterCount
                      ? `, ${activeToolbarFilterCount} filter aktif`
                      : ""
                  }`}
                  className="h-[34px]"
                >
                  <ListFilter size={16} aria-hidden="true" />
                  Filter
                  {activeToolbarFilterCount > 0 && (
                    <Badge variant="neutral">
                      {activeToolbarFilterCount}
                    </Badge>
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={resetToolbarFilters}
                  aria-label={`Reset filter ${config.title.toLowerCase()}`}
                  title="Reset"
                  disabled={!query && activeToolbarFilterCount === 0}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        </div>

        {filteredRows.length > 0 ? (
          <>
            <div>
              {isProducts ? (
                <div className="overflow-x-auto">
                  <div className="min-w-[1060px]">
                    <div className="grid grid-cols-[36px_minmax(240px,2fr)_minmax(120px,1fr)_minmax(130px,1fr)_minmax(130px,1fr)_minmax(130px,1fr)_100px_88px] items-center gap-3 border-y border-slate-100 bg-slate-50 px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua produk di halaman ini"
                        title="Pilih semua"
                        disabled={visibleRows.length === 0}
                        checked={
                          visibleRows.length > 0 &&
                          visibleRows.every((row) => selected.includes(row.id))
                        }
                        ref={(element) => {
                          if (element) {
                            element.indeterminate =
                              visibleRows.some((row) =>
                                selected.includes(row.id),
                              ) &&
                              !visibleRows.every((row) =>
                                selected.includes(row.id),
                              );
                          }
                        }}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setSelected((current) =>
                            checked
                              ? [
                                  ...new Set([
                                    ...current,
                                    ...visibleRows.map((row) => row.id),
                                  ]),
                                ]
                              : current.filter(
                                  (id) =>
                                    !visibleRows.some((row) => row.id === id),
                                ),
                          );
                        }}
                        className="size-3.5 rounded-[3px] border-slate-300 text-brand focus:ring-2 focus:ring-brand/20"
                      />
                      <span>Produk</span>
                      <span>Kategori</span>
                      <span>Pengunggah</span>
                      <span>Harga</span>
                      <span>File</span>
                      <span>Status</span>
                      <span className="text-right">Aksi</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {visibleRows.map((row) => (
                        <div
                          key={row.id}
                          className="grid grid-cols-[36px_minmax(240px,2fr)_minmax(120px,1fr)_minmax(130px,1fr)_minmax(130px,1fr)_minmax(130px,1fr)_100px_88px] items-center gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70"
                        >
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${row.name}`}
                            checked={selected.includes(row.id)}
                            onChange={(event) => {
                              const checked = event.currentTarget.checked;
                              setSelected((current) =>
                                checked
                                  ? [...current, row.id]
                                  : current.filter((id) => id !== row.id),
                              );
                            }}
                            className="size-4 rounded border-slate-300 text-brand focus:ring-brand"
                          />
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-hover">
                              <Package size={16} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">{row.name}</p>
                              <p className="mt-1 truncate text-xs text-slate-500">
                                {row.sku} · {row.subcategory}
                              </p>
                            </div>
                          </div>
                          <div className="min-w-0">
                            <Badge variant="neutral">
                              {row.category} / {row.subcategory}
                            </Badge>
                          </div>
                          <span className="truncate text-sm text-slate-600">
                            {row.uploader || "—"}
                          </span>
                          <p className="text-sm font-semibold text-slate-900">
                            {productCurrency.format(Number(row.price) || 0)}
                          </p>
                          <p className="flex min-w-0 items-center gap-2 truncate text-xs text-slate-600">
                            <FileArchive size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                            <span className="truncate">{row.file || "—"}</span>
                          </p>
                          {row.status === "—" ? (
                            <span className="text-sm text-slate-500">—</span>
                          ) : (
                            <Badge variant={statusVariant(row.status ?? "")}>
                              {row.status}
                            </Badge>
                          )}
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit produk: ${row.name}`}
                              onClick={() => startEdit(row)}
                              className="size-[34px]"
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="danger-ghost"
                              size="icon"
                              aria-label={`Hapus produk: ${row.name}`}
                              onClick={() => setDeleteId(row.id)}
                              className="size-[34px]"
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <Table className="min-w-[650px]">
                  <TableHeader>
                    <TableRow className="hover:bg-slate-50">
                      {(isCustomers || isAdmins || isStatusList) && (
                        <TableHead className="w-10">
                          <input
                            type="checkbox"
                            aria-label={`Pilih semua ${
                              isCustomers
                                ? "pelanggan"
                                : isAdmins
                                  ? "admin"
                                  : isProducts
                                    ? "produk"
                                    : statusRecordLabel
                            } di halaman ini`}
                            title="Pilih semua"
                            disabled={visibleRows.length === 0}
                            checked={
                              visibleRows.length > 0 &&
                              visibleRows.every((row) => selected.includes(row.id))
                            }
                            ref={(element) => {
                              if (element) {
                                element.indeterminate =
                                  visibleRows.some((row) =>
                                    selected.includes(row.id),
                                  ) &&
                                  !visibleRows.every((row) =>
                                    selected.includes(row.id),
                                  );
                              }
                            }}
                            onChange={(event) => {
                              if (isCustomers) {
                                toggleVisibleCustomerSelection(
                                  event.currentTarget.checked,
                                );
                              } else if (isAdmins) {
                                toggleVisibleAdminSelection(
                                  event.currentTarget.checked,
                                );
                              } else {
                                toggleVisibleStatusSelection(
                                  event.currentTarget.checked,
                                );
                              }
                            }}
                            className="size-3.5 rounded-[3px] border-slate-300 text-brand focus:ring-2 focus:ring-brand/20"
                          />
                        </TableHead>
                      )}
                      {visibleColumns.map((column) => (
                        <TableHead
                          key={column.key}
                          aria-sort={
                            isCustomers && isCustomerSortKey(column.key)
                              ? customerSortKey === column.key
                                ? customerSortDescending
                                  ? "descending"
                                  : "ascending"
                                : "none"
                              : undefined
                          }
                        >
                          {isCustomers ? (
                            isCustomerSortKey(column.key) ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isCustomerSortKey(column.key)) {
                                    sortCustomers(column.key);
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-left"
                              >
                                {column.label.toLocaleUpperCase("id-ID")}
                                {customerSortKey === column.key ? (
                                  <ArrowDown
                                    size={11}
                                    className={
                                      customerSortDescending
                                        ? "text-slate-400"
                                        : "rotate-180 text-slate-400"
                                    }
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ArrowUpDown
                                    size={11}
                                    className="text-slate-400"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            ) : (
                              column.label.toLocaleUpperCase("id-ID")
                            )
                          ) : isAdmins || isStatusList ? (
                            column.label.toLocaleUpperCase("id-ID")
                          ) : (
                            column.label
                          )}
                        </TableHead>
                      ))}
                      <TableHead className="w-24 text-right">
                        {isCustomers || isAdmins || isStatusList ? "AKSI" : "Aksi"}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleRows.map((row) => (
                      <TableRow key={row.id}>
                        {(isCustomers || isAdmins || isStatusList) && (
                          <TableCell className="w-10">
                            <input
                              type="checkbox"
                              aria-label={`Pilih ${
                                isCustomers
                                  ? "pelanggan"
                                  : isAdmins
                                    ? "admin"
                                    : statusRecordLabel
                              } ${row.name ?? row.title ?? row.id}`}
                              checked={selected.includes(row.id)}
                              onChange={(event) => {
                                const checked = event.currentTarget.checked;
                                setSelected((current) =>
                                  checked
                                    ? [...new Set([...current, row.id])]
                                    : current.filter((id) => id !== row.id),
                                );
                              }}
                              className="size-3.5 rounded-[3px] border-slate-300 text-brand focus:ring-2 focus:ring-brand/20"
                            />
                          </TableCell>
                        )}
                        {visibleColumns.map((column) => (
                          <TableCell key={column.key}>
                            {isCategories && column.key === "icon" ? (
                              row.iconData ? (
                                // The URL is provided by the authenticated CMS API.
                                <img
                                  src={row.iconData}
                                  alt={`Gambar ${row.name}`}
                                  loading="lazy"
                                  decoding="async"
                                  className="size-10 rounded-lg object-cover"
                                />
                              ) : (
                                <span
                                  role="img"
                                  aria-label="Gambar belum tersedia"
                                  className="block size-10 rounded-lg bg-slate-100"
                                />
                              )
                            ) : isCustomers && column.key === "lastOrder" ? (
                              <CustomerActivityCell row={row} />
                            ) : column.key === "status" && row[column.key] === "—" ? (
                              <span className="text-xs text-slate-500">—</span>
                            ) : column.key === "status" ? (
                              <Badge variant={statusVariant(row[column.key] ?? "")}>
                                {row[column.key]}
                              </Badge>
                            ) : (
                              <span className="text-xs text-slate-700">
                                {getDisplayValue(section, row, column.key)}
                              </span>
                            )}
                          </TableCell>
                        ))}
                        <TableCell>
                          {isCustomers || isAdmins ? (
                            isAdmins && row.ownerLocked === "true" ? (
                              <div className="flex justify-end">
                                <Badge variant="neutral" className="inline-flex items-center gap-1 text-[10px]">
                                  <ShieldCheck size={12} aria-hidden="true" />
                                  Terkunci (.env)
                                </Badge>
                              </div>
                            ) : (
                            <div className="flex justify-end gap-1">
                              {isAdmins && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Atur izin admin: ${row.name}`}
                                    title="Atur izin"
                                    onClick={() => {
                                      const safeParse = (raw?: string): string[] => {
                                        try {
                                          const v = JSON.parse(raw || "[]");
                                          return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
                                        } catch {
                                          return [];
                                        }
                                      };
                                      setPermissionTarget({
                                        id: row.id,
                                        name: row.name,
                                        allowPermissions: safeParse(row.allowPermissions),
                                        denyPermissions: safeParse(row.denyPermissions),
                                      });
                                    }}
                                    className="size-[34px]"
                                  >
                                    <ShieldCheck size={15} aria-hidden="true" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Edit ${config.noun}: ${row[visibleColumns[0].key] ?? row.id}`}
                                    onClick={() => startEdit(row)}
                                    className="size-[34px]"
                                  >
                                    <Pencil size={15} aria-hidden="true" />
                                  </Button>
                                </>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`${row.status === "Aktif" ? "Nonaktifkan" : "Aktifkan"} ${isCustomers ? "pelanggan" : "admin"}: ${row.name}`}
                                title={row.status === "Aktif" ? "Nonaktifkan" : "Aktifkan"}
                                onClick={() =>
                                  isCustomers
                                    ? toggleCustomerStatus(row.id)
                                    : toggleAdminStatus(row.id)
                                }
                                className="size-[34px]"
                              >
                                {row.status === "Aktif" ? (
                                  <Ban size={15} aria-hidden="true" />
                                ) : (
                                  <CheckCircle2 size={15} aria-hidden="true" />
                                )}
                              </Button>
                              <Button
                                variant="danger-ghost"
                                size="icon"
                                aria-label={`Hapus ${isCustomers ? "pelanggan" : "admin"}: ${row.name}`}
                                title="Hapus"
                                onClick={() => setDeleteId(row.id)}
                                className="size-[34px]"
                              >
                                <Trash2 size={15} aria-hidden="true" />
                              </Button>
                            </div>
                            )
                          ) : (
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${config.noun}: ${row[visibleColumns[0].key] ?? row.id}`}
                                onClick={() => startEdit(row)}
                                className="size-[34px]"
                              >
                                <Pencil size={15} aria-hidden="true" />
                              </Button>
                              <Button
                                variant="danger-ghost"
                                size="icon"
                                aria-label={`Hapus ${config.noun}: ${row[visibleColumns[0].key] ?? row.id}`}
                                title="Hapus"
                                onClick={() => setDeleteId(row.id)}
                                className="size-[34px]"
                              >
                                <Trash2 size={15} aria-hidden="true" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </>
        ) : (
          <p className="px-5 py-12 text-center text-sm text-slate-500">
            {apiLoading && (isProducts || isCategories)
              ? "Memuat data CMS…"
              : apiError && (isProducts || isCategories)
                ? "Data CMS belum tersedia."
                : "Kosong"}
          </p>
        )}
        {isProducts && (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 text-xs text-slate-500 sm:px-4">
            <span>
              {filteredRows.length === 0
                ? 0
                : (productPage - 1) * pageSize + 1}
              {" "}dari {filteredRows.length}
            </span>
            <div className="flex items-center gap-1">
              <Select
                aria-label="Produk per halaman"
                controlSize="sm"
                fullWidth={false}
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.currentTarget.value));
                  setProductPage(1);
                }}
                className="w-[72px]"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Select>
              <Button
                variant="outline"
                size="icon"
                aria-label="Sebelumnya"
                title="Sebelumnya"
                disabled={productPage <= 1}
                onClick={() => setProductPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Berikutnya"
                title="Berikutnya"
                disabled={productPage >= productPageCount}
                onClick={() =>
                  setProductPage((current) =>
                    Math.min(productPageCount, current + 1),
                  )
                }
              >
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </footer>
        )}
        {isCustomers && (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 text-xs text-slate-500 sm:px-4">
            <span>
              {filteredRows.length === 0
                ? 0
                : (currentCustomerPage - 1) * customerPageSize + 1}
              {" "}dari {filteredRows.length}
            </span>
            <div className="flex items-center gap-1">
              <Select
                aria-label="Pelanggan per halaman"
                controlSize="sm"
                fullWidth={false}
                value={customerPageSize}
                onChange={(event) => {
                  setCustomerPageSize(Number(event.currentTarget.value));
                  setCustomerPage(1);
                }}
                className="w-[72px]"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Select>
              <Button
                variant="outline"
                size="icon"
                aria-label="Sebelumnya"
                title="Sebelumnya"
                disabled={currentCustomerPage <= 1}
                onClick={() =>
                  setCustomerPage((current) =>
                    Math.max(1, Math.min(current, customerPageCount) - 1),
                  )
                }
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Berikutnya"
                title="Berikutnya"
                disabled={currentCustomerPage >= customerPageCount}
                onClick={() =>
                  setCustomerPage((current) =>
                    Math.min(
                      customerPageCount,
                      Math.min(current, customerPageCount) + 1,
                    ),
                  )
                }
              >
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </footer>
        )}
        {isAdmins && (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 text-xs text-slate-500 sm:px-4">
            <span>
              {filteredRows.length === 0
                ? 0
                : (currentAdminPage - 1) * adminPageSize + 1}
              {" "}dari {filteredRows.length}
            </span>
            <div className="flex items-center gap-1">
              <Select
                aria-label="Admin per halaman"
                controlSize="sm"
                fullWidth={false}
                value={adminPageSize}
                onChange={(event) => {
                  setAdminPageSize(Number(event.currentTarget.value));
                  setAdminPage(1);
                }}
                className="w-[72px]"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Select>
              <Button
                variant="outline"
                size="icon"
                aria-label="Sebelumnya"
                title="Sebelumnya"
                disabled={currentAdminPage <= 1}
                onClick={() =>
                  setAdminPage((current) =>
                    Math.max(1, Math.min(current, adminPageCount) - 1),
                  )
                }
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Berikutnya"
                title="Berikutnya"
                disabled={currentAdminPage >= adminPageCount}
                onClick={() =>
                  setAdminPage((current) =>
                    Math.min(
                      adminPageCount,
                      Math.min(current, adminPageCount) + 1,
                    ),
                  )
                }
              >
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </footer>
        )}
        {(isNotifications || isSliders || isPromotions || isCategories) && (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 text-xs text-slate-500 sm:px-4">
            <span>
              {filteredRows.length === 0
                ? 0
                : (currentListPage - 1) * pageSize + 1}
              {" "}dari {filteredRows.length}
            </span>
            <div className="flex items-center gap-1">
              <Select
                aria-label={`${config.title} per halaman`}
                controlSize="sm"
                fullWidth={false}
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.currentTarget.value));
                  setListPage(1);
                }}
                className="w-[72px]"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Select>
              <Button
                variant="outline"
                size="icon"
                aria-label="Sebelumnya"
                title="Sebelumnya"
                disabled={currentListPage <= 1}
                onClick={() =>
                  setListPage((current) =>
                    Math.max(1, Math.min(current, listPageCount) - 1),
                  )
                }
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Berikutnya"
                title="Berikutnya"
                disabled={currentListPage >= listPageCount}
                onClick={() =>
                  setListPage((current) =>
                    Math.min(
                      listPageCount,
                      Math.min(current, listPageCount) + 1,
                    ),
                  )
                }
              >
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </footer>
        )}
      </Card>

      <Modal
        open={isCustomers && customerFilterOpen}
        size="compact"
        title="Filter pelanggan"
        onClose={closeCustomerFilterModal}
      >
        <form onSubmit={applyCustomerFilters} className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {listFilterDefinitions.map(({ key, label }) => {
              const options =
                key === "online"
                  ? [
                      { value: "true", label: "Online" },
                      { value: "false", label: "Offline" },
                    ]
                  : [
                      { value: "Aktif", label: "Aktif" },
                      { value: "Nonaktif", label: "Nonaktif" },
                    ];
              return (
                <div
                  key={key}
                  className="grid gap-1 text-xs font-medium text-slate-700"
                >
                  <span>{label}</span>
                  <MultiSelect
                    ariaLabel={label}
                    value={draftCustomerFilters[key] ?? []}
                    onChange={(value) => {
                      setDraftCustomerFilters((current) => ({
                        ...current,
                        [key]: value,
                      }));
                    }}
                    options={options}
                  />
                </div>
              );
            })}
          </div>
          <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Reset filter pelanggan"
              title="Reset"
              onClick={() => setDraftCustomerFilters({})}
              disabled={!hasActiveDraftCustomerFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
            <Button type="submit" size="sm">Terapkan</Button>
          </footer>
        </form>
      </Modal>

      <Modal
        open={isAdmins && adminFilterOpen}
        size="compact"
        title="Filter admin"
        onClose={closeAdminFilterModal}
      >
        <form onSubmit={applyAdminFilters} className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {listFilterDefinitions.map(({ key, label }) => {
              const options = [
                ...new Set(rows.map((row) => row[key]).filter(Boolean)),
              ]
                .sort((left, right) => left.localeCompare(right))
                .map((option) => ({ value: option, label: option }));
              return (
                <div
                  key={key}
                  className="grid gap-1 text-xs font-medium text-slate-700"
                >
                  <span>{label}</span>
                  <MultiSelect
                    ariaLabel={label}
                    value={draftAdminFilters[key] ?? []}
                    onChange={(value) => {
                      setDraftAdminFilters((current) => ({
                        ...current,
                        [key]: value,
                      }));
                    }}
                    options={options}
                  />
                </div>
              );
            })}
          </div>
          <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Reset filter admin"
              title="Reset"
              onClick={() => setDraftAdminFilters({})}
              disabled={!hasActiveDraftAdminFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
            <Button type="submit" size="sm">Terapkan</Button>
          </footer>
        </form>
      </Modal>

      <Modal
        open={isNotifications && notificationFilterOpen}
        size="compact"
        title="Filter"
        onClose={closeNotificationFilterModal}
      >
        <form onSubmit={applyNotificationFilters} className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {listFilterDefinitions.map(({ key, label }) => {
              const options =
                isNotifications && key === "recipients"
                  ? notificationRecipientOptions
                  : [
                      ...new Set(
                        rows.map((row) => row[key]).filter(Boolean),
                      ),
                    ]
                      .sort((left, right) => left.localeCompare(right))
                      .map((option) => ({ value: option, label: option }));
              return (
                <div
                  key={key}
                  className="grid gap-1 text-xs font-medium text-slate-700"
                >
                  <span>{label}</span>
                  <MultiSelect
                    ariaLabel={label}
                    searchable={isNotifications && key === "recipients"}
                    selectAllLabel={
                      isNotifications && key === "recipients"
                        ? "Semua"
                        : undefined
                    }
                    value={draftNotificationFilters[key] ?? []}
                    onChange={(value) => {
                      setDraftNotificationFilters((current) => ({
                        ...current,
                        [key]: value,
                      }));
                    }}
                    options={options}
                  />
                </div>
              );
            })}
          </div>
          <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Reset filter notifikasi"
              title="Reset"
              onClick={() => setDraftNotificationFilters({})}
              disabled={!hasActiveDraftNotificationFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
            <Button type="submit" size="sm">Terapkan</Button>
          </footer>
        </form>
      </Modal>

      <Modal
        open={(isCategories || isPromotions || isSliders) && managementFilterOpen}
        size="compact"
        title={`Filter ${config.title.toLowerCase()}`}
        onClose={closeManagementFilterModal}
      >
        <form onSubmit={applyManagementFilters} className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {listFilterDefinitions.map(({ key, label }) => {
              const options = [
                ...new Set(rows.map((row) => row[key]).filter(Boolean)),
              ]
                .sort((left, right) => left.localeCompare(right))
                .map((option) => ({ value: option, label: option }));
              return (
                <div
                  key={key}
                  className="grid gap-1 text-xs font-medium text-slate-700"
                >
                  <span>{label}</span>
                  <MultiSelect
                    ariaLabel={label}
                    value={draftManagementFilters[key] ?? []}
                    onChange={(value) => {
                      setDraftManagementFilters((current) => ({
                        ...current,
                        [key]: value,
                      }));
                    }}
                    options={options}
                  />
                </div>
              );
            })}
          </div>
          <footer className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Reset filter ${config.title.toLowerCase()}`}
              title="Reset"
              onClick={() => setDraftManagementFilters({})}
              disabled={!hasActiveDraftManagementFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
            <Button type="submit" size="sm">Terapkan</Button>
          </footer>
        </form>
      </Modal>

      <Modal
        open={isProducts && productFilterOpen}
        size="compact"
        title="Filter produk"
        onClose={closeProductFilterModal}
      >
        <form onSubmit={applyProductFilters} className="space-y-3">
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Katalog
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="grid gap-1.5 text-xs font-medium text-slate-700">
                <span>Kategori</span>
                <MultiSelect
                  ariaLabel="Kategori"
                  value={draftProductFilters.category}
                  onChange={(value) => {
                    setDraftProductFilters((current) => ({
                      ...current,
                      category: value,
                      subcategory: current.subcategory.filter((subcategory) =>
                        productSubcategories.includes(subcategory),
                      ),
                    }));
                  }}
                  options={productCategories.map((option) => ({
                    value: option,
                    label: option,
                  }))}
                />
              </div>
              <div className="grid gap-1.5 text-xs font-medium text-slate-700">
                <span>Subkategori</span>
                <MultiSelect
                  ariaLabel="Subkategori"
                  value={draftProductFilters.subcategory}
                  onChange={(value) => {
                    setDraftProductFilters((current) => ({
                      ...current,
                      subcategory: value,
                    }));
                  }}
                  options={productSubcategories.map((option) => ({
                    value: option,
                    label: option,
                  }))}
                  disabled={productSubcategories.length === 0}
                  emptyLabel="Semua"
                />
              </div>
              <div className="grid gap-1.5 text-xs font-medium text-slate-700">
                <span>Pengunggah</span>
                <MultiSelect
                  ariaLabel="Pengunggah"
                  searchable
                  selectAllLabel="Semua"
                  value={draftProductFilters.uploader}
                  onChange={(value) => {
                    setDraftProductFilters((current) => ({
                      ...current,
                      uploader: value,
                    }));
                  }}
                  options={[
                    ...new Set(rows.map((row) => row.uploader).filter(Boolean)),
                  ]
                    .sort((left, right) => left.localeCompare(right))
                    .map((uploader) => ({
                      value: uploader,
                      label: uploader,
                    }))}
                />
              </div>
              <div className="grid gap-1.5 text-xs font-medium text-slate-700">
                <span>Status</span>
                <MultiSelect
                  ariaLabel="Status"
                  value={draftProductFilters.status}
                  onChange={(value) => {
                    setDraftProductFilters((current) => ({
                      ...current,
                      status: value,
                    }));
                  }}
                  options={[
                    { value: "Aktif", label: "Aktif" },
                    { value: "Nonaktif", label: "Nonaktif" },
                  ]}
                />
              </div>
              <div className="grid gap-1.5 text-xs font-medium text-slate-700">
                <span>Format</span>
                <MultiSelect
                  ariaLabel="Format"
                  value={draftProductFilters.fileType}
                  onChange={(value) => {
                    setDraftProductFilters((current) => ({
                      ...current,
                      fileType: value,
                    }));
                  }}
                  options={[
                    { value: "zip", label: "ZIP" },
                    { value: "rar", label: "RAR" },
                  ]}
                />
              </div>
            </div>
          </section>

          <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Reset filter produk"
              title="Reset"
              onClick={() => setDraftProductFilters({ ...emptyProductFilters })}
              disabled={!hasActiveDraftProductFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
            <Button type="submit" size="sm">Terapkan</Button>
          </footer>
        </form>
      </Modal>

      <Modal
        open={modalOpen}
        size={
          isAdmins ||
          isProducts ||
          isNotifications ||
          isSliders ||
          isPromotions ||
          isCategories
            ? "compact"
            : "default"
        }
        title={
          isPromotions
            ? promotionKind
            : isAdmins
              ? editing
                ? "Edit Admin"
                : "Tambah Admin"
              : isCategories
                ? editing
                  ? categoryType === "child"
                    ? "Edit Sub-Kategori"
                    : "Edit Kategori"
                  : categoryType === "child"
                    ? "Tambah Sub-Kategori"
                    : "Tambah Kategori"
              : editing
                ? "Edit"
                : "Tambah"
        }
        onClose={() => setModalOpen(false)}
      >
        <form
          onSubmit={saveRow}
          className={`grid ${
            isAdmins ||
            isProducts ||
            isNotifications ||
            isSliders ||
            isPromotions ||
            isCategories
              ? "gap-2.5"
              : "gap-3"
          } ${
            isProducts || isPromotions ? "sm:grid-cols-2" : ""
          }`}
        >
          {visibleFields.map((field) => (
            <label
              key={field.key}
              className={`grid gap-1.5 text-xs font-medium text-slate-700 ${
                isProducts &&
                ["name", "description", "file", "cover"].includes(field.key)
                  ? "sm:col-span-2"
                  : ""
              }`}
            >
              {field.label}
              {field.type === "multi-select" ? (
                <MultiSelect
                  ariaLabel={field.label}
                  searchable
                  emptyLabel="Pilih customer"
                  selectAllLabel="Semua"
                  value={getRecipientIds(formValues[field.key])}
                  onChange={(value) => {
                    setFormError("");
                    setFormValues((current) => ({
                      ...current,
                      [field.key]: value.join("|"),
                    }));
                  }}
                  options={notificationRecipientOptions}
                />
              ) : field.type === "select" ? (
                <Select
                  required={
                    (field.required ||
                      (isCategories &&
                        field.key === "parent" &&
                        categoryType === "child")) &&
                    !(field.key === "subcategory" &&
                      (isProducts
                        ? productSubcategoryOptions.length === 0
                        : getFieldOptions(field, formValues).length === 0))
                  }
                  disabled={
                    (field.key === "subcategory" &&
                      (isProducts
                        ? productSubcategoryOptions.length === 0
                        : getFieldOptions(field, formValues).length === 0)) ||
                    (isProducts &&
                      field.key === "category" &&
                      productCategoryOptions.length === 0) ||
                    (isProducts &&
                      editing !== null &&
                      ["category", "subcategory"].includes(field.key)) ||
                    (isCategories &&
                      field.key === "parent" &&
                      editing !== null) ||
                    (isCategories &&
                      field.key === "parent" &&
                      categoryType === "child" &&
                      parentCategoryOptions.length === 0)
                  }
                  value={formValues[field.key] ?? ""}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setFormError("");
                    setFormValues((current) => ({
                      ...current,
                      [field.key]: value,
                      ...(field.key === "category" ? { subcategory: "" } : {}),
                      ...(isPromotions && field.key === "scope"
                        ? { category: "", subcategory: "", product: "" }
                        : {}),
                    }));
                  }}
                >
                  <option value="">
                    {isCategories &&
                    field.key === "parent" &&
                    categoryType === "child"
                      ? "Pilih induk"
                      : "Pilih"}
                  </option>
                  {(isCategories && field.key === "parent"
                    ? categoryType === "child"
                      ? parentCategoryOptions
                      : ["—"]
                    : isProducts &&
                        editing !== null &&
                        ["category", "subcategory"].includes(field.key)
                      ? [formValues[field.key] ?? ""].filter(Boolean)
                    : isProducts && field.key === "category"
                      ? productCategoryOptions.map((category) => category.name)
                    : isProducts && field.key === "subcategory"
                      ? productSubcategoryOptions.map((category) => category.name)
                    : getFieldOptions(field, formValues)
                  ).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              ) : field.type === "textarea" ? (
                <textarea
                  required={field.required}
                  rows={4}
                  value={formValues[field.key] ?? ""}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setFormValues((current) => ({
                      ...current,
                      [field.key]: value,
                    }));
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
                />
              ) : (
                <Input
                  type={field.type ?? "text"}
                  required={
                    field.required &&
                    !(
                      (editing && field.key === "password") ||
                      (editing &&
                        field.type === "file" &&
                        (isProducts
                          ? Boolean(editing[field.key])
                          : isCategories
                            ? Boolean(editing.iconData)
                            : true)) ||
                      (isCategories &&
                        editing !== null &&
                        field.key === "slug" &&
                        !editing.slug)
                    )
                  }
                  pattern={field.pattern}
                  value={field.type === "file" ? undefined : formValues[field.key] ?? ""}
                  onChange={(event) => {
                    if (isCategories && field.key === "icon") {
                      setFormError("");
                      const file = event.currentTarget.files?.[0];
                      const requestId = ++categoryImageRequest.current;
                      setCategoryImagePreview("");
                      setCategoryImageError("");
                      if (!file) return;
                      if (
                        ![
                          "image/svg+xml",
                          "image/jpeg",
                          "image/png",
                          "image/webp",
                        ].includes(file.type)
                      ) {
                        setCategoryImageError(
                          "Ikon kategori harus berupa SVG, JPG, PNG, atau WebP.",
                        );
                        return;
                      }

                      setFormValues((current) => ({
                        ...current,
                        [field.key]: "",
                      }));
                      void readSquareImage(file)
                        .then((preview) => {
                          if (requestId !== categoryImageRequest.current) return;
                          setCategoryImagePreview(preview);
                          setFormValues((current) => ({
                            ...current,
                            [field.key]: file.name,
                            iconData: preview,
                          }));
                        })
                        .catch((error: unknown) => {
                          if (requestId !== categoryImageRequest.current) return;
                          setCategoryImageError(
                            error instanceof Error
                              ? error.message
                              : "Gambar kategori tidak dapat digunakan.",
                          );
                        });
                      return;
                    }

                    if (isSliders && field.key === "image") {
                      setSliderImageFile(event.currentTarget.files?.[0] ?? null);
                    }
                    if (isProducts && field.key === "file") {
                      setProductFile(event.currentTarget.files?.[0] ?? null);
                    }
                    if (isProducts && field.key === "cover") {
                      const file = event.currentTarget.files?.[0] ?? null;
                      if (
                        file &&
                        !["image/jpeg", "image/png", "image/webp"].includes(
                          file.type,
                        )
                      ) {
                        setProductCoverFile(null);
                        setProductCoverError(
                          "Foto sampul harus JPEG, PNG, atau WebP.",
                        );
                        event.currentTarget.value = "";
                        setFormError("Foto sampul harus JPEG, PNG, atau WebP.");
                        return;
                      }
                      setProductCoverFile(file);
                      setProductCoverError("");
                    }
                    const value =
                      field.type === "file"
                        ? event.currentTarget.files?.[0]?.name ?? ""
                        : event.currentTarget.value;
                    setFormError("");
                    setFormValues((current) => ({
                      ...current,
                      [field.key]: value,
                    }));
                  }}
                  accept={field.accept}
                />
              )}
              {isProducts &&
                !editing &&
                field.key === "category" &&
                productCategoryOptions.length === 0 && (
                  <span
                    role={categoryOptionsError ? "alert" : "status"}
                    className="text-xs font-normal text-rose-700"
                  >
                    {apiLoading
                      ? "Memuat kategori…"
                      : categoryOptionsError || "Belum ada kategori dengan subkategori."}
                  </span>
                )}
              {isProducts &&
                !editing &&
                field.key === "subcategory" &&
                formValues.category &&
                productSubcategoryOptions.length === 0 && (
                  <span className="text-xs font-normal text-rose-700">
                    Kategori ini belum memiliki subkategori.
                  </span>
                )}
              {isCategories &&
                field.key === "parent" &&
                categoryType === "child" &&
                parentCategoryOptions.length === 0 && (
                  <span className="text-xs font-normal text-rose-700">
                    Tambahkan kategori induk terlebih dahulu.
                  </span>
                )}
              {isCategories && field.key === "icon" && (
                <>
                  <span className="text-xs font-normal text-slate-500">
                    Format dan resolusi bebas; gambar harus persegi dengan rasio 1:1.
                  </span>
                  {categoryImagePreview && (
                    // This preview may be a relative URL from the API or a local data URL.
                    <img
                      src={categoryImagePreview}
                      alt="Pratinjau gambar kategori"
                      loading="lazy"
                      decoding="async"
                      className="size-16 rounded-lg object-cover"
                    />
                  )}
                  {categoryImageError && (
                    <span role="alert" className="text-xs font-normal text-rose-700">
                      {categoryImageError}
                    </span>
                  )}
                </>
              )}
              {isAdmins && field.key === "username" && (
                <span
                  className={`flex items-center gap-1.5 text-xs font-normal ${
                    !adminUsername
                      ? "text-slate-500"
                      : canUseAdminUsername
                        ? "text-slate-600"
                        : "text-rose-700"
                  }`}
                  aria-live="polite"
                >
                  {!adminUsername ? (
                    "Email otomatis: username@diginala.com"
                  ) : canUseAdminUsername ? (
                    <>
                      <span>{adminUsername}@diginala.com</span>
                      <CheckCircle2
                        size={14}
                        className="text-[#171717]"
                        aria-hidden="true"
                      />
                      <span>Tersedia!</span>
                    </>
                  ) : (
                    <>
                      <X size={14} aria-hidden="true" />
                      {adminUsernameFormatValid
                        ? `${adminUsername}@diginala.com tidak tersedia`
                        : "Format username tidak valid"}
                    </>
                  )}
                </span>
              )}
              {field.type === "file" && editing && editing[field.key] && (
                <span className="text-xs font-normal text-slate-500">
                  File tersimpan: {editing[field.key]}
                </span>
              )}
              {field.type === "file" &&
                editing &&
                formValues[field.key] !== editing[field.key] &&
                formValues[field.key] && (
                  <span className="text-xs font-normal text-slate-500">
                    File baru: {formValues[field.key]}
                  </span>
                )}
              {field.type === "file" && !editing && formValues[field.key] && (
                <span className="text-xs font-normal text-slate-500">
                  File dipilih: {formValues[field.key]}
                </span>
              )}
            </label>
          ))}
          {formError && (
            <p
              role="alert"
              className={`m-0 text-xs text-rose-700 ${
                isProducts || isPromotions ? "sm:col-span-2" : ""
              }`}
            >
              {formError}
            </p>
          )}
          <div
            className={`flex justify-end gap-2 border-t border-slate-100 ${
              isAdmins ||
              isProducts ||
              isNotifications ||
              isSliders ||
              isPromotions ||
              isCategories
                ? "pt-3"
                : "pt-4"
            } ${
              isProducts || isPromotions ? "sm:col-span-2" : ""
            }`}
          >
            <Button
              variant="outline"
              size={
                isAdmins ||
                isProducts ||
                isNotifications ||
                isSliders ||
                isPromotions ||
                isCategories
                  ? "sm"
                  : "md"
              }
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              size={
                isAdmins || isProducts || isNotifications || isSliders
                  ? "sm"
                  : "md"
              }
              disabled={apiMutationLoading}
            >
              <Check size={15} aria-hidden="true" />
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleteId !== null}
        size={isPromotions || isCategories ? "compact" : "default"}
        title="Hapus"
        onClose={() => setDeleteId(null)}
      >
        <p className="text-sm text-slate-600">
          {isCategories || deletingApiProduct
            ? "Data akan dihapus dari server CMS."
            : "Data yang dipilih akan dihapus dari tampilan ini."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteId(null)}>
            Batal
          </Button>
          <Button
            variant="danger-ghost"
            size="icon"
            onClick={() => void deleteRow()}
            disabled={apiMutationLoading}
            aria-label={`Konfirmasi hapus ${config.noun}`}
            title="Hapus"
          >
            <Trash2 size={17} aria-hidden="true" />
          </Button>
        </div>
      </Modal>

      <Modal
        open={bulkDeleteOpen}
        size={isPromotions || isCategories ? "compact" : "default"}
        title="Hapus"
        onClose={() => setBulkDeleteOpen(false)}
      >
        <p className="text-sm text-slate-600">
          {selected.length}{" "}
          {isCustomers
            ? "pelanggan"
            : isAdmins
              ? "admin"
              : isNotifications
                ? "notifikasi"
                : isSliders
                  ? "slider"
                  : isPromotions
                    ? "promosi"
                    : isCategories
                      ? "kategori"
                      : "produk"}{" "}
          {isCategories ||
          (isProducts &&
            rows.some(
              (row) =>
                selected.includes(row.id) && row.apiRecord === "true",
            ))
            ? "akan dihapus dari server CMS; entri lokal yang belum tersimpan akan dibersihkan dari tampilan ini."
            : "akan dihapus dari tampilan ini."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setBulkDeleteOpen(false)}>
            Batal
          </Button>
          <Button
            variant="danger-ghost"
            size="icon"
            onClick={() => {
              void deleteSelected();
              setBulkDeleteOpen(false);
            }}
            disabled={apiMutationLoading}
            aria-label={`Hapus ${
              isCustomers
                ? "pelanggan"
                : isAdmins
                  ? "admin"
                  : statusRecordLabel
            } terpilih`}
            title="Hapus"
          >
            <Trash2 size={17} aria-hidden="true" />
          </Button>
        </div>
      </Modal>

      <AdminPermissionsModal
        open={isAdmins && permissionTarget !== null}
        admin={permissionTarget}
        onClose={() => setPermissionTarget(null)}
        onSaved={() => {
          setReloadCount((c) => c + 1);
        }}
      />
    </>
  );
}

export function ManagementPageView({ section }: { section: string }) {
  return <ManagementPage section={section} />;
}
