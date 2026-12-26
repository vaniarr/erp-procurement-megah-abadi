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

export type MRStatus = 'Diajukan' | 'Diproses ke PR';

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
}

export type POStatus = 'Menunggu Approval' | 'Approved' | 'Ditolak';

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
  paymentTerms: 'COD' | 'Net 14' | 'Net 30';
  items: POItem[];
  totalAmount: number;
  status: POStatus;
  notes: string;
  decisionNote?: string;
  decisionAt?: string;
  warehouseConfirmed: boolean;
  warehouseConfirmedAt?: string;
  warehouseReceiverName?: string;
  warehouseConditionChecked?: boolean;
  financeConfirmed: boolean;
  financeConfirmedAt?: string;
  invoiceNumber?: string;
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
  | { type: 'MR'; id: string }
  | { type: 'PR'; id: string }
  | { type: 'PO'; id: string };

export interface ERPState {
  materials: Material[];
  vendors: Vendor[];
  mrs: MaterialRequisition[];
  prs: PurchaseRequisition[];
  pos: PurchaseOrder[];
}
