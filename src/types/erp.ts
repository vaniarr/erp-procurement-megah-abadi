export type MaterialCategory = 'RM' | 'SC' | 'Pendukung';

export interface Material {
  id: string;
  code: string;
  name: string;
  category: MaterialCategory;
  currentStock: number;
  minStock: number;
  uom: string;
  standardPrice: number;
  vendorCategory: string;
}

export interface Vendor {
  id: string;
  code: string;
  name: string;
  category: string;
  priceIndex: number; // multiplier relative to material standardPrice (e.g. 0.97 - 1.03)
  estimatedPriceNote: string;
  leadTimeDays: number;
  rating: number; // 1 - 5
  contact: string;
}

export type MRStatus = 'Diajukan' | 'Diproses ke PR' | 'Ditolak';

export interface MRItem {
  materialId: string;
  materialCode: string;
  materialName: string;
  uom: string;
  qty: number;
}

export interface MaterialRequisition {
  id: string;
  docNumber: string; // MR-2026-XXX
  date: string;
  requester: string;
  department: 'Produksi' | 'Gudang';
  notes: string;
  items: MRItem[];
  status: MRStatus;
  linkedPrNumber?: string;
  validatedBy?: string;
  validatedAt?: string;
  rejectedAt?: string;
}

export type PRStatus =
  | 'Menunggu Approval'
  | 'Disetujui'
  | 'Ditolak'
  | 'Diproses ke PO';

export interface PRItem {
  materialId: string;
  materialCode: string;
  materialName: string;
  uom: string;
  qty: number;
  estimatedUnitPrice: number;
}

export interface PurchaseRequisition {
  id: string;
  docNumber: string; // PR-2026-XXX
  date: string;
  mrNumber: string;
  selectedVendorId: string;
  selectedVendorName: string;
  vendorPriceIndex: number;
  leadTimeDays: number;
  items: PRItem[];
  totalEstimated: number;
  status: PRStatus;
  linkedPoNumber?: string;
  notes: string;
  decisionNote?: string;
  decisionAt?: string;
  signedBy?: string;
  signedAt?: string;
}

export type POStatus = 'Menunggu Approval' | 'Approved' | 'Ditolak';

export type WarehousePOStatus = 'pending' | 'received' | 'rejected';

export type InvoiceRefType = 'VENDOR_INVOICE' | 'PO_REF';

export interface POItem {
  materialId: string;
  materialCode: string;
  materialName: string;
  uom: string;
  qty: number;
  unitPrice: number;
}

export interface PurchaseOrder {
  id: string;
  docNumber: string; // PO-2026-XXX
  date: string;
  mrNumber: string;
  prNumber: string;
  vendorId: string;
  vendorName: string;
  vendorContact: string;
  estimatedDeliveryDate: string;
  leadTimeDays: number;
  items: POItem[];
  totalAmount: number;
  status: POStatus;
  notes: string;
  decisionNote?: string;
  decisionAt?: string;
  signedBy?: string;
  signedAt?: string;
  // Warehouse reception & inspection
  warehouseStatus?: WarehousePOStatus;
  warehouseConfirmed: boolean;
  warehouseConfirmedAt?: string;
  warehouseReceiverName?: string;
  warehouseConditionChecked?: boolean;
  warehouseRejectReason?: string;
  warehouseRejectedQty?: number;
  warehouseRejectedNote?: string;
  warehouseRejectedAt?: string;
  // Finance invoice / payment
  financeConfirmed: boolean;
  financeConfirmedAt?: string;
  invoiceNumber?: string;
  invoiceRefType?: InvoiceRefType;
}

export type StockMovementType = 'IN' | 'OUT';
export type StockOutPurpose = 'Produksi' | 'Sampel / R&D' | 'Penyesuaian / Rusak';

export interface StockMovement {
  id: string;
  date: string;
  type: StockMovementType;
  materialId: string;
  materialCode: string;
  materialName: string;
  uom: string;
  qty: number;
  balanceAfter: number;
  reference: string; // PO number or purpose
  note?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message?: string;
}

export type NavSection =
  | 'dashboard'
  | 'master_data'
  | 'procurement'
  | 'warehouse'
  | 'finance';

export type ProcurementTab = 'mr' | 'pr' | 'po';

export type PrintDocRef =
  | { type: 'MR'; id: string; hidePrices?: boolean }
  | { type: 'PR'; id: string; hidePrices?: boolean }
  | { type: 'PO'; id: string; hidePrices?: boolean };

export interface ERPState {
  materials: Material[];
  vendors: Vendor[];
  mrs: MaterialRequisition[];
  prs: PurchaseRequisition[];
  pos: PurchaseOrder[];
  stockMovements: StockMovement[];
}
