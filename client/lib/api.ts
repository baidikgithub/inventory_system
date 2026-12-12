import type {
  AdjustmentInput,
  Category,
  CategoryInput,
  DashboardSummary,
  IssueInput,
  Page,
  Product,
  ProductInput,
  PurchaseOrder,
  PurchaseOrderInput,
  PurchaseOrderStatus,
  ReceiptInput,
  StockTransaction,
  Supplier,
  SignInInput,
  SignUpInput,
  SignUpResult,
  SupplierInput,
  TransactionType,
  User,
  UserUpdate,
} from "./types";

/**
 * Base URL of the API. Defaults to "/api" on the same origin, which Next.js
 * proxies to the FastAPI server (see next.config.ts). Set NEXT_PUBLIC_API_URL
 * only to call a server directly (it then needs CORS to allow this origin).
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/$/, "");

export interface FieldError {
  field: string;
  message: string;
}

/** Error thrown for any non-2xx response, carrying the server's {error: {code, message, details}}. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Field-level messages for validation errors, keyed by field name. */
  get fieldErrors(): Record<string, string> {
    if (this.code !== "validation_error" || !Array.isArray(this.details)) {
      const field = (this.details as { field?: string } | undefined)?.field;
      return field ? { [field]: this.message } : {};
    }
    const out: Record<string, string> = {};
    for (const d of this.details as FieldError[]) {
      const key = d.field.split(".")[0] || "form";
      out[key] ??= d.message.replace(/^Value error, /, "");
    }
    return out;
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

function buildUrl(path: string, query?: Query) {
  const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
  const url = new URL(API_URL + path, base);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  return url.toString();
}

/** Paths a signed-out visitor may use; the app shell redirects to sign-in from anywhere else. */
export const AUTH_PATHS = ["/signin", "/signup"];

let redirecting = false;

/**
 * The session is missing or expired: clear the (stale) cookie on the server, then go to sign-in and
 * come back here afterwards. Clearing first matters: the Next.js proxy sends visitors that still
 * have a cookie away from /signin, which would otherwise loop.
 */
function handleUnauthorized() {
  if (typeof window === "undefined" || redirecting || AUTH_PATHS.includes(window.location.pathname)) return;
  redirecting = true;
  const next = window.location.pathname + window.location.search;
  fetch(buildUrl("/auth/signout"), { method: "POST" })
    .catch(() => {})
    .finally(() => window.location.replace(`/signin?next=${encodeURIComponent(next)}`));
}

function unreachable() {
  return new ApiError(
    0,
    "network_error",
    "Cannot reach the inventory server. Start it with: cd server; .venv\\Scripts\\python -m uvicorn app.main:app --port 8000",
  );
}

async function request<T>(method: string, path: string, opts: { query?: Query; body?: unknown } = {}) {
  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw unreachable();
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error;
    // No {error} body on a 5xx means the proxy could not reach FastAPI.
    if (!err && res.status >= 500) throw unreachable();
    // Signed out or session expired (but not a wrong password on the sign-in form itself).
    if (res.status === 401 && path !== "/auth/signin" && path !== "/auth/signup") handleUnauthorized();
    throw new ApiError(
      res.status,
      err?.code ?? "http_error",
      err?.message ?? `Request failed with status ${res.status}`,
      err?.details,
    );
  }
  return data as T;
}

const get = <T>(path: string, query?: Query) => request<T>("GET", path, { query });
const post = <T>(path: string, body?: unknown) => request<T>("POST", path, { body });
const put = <T>(path: string, body: unknown) => request<T>("PUT", path, { body });
const del = (path: string) => request<void>("DELETE", path);

export interface ListParams {
  page?: number;
  page_size?: number;
  q?: string;
}

export const api = {
  auth: {
    me: () => get<User>("/auth/me"),
    signIn: (body: SignInInput) => post<User>("/auth/signin", body),
    signUp: (body: SignUpInput) => post<SignUpResult>("/auth/signup", body),
    signOut: () => post<void>("/auth/signout"),
  },
  users: {
    list: () => get<User[]>("/users"),
    update: (id: number, body: UserUpdate) => request<User>("PATCH", `/users/${id}`, { body }),
  },
  dashboard: () => get<DashboardSummary>("/dashboard/summary"),

  categories: {
    list: (q?: string) => get<Category[]>("/categories", { q }),
    create: (body: CategoryInput) => post<Category>("/categories", body),
    update: (id: number, body: Partial<CategoryInput>) => put<Category>(`/categories/${id}`, body),
    remove: (id: number) => del(`/categories/${id}`),
  },

  suppliers: {
    list: (params: ListParams & { is_active?: boolean } = {}) => get<Page<Supplier>>("/suppliers", { ...params }),
    get: (id: number) => get<Supplier>(`/suppliers/${id}`),
    create: (body: SupplierInput) => post<Supplier>("/suppliers", body),
    update: (id: number, body: Partial<SupplierInput>) => put<Supplier>(`/suppliers/${id}`, body),
    remove: (id: number) => del(`/suppliers/${id}`),
  },

  products: {
    list: (
      params: ListParams & {
        category_id?: number;
        supplier_id?: number;
        stock_status?: "all" | "low" | "out" | "in";
        is_active?: boolean;
        sort?: string;
      } = {},
    ) => get<Page<Product>>("/products", { ...params }),
    get: (id: number) => get<Product>(`/products/${id}`),
    create: (body: ProductInput) => post<Product>("/products", body),
    update: (id: number, body: Partial<ProductInput>) => put<Product>(`/products/${id}`, body),
    remove: (id: number) => del(`/products/${id}`),
    history: (id: number, page = 1) =>
      get<Page<StockTransaction>>(`/products/${id}/transactions`, { page, page_size: 10 }),
  },

  stock: {
    receive: (body: ReceiptInput) => post<StockTransaction>("/stock/receipts", body),
    issue: (body: IssueInput) => post<StockTransaction>("/stock/issues", body),
    adjust: (body: AdjustmentInput) => post<StockTransaction>("/stock/adjustments", body),
  },

  transactions: {
    list: (
      params: ListParams & {
        product_id?: number;
        type?: TransactionType;
        supplier_id?: number;
        date_from?: string;
        date_to?: string;
      } = {},
    ) => get<Page<StockTransaction>>("/transactions", { ...params }),
  },

  purchaseOrders: {
    list: (params: ListParams & { status?: PurchaseOrderStatus; supplier_id?: number } = {}) =>
      get<Page<PurchaseOrder>>("/purchase-orders", { ...params }),
    get: (id: number) => get<PurchaseOrder>(`/purchase-orders/${id}`),
    create: (body: PurchaseOrderInput) => post<PurchaseOrder>("/purchase-orders", body),
    update: (id: number, body: Partial<PurchaseOrderInput>) => put<PurchaseOrder>(`/purchase-orders/${id}`, body),
    receive: (id: number) => post<PurchaseOrder>(`/purchase-orders/${id}/receive`),
    cancel: (id: number) => post<PurchaseOrder>(`/purchase-orders/${id}/cancel`),
    remove: (id: number) => del(`/purchase-orders/${id}`),
  },
};
