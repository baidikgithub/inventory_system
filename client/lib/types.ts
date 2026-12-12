// Types mirror the FastAPI response schemas in server/app/schemas.

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  product_count: number;
  created_at: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
  product_count: number;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string | null;
  unit: string;
  unit_price: number;
  reorder_level: number;
  quantity_on_hand: number;
  is_active: boolean;
  is_low_stock: boolean;
  category_id: number | null;
  category_name: string | null;
  supplier_id: number | null;
  supplier_name: string | null;
  created_at: string;
  updated_at: string;
}

export type TransactionType = "RECEIPT" | "ISSUE" | "ADJUSTMENT";

export interface StockTransaction {
  id: number;
  type: TransactionType;
  product_id: number;
  product_sku: string;
  product_name: string;
  quantity: number;
  balance_after: number;
  unit_cost: number | null;
  supplier_id: number | null;
  supplier_name: string | null;
  purchase_order_id: number | null;
  po_number: string | null;
  reference: string | null;
  note: string | null;
  created_at: string;
}

export type PurchaseOrderStatus = "ORDERED" | "RECEIVED" | "CANCELLED";

export interface PurchaseOrderItem {
  id: number;
  product_id: number;
  product_sku: string;
  product_name: string;
  quantity: number;
  unit_cost: number;
  line_total: number;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  supplier_id: number;
  supplier_name: string;
  status: PurchaseOrderStatus;
  order_date: string;
  expected_date: string | null;
  received_at: string | null;
  notes: string | null;
  total_amount: number;
  items: PurchaseOrderItem[];
  created_at: string;
}

export interface LowStockItem {
  id: number;
  sku: string;
  name: string;
  quantity_on_hand: number;
  reorder_level: number;
  shortfall: number;
  unit: string;
  supplier_name: string | null;
}

export interface DashboardSummary {
  total_products: number;
  active_products: number;
  total_suppliers: number;
  total_stock_units: number;
  total_stock_value: number;
  low_stock_count: number;
  out_of_stock_count: number;
  open_purchase_orders: number;
  low_stock_items: LowStockItem[];
  recent_transactions: StockTransaction[];
}

// ---- request payloads ----------------------------------------------------------------------

export interface ProductInput {
  sku: string;
  name: string;
  description?: string | null;
  unit: string;
  unit_price: number;
  reorder_level: number;
  category_id: number | null;
  supplier_id: number | null;
  is_active: boolean;
  initial_quantity?: number;
}

export interface SupplierInput {
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_active: boolean;
}

export interface CategoryInput {
  name: string;
  description?: string | null;
}

export interface ReceiptInput {
  product_id: number;
  quantity: number;
  unit_cost?: number | null;
  supplier_id?: number | null;
  reference?: string | null;
  note?: string | null;
}

export interface IssueInput {
  product_id: number;
  quantity: number;
  reference?: string | null;
  note?: string | null;
}

export interface AdjustmentInput {
  product_id: number;
  quantity: number;
  note: string;
  reference?: string | null;
}

export interface PurchaseOrderInput {
  supplier_id: number;
  order_date?: string;
  expected_date?: string | null;
  notes?: string | null;
  items: { product_id: number; quantity: number; unit_cost: number }[];
}

export type UserRole = "MANAGER" | "STAFF";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

/** `signed_in` is false when a manager still has to approve the new account. */
export interface SignUpResult extends User {
  signed_in: boolean;
}

export interface UserUpdate {
  role?: UserRole;
  is_active?: boolean;
}

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
}

export interface SignInInput {
  email: string;
  password: string;
}
