import {
  MaterialRequisition,
  PurchaseOrder,
  PurchaseRequisition,
} from '../types/erp';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatDateID(isoDate?: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(baseDateISO: string, days: number): string {
  const date = new Date(baseDateISO);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function generateNextDocNumber(
  prefix: 'MR' | 'PR' | 'PO',
  existingNumbers: string[]
): string {
  const year = '2026';
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const match = num.match(pattern);
    if (match) {
      const val = parseInt(match[1], 10);
      if (val > maxSeq) maxSeq = val;
    }
  }
  const next = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}-${year}-${next}`;
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface ActiveOrderWarning {
  docNumber: string;
  docType: 'MR' | 'PR' | 'PO';
  status: string;
}

/**
 * Checks whether a material already has an active (unfinished) MR, PR, or PO
 * to warn users against accidental double ordering.
 */
export function findActiveOrdersForMaterial(
  materialId: string,
  mrs: MaterialRequisition[],
  prs: PurchaseRequisition[],
  pos: PurchaseOrder[]
): ActiveOrderWarning[] {
  const warnings: ActiveOrderWarning[] = [];

  for (const mr of mrs) {
    if (mr.status === 'Diajukan' && mr.items.some((i) => i.materialId === materialId)) {
      warnings.push({ docNumber: mr.docNumber, docType: 'MR', status: mr.status });
    }
  }

  for (const pr of prs) {
    if (
      (pr.status === 'Menunggu Approval' || pr.status === 'Disetujui') &&
      pr.items.some((i) => i.materialId === materialId)
    ) {
      warnings.push({ docNumber: pr.docNumber, docType: 'PR', status: pr.status });
    }
  }

  for (const po of pos) {
    if (
      (po.status === 'Menunggu Approval' || (po.status === 'Approved' && !po.warehouseConfirmed)) &&
      po.items.some((i) => i.materialId === materialId)
    ) {
      warnings.push({ docNumber: po.docNumber, docType: 'PO', status: po.status });
    }
  }

  return warnings;
}
