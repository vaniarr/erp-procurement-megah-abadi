import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileText,
  Plus,
  Printer,
  ShoppingCart,
  Star,
  XCircle,
} from 'lucide-react';
import {
  ERPState,
  Material,
  MaterialRequisition,
  PrintDocRef,
  ProcurementTab,
  PurchaseOrder,
  PurchaseRequisition,
} from '../types/erp';
import {
  createId,
  findActiveOrdersForMaterial,
  formatDateID,
  formatNumber,
  formatRupiah,
  generateNextDocNumber,
  todayISO,
} from '../utils/format';
import { hitungEstimasiKirim } from '../utils/deliveryDate';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

interface ProcurementFlowViewProps {
  state: ERPState;
  activeTab: ProcurementTab;
  onTabChange: (tab: ProcurementTab) => void;
  prefillMRMaterial: Material | null;
  onClearPrefillMRMaterial: () => void;
  onCreateMR: (mr: MaterialRequisition) => void;
  onCreatePR: (pr: PurchaseRequisition, sourceMrId: string) => void;
  onDecisionPR: (prId: string, approved: boolean, note: string) => void;
  onCreatePO: (po: PurchaseOrder, sourcePrId: string) => void;
  onDecisionPO: (poId: string, approved: boolean, note: string) => void;
  onOpenPrint: (ref: PrintDocRef) => void;
}

const TAB_GUIDE: Record<ProcurementTab, string> = {
  mr: 'Langkah 1: Ajukan permintaan material yang stoknya menipis, lalu klik "Proses ke PR" untuk meneruskan ke tahap berikutnya.',
  pr: 'Langkah 2: Bandingkan harga estimasi & lead time vendor, ajukan PR, lalu klik Approve atau Reject.',
  po: 'Langkah 3: Terbitkan PO dari PR yang sudah disetujui dan lakukan Approve agar otomatis muncul di Tampilan Warehouse & Tampilan Finance.',
};

export const ProcurementFlowView: React.FC<ProcurementFlowViewProps> = ({
  state,
  activeTab,
  onTabChange,
  prefillMRMaterial,
  onClearPrefillMRMaterial,
  onCreateMR,
  onCreatePR,
  onDecisionPR,
  onCreatePO,
  onDecisionPO,
  onOpenPrint,
}) => {
  // ---- MR Form Modal ----
  const [mrModalOpen, setMrModalOpen] = useState(false);
  const [mrDept, setMrDept] = useState<'Produksi' | 'Gudang'>('Produksi');
  const [mrRequester, setMrRequester] = useState('Budi Santoso');
  const [mrMaterialId, setMrMaterialId] = useState('');
  const [mrQty, setMrQty] = useState(100);
  const [mrNotes, setMrNotes] = useState('');

  // ---- PR Form Modal ----
  const [prModalOpen, setPrModalOpen] = useState(false);
  const [prSourceMrId, setPrSourceMrId] = useState('');
  const [prVendorId, setPrVendorId] = useState('');
  const [prNotes, setPrNotes] = useState('');

  // ---- PO Form Modal ----
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poSourcePrId, setPoSourcePrId] = useState('');
  const [poNotes, setPoNotes] = useState('');

  // ---- Simple Approve / Reject note modal ----
  const [decisionTarget, setDecisionTarget] = useState<{
    kind: 'PR' | 'PO';
    id: string;
    docNumber: string;
    approved: boolean;
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');

  // Triggered when clicking [+ Buat MR] from Dashboard or Master Material
  useEffect(() => {
    if (prefillMRMaterial) {
      const suggestedQty = Math.max(
        prefillMRMaterial.minStock - prefillMRMaterial.currentStock + 50,
        10
      );
      setMrDept('Gudang');
      setMrRequester('Budi Santoso');
      setMrMaterialId(prefillMRMaterial.id);
      setMrQty(suggestedQty);
      setMrNotes(
        prefillMRMaterial.currentStock <= prefillMRMaterial.minStock
          ? `Restock karena stok (${formatNumber(prefillMRMaterial.currentStock)}) mencapai/di bawah batas minimum (${formatNumber(prefillMRMaterial.minStock)} ${prefillMRMaterial.uom}).`
          : ''
      );
      onTabChange('mr');
      setMrModalOpen(true);
      onClearPrefillMRMaterial();
    }
  }, [prefillMRMaterial, onClearPrefillMRMaterial, onTabChange]);

  const openNewMR = () => {
    const firstLow =
      state.materials.find((m) => m.currentStock <= m.minStock) ?? state.materials[0];
    setMrDept('Produksi');
    setMrRequester('Budi Santoso');
    setMrMaterialId(firstLow?.id ?? '');
    setMrQty(firstLow ? Math.max(firstLow.minStock - firstLow.currentStock + 50, 10) : 10);
    setMrNotes('');
    setMrModalOpen(true);
  };

  const selectedMrMaterial = state.materials.find((m) => m.id === mrMaterialId);
  const mrActiveWarnings = useMemo(() => {
    if (!mrMaterialId) return [];
    return findActiveOrdersForMaterial(mrMaterialId, state.mrs, state.prs, state.pos);
  }, [mrMaterialId, state.mrs, state.prs, state.pos]);

  const handleSubmitMR = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMrMaterial || mrQty <= 0) return;
    const newMR: MaterialRequisition = {
      id: createId('mr'),
      docNumber: generateNextDocNumber(
        'MR',
        state.mrs.map((m) => m.docNumber)
      ),
      date: todayISO(),
      requester: mrRequester.trim() || 'Budi Santoso',
      department: mrDept,
      notes: mrNotes.trim(),
      items: [
        {
          materialId: selectedMrMaterial.id,
          materialCode: selectedMrMaterial.code,
          materialName: selectedMrMaterial.name,
          uom: selectedMrMaterial.uom,
          qty: Number(mrQty),
        },
      ],
      status: 'Diajukan',
    };
    onCreateMR(newMR);
    setMrModalOpen(false);
  };

  // Start PR flow from a specific MR
  const startPRFromMR = (mr: MaterialRequisition) => {
    setPrSourceMrId(mr.id);
    setPrNotes(mr.notes);
    const mat = state.materials.find((m) => m.id === mr.items[0]?.materialId);
    const bestVendor =
      state.vendors
        .filter(
          (v) =>
            mat &&
            (v.category === mat.vendorCategory ||
              (mat.vendorCategory === 'Emas & Perak' &&
                v.category === 'Perak & Semi Component'))
        )
        .sort((a, b) => b.rating - a.rating)[0] ?? state.vendors[0];
    setPrVendorId(bestVendor?.id ?? '');
    onTabChange('pr');
    setPrModalOpen(true);
  };

  const prSourceMr = state.mrs.find((m) => m.id === prSourceMrId);
  const prCandidateVendors = useMemo(() => {
    if (!prSourceMr) return [];
    const mat = state.materials.find((m) => m.id === prSourceMr.items[0]?.materialId);
    return state.vendors
      .map((v) => {
        const isMatch =
          mat &&
          (v.category === mat.vendorCategory ||
            (mat.vendorCategory === 'Emas & Perak' &&
              v.category === 'Perak & Semi Component'));
        const estTotal = prSourceMr.items.reduce((sum, item) => {
          const m = state.materials.find((x) => x.id === item.materialId);
          return sum + Math.round((m?.standardPrice ?? 0) * v.priceIndex) * item.qty;
        }, 0);
        return { vendor: v, isMatch: Boolean(isMatch), estTotal };
      })
      .sort((a, b) => {
        if (a.isMatch !== b.isMatch) return a.isMatch ? -1 : 1;
        return a.vendor.leadTimeDays - b.vendor.leadTimeDays;
      });
  }, [prSourceMr, state.materials, state.vendors]);

  const handleSubmitPR = (e: React.FormEvent) => {
    e.preventDefault();
    const mr = state.mrs.find((m) => m.id === prSourceMrId);
    const vendor = state.vendors.find((v) => v.id === prVendorId);
    if (!mr || !vendor) return;

    const items = mr.items.map((i) => {
      const m = state.materials.find((x) => x.id === i.materialId);
      const unitPrice = Math.round((m?.standardPrice ?? 0) * vendor.priceIndex);
      return {
        materialId: i.materialId,
        materialCode: i.materialCode,
        materialName: i.materialName,
        uom: i.uom,
        qty: i.qty,
        estimatedUnitPrice: unitPrice,
      };
    });

    const newPR: PurchaseRequisition = {
      id: createId('pr'),
      docNumber: generateNextDocNumber(
        'PR',
        state.prs.map((p) => p.docNumber)
      ),
      date: todayISO(),
      mrNumber: mr.docNumber,
      selectedVendorId: vendor.id,
      selectedVendorName: vendor.name,
      vendorPriceIndex: vendor.priceIndex,
      leadTimeDays: vendor.leadTimeDays,
      items,
      totalEstimated: items.reduce((s, i) => s + i.qty * i.estimatedUnitPrice, 0),
      status: 'Menunggu Approval',
      notes: prNotes.trim(),
    };
    onCreatePR(newPR, mr.id);
    setPrModalOpen(false);
  };

  // Start PO flow from an approved PR
  const startPOFromPR = (pr: PurchaseRequisition) => {
    setPoSourcePrId(pr.id);
    setPoNotes(pr.notes);
    onTabChange('po');
    setPoModalOpen(true);
  };

  const poSourcePr = state.prs.find((p) => p.id === poSourcePrId);
  const poVendor = state.vendors.find((v) => v.id === poSourcePr?.selectedVendorId);
  const poPreviewEstimate = poSourcePr
    ? hitungEstimasiKirim(todayISO(), poVendor?.leadTimeDays ?? poSourcePr.leadTimeDays)
    : null;

  const handleSubmitPO = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSourcePr) return;
    const date = todayISO();
    const leadTime = poVendor?.leadTimeDays ?? poSourcePr.leadTimeDays;
    const estimate = hitungEstimasiKirim(date, leadTime);
    const poItems = poSourcePr.items.map((i) => ({
      materialId: i.materialId,
      materialCode: i.materialCode,
      materialName: i.materialName,
      uom: i.uom,
      qty: i.qty,
      unitPrice: i.estimatedUnitPrice,
    }));

    const newPO: PurchaseOrder = {
      id: createId('po'),
      docNumber: generateNextDocNumber(
        'PO',
        state.pos.map((p) => p.docNumber)
      ),
      date,
      mrNumber: poSourcePr.mrNumber,
      prNumber: poSourcePr.docNumber,
      vendorId: poSourcePr.selectedVendorId,
      vendorName: poSourcePr.selectedVendorName,
      vendorContact: poVendor?.contact ?? '-',
      estimatedDeliveryDate: estimate.tanggal,
      leadTimeDays: leadTime,
      items: poItems,
      totalAmount: poItems.reduce((s, i) => s + i.qty * i.unitPrice, 0),
      status: 'Menunggu Approval',
      notes: poNotes.trim(),
      warehouseStatus: 'pending',
      warehouseConfirmed: false,
      financeConfirmed: false,
    };

    onCreatePO(newPO, poSourcePr.id);
    setPoModalOpen(false);
  };

  const handleConfirmDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    if (decisionTarget.kind === 'PR') {
      onDecisionPR(decisionTarget.id, decisionTarget.approved, decisionNote.trim());
    } else {
      onDecisionPO(decisionTarget.id, decisionTarget.approved, decisionNote.trim());
    }
    setDecisionTarget(null);
    setDecisionNote('');
  };

  const mrOpenCount = state.mrs.filter((m) => m.status === 'Diajukan').length;
  const prPendingCount = state.prs.filter((p) => p.status === 'Menunggu Approval').length;
  const poPendingCount = state.pos.filter((p) => p.status === 'Menunggu Approval').length;

  const sortedMRs = [...state.mrs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber)
  );
  const sortedPRs = [...state.prs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber)
  );
  const sortedPOs = [...state.pos].sort(
    (a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber)
  );

  const openMRs = state.mrs.filter((m) => m.status === 'Diajukan');
  const approvedPRs = state.prs.filter((p) => p.status === 'Disetujui');

  return (
    <div className="space-y-5">
      {/* Sequential 3-Tab Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => onTabChange('mr')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'mr'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4 text-amber-600" />
            1. MR
            <span className="font-mono text-[11px] text-slate-500">({mrOpenCount})</span>
          </button>

          <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden sm:block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onTabChange('pr')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'pr'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCheck2 className="w-4 h-4 text-sky-600" />
            2. PR &amp; Pilih Vendor
            <span className="font-mono text-[11px] text-slate-500">({prPendingCount})</span>
          </button>

          <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden sm:block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onTabChange('po')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'po'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingCart className="w-4 h-4 text-teal-700" />
            3. PO &amp; Approval
            <span className="font-mono text-[11px] text-slate-500">({poPendingCount})</span>
          </button>
        </div>

        {/* Context primary action */}
        {activeTab === 'mr' && (
          <button
            type="button"
            onClick={openNewMR}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Buat MR Baru
          </button>
        )}
        {activeTab === 'pr' && (
          <button
            type="button"
            onClick={() => {
              const target = openMRs[0] ?? state.mrs[0];
              if (target) startPRFromMR(target);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Buat PR dari MR
          </button>
        )}
        {activeTab === 'po' && (
          <button
            type="button"
            onClick={() => {
              const target = approvedPRs[0] ?? state.prs[0];
              if (target) startPOFromPR(target);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Terbitkan PO dari PR
          </button>
        )}
      </div>

      {/* 1-sentence instruction banner */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-xs sm:text-sm text-slate-700 flex flex-wrap items-center justify-between gap-2">
        <span>{TAB_GUIDE[activeTab]}</span>
        <span className="text-[11px] text-slate-500">
          {activeTab === 'mr' && 'Pelaku: Staff Gudang / Produksi'}
          {activeTab === 'pr' && 'Buat PR: Staff Procurement · Approve/Reject: Manager'}
          {activeTab === 'po' && 'Terbitkan PO: Staff Procurement · Approve/Reject: Manager'}
        </span>
      </div>

      {/* TAB 1: MR */}
      {activeTab === 'mr' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="text-left py-2.5 pr-3">No. MR</th>
                  <th className="text-left py-2.5 px-3">Tanggal</th>
                  <th className="text-left py-2.5 px-3">Pemohon / Dept</th>
                  <th className="text-left py-2.5 px-3">Material &amp; Qty</th>
                  <th className="text-left py-2.5 px-3">Ref. PR</th>
                  <th className="text-left py-2.5 px-3">Status</th>
                  <th className="text-right py-2.5 pl-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedMRs.map((mr) => (
                  <tr key={mr.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {mr.docNumber}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateID(mr.date)}
                    </td>
                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                      <div className="font-medium text-slate-900">{mr.requester}</div>
                      <div className="text-slate-500">{mr.department}</div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-800">
                      {mr.items.map((item, idx) => (
                        <div key={idx} className="font-medium">
                          {item.materialName}{' '}
                          <span className="font-mono text-slate-600 tabular-nums">
                            ({formatNumber(item.qty)} {item.uom})
                          </span>
                        </div>
                      ))}
                      {mr.notes && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{mr.notes}</p>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-sky-700 whitespace-nowrap">
                      {mr.linkedPrNumber ?? '-'}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={mr.status} />
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {mr.status === 'Diajukan' && (
                          <button
                            type="button"
                            onClick={() => startPRFromMR(mr)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                          >
                            Proses ke PR
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenPrint({ type: 'MR', id: mr.id })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Lihat / Cetak PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: PR & Pilih Vendor */}
      {activeTab === 'pr' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="text-left py-2.5 pr-3">No. PR</th>
                  <th className="text-left py-2.5 px-3">Ref. MR</th>
                  <th className="text-left py-2.5 px-3">Material &amp; Qty</th>
                  <th className="text-left py-2.5 px-3">Vendor Terpilih</th>
                  <th className="text-right py-2.5 px-3">Est. Total</th>
                  <th className="text-left py-2.5 px-3">Status</th>
                  <th className="text-right py-2.5 pl-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedPRs.map((pr) => (
                  <tr key={pr.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {pr.docNumber}
                      <div className="text-[11px] font-sans font-normal text-slate-500 tabular-nums mt-0.5">
                        {formatDateID(pr.date)}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {pr.mrNumber}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-800">
                      {pr.items.map((item, idx) => (
                        <div key={idx} className="font-medium">
                          {item.materialName}{' '}
                          <span className="font-mono text-slate-600 tabular-nums">
                            ({formatNumber(item.qty)} {item.uom})
                          </span>
                        </div>
                      ))}
                      {pr.decisionNote && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Catatan Manager: {pr.decisionNote}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                      <div className="font-medium text-slate-900">{pr.selectedVendorName}</div>
                      <div className="text-[11px] text-slate-500">
                        Lead time {pr.leadTimeDays} hari
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(pr.totalEstimated)}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={pr.status} />
                      {pr.linkedPoNumber && (
                        <div className="font-mono text-[11px] text-sky-700 mt-1">
                          {pr.linkedPoNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {pr.status === 'Menunggu Approval' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionNote('');
                                setDecisionTarget({
                                  kind: 'PR',
                                  id: pr.id,
                                  docNumber: pr.docNumber,
                                  approved: true,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionNote('');
                                setDecisionTarget({
                                  kind: 'PR',
                                  id: pr.id,
                                  docNumber: pr.docNumber,
                                  approved: false,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-medium"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {pr.status === 'Disetujui' && (
                          <button
                            type="button"
                            onClick={() => startPOFromPR(pr)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
                          >
                            Terbitkan PO
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenPrint({ type: 'PR', id: pr.id })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Lihat / Cetak PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: PO & Approval */}
      {activeTab === 'po' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="text-left py-2.5 pr-3">No. PO</th>
                  <th className="text-left py-2.5 px-3">Ref. PR / MR</th>
                  <th className="text-left py-2.5 px-3">Vendor &amp; Material</th>
                  <th className="text-left py-2.5 px-3">Est. Kirim</th>
                  <th className="text-right py-2.5 px-3">Total Harga</th>
                  <th className="text-left py-2.5 px-3">Status</th>
                  <th className="text-right py-2.5 pl-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedPOs.map((po) => {
                  const est = hitungEstimasiKirim(po.date, po.leadTimeDays);
                  const whStatus = po.warehouseStatus ?? (po.warehouseConfirmed ? 'received' : 'pending');
                  return (
                    <tr key={po.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {po.docNumber}
                        <div className="text-[11px] font-sans font-normal text-slate-500 tabular-nums mt-0.5">
                          {formatDateID(po.date)}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        <div>{po.prNumber}</div>
                        <div className="text-[11px] text-slate-400">{po.mrNumber}</div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-semibold text-slate-900">{po.vendorName}</div>
                        <div className="text-slate-600 mt-0.5">
                          {po.items
                            .map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`)
                            .join(', ')}
                        </div>
                        {po.decisionNote && (
                          <div className="text-[11px] text-slate-400 mt-0.5">{po.decisionNote}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 tabular-nums">
                        <div className="font-medium whitespace-nowrap">{formatDateID(est.tanggal)}</div>
                        <div className="text-[11px] text-slate-400 whitespace-nowrap">
                          LT {po.leadTimeDays} hari
                        </div>
                        <div
                          className="text-[10px] text-slate-500 mt-0.5 max-w-[165px]"
                          title={est.skippedSummary}
                        >
                          {est.skippedSummary}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(po.totalAmount)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={po.status} />
                        {po.status === 'Approved' && (
                          <div className="mt-1.5 space-y-1">
                            {whStatus === 'rejected' ? (
                              <div>
                                <StatusBadge status="WH: Reject" />
                                {po.warehouseRejectReason && (
                                  <p className="text-[10px] text-rose-700 mt-0.5 max-w-[160px]">
                                    {po.warehouseRejectReason}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-500">
                                WH: {whStatus === 'received' ? 'Diterima' : 'Menunggu'}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-500">
                              Fin: {po.financeConfirmed ? 'Lunas' : 'Belum'}
                            </div>
                          </div>
                        )}
                      </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {po.status === 'Menunggu Approval' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionNote('');
                                setDecisionTarget({
                                  kind: 'PO',
                                  id: po.id,
                                  docNumber: po.docNumber,
                                  approved: true,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionNote('');
                                setDecisionTarget({
                                  kind: 'PO',
                                  id: po.id,
                                  docNumber: po.docNumber,
                                  approved: false,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-medium"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenPrint({ type: 'PO', id: po.id })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Lihat / Cetak PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Create MR Modal */}
      <Modal
        isOpen={mrModalOpen}
        onClose={() => setMrModalOpen(false)}
        title="Buat Material Requisition (MR)"
        subtitle={`Nomor otomatis: ${generateNextDocNumber(
          'MR',
          state.mrs.map((m) => m.docNumber)
        )} · Oleh: Staff Gudang / Produksi`}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMrModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="simple-mr-form"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              Simpan &amp; Ajukan MR
            </button>
          </>
        }
      >
        <form id="simple-mr-form" onSubmit={handleSubmitMR} className="space-y-4">
          {mrActiveWarnings.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Peringatan: Sudah ada pengajuan aktif!</p>
                <p className="text-amber-800 mt-0.5">
                  Material ini sedang diproses pada:{' '}
                  <span className="font-mono font-medium">
                    {mrActiveWarnings.map((w) => `${w.docNumber} (${w.status})`).join(', ')}
                  </span>
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pemohon</label>
              <input
                required
                value={mrRequester}
                onChange={(e) => setMrRequester(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Departemen</label>
              <select
                value={mrDept}
                onChange={(e) => setMrDept(e.target.value as 'Produksi' | 'Gudang')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Produksi">Produksi</option>
                <option value="Gudang">Gudang</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Pilih Material *
            </label>
            <select
              required
              value={mrMaterialId}
              onChange={(e) => setMrMaterialId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {state.materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.currentStock <= m.minStock ? '[Menipis] ' : ''}
                  {m.code} — {m.name} (Stok: {formatNumber(m.currentStock)} / Min:{' '}
                  {formatNumber(m.minStock)} {m.uom})
                </option>
              ))}
            </select>
            {selectedMrMaterial &&
              selectedMrMaterial.currentStock <= selectedMrMaterial.minStock && (
                <p className="text-[11px] text-rose-700 mt-1">
                  Stok saat ini ({formatNumber(selectedMrMaterial.currentStock)}{' '}
                  {selectedMrMaterial.uom}) mencapai / di bawah batas minimum (
                  {formatNumber(selectedMrMaterial.minStock)} {selectedMrMaterial.uom}).
                </p>
              )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Jumlah Diminta ({selectedMrMaterial?.uom ?? 'unit'}) *
            </label>
            <input
              type="number"
              min={1}
              required
              value={mrQty}
              onChange={(e) => setMrQty(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={mrNotes}
              onChange={(e) => setMrNotes(e.target.value)}
              placeholder="Alasan permintaan atau jadwal pemakaian produksi..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Create PR & Vendor Selection Modal */}
      <Modal
        isOpen={prModalOpen}
        onClose={() => setPrModalOpen(false)}
        title="Buat PR & Pilih Vendor"
        subtitle={`Nomor otomatis: ${generateNextDocNumber(
          'PR',
          state.prs.map((p) => p.docNumber)
        )} · Oleh: Staff Procurement`}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPrModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="simple-pr-form"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              Ajukan PR untuk Approval
            </button>
          </>
        }
      >
        <form id="simple-pr-form" onSubmit={handleSubmitPR} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Referensi MR (otomatis membawa material &amp; qty)
            </label>
            <select
              required
              value={prSourceMrId}
              onChange={(e) => {
                const found = state.mrs.find((m) => m.id === e.target.value);
                if (found) startPRFromMR(found);
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {state.mrs.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.docNumber} —{' '}
                  {m.items.map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`).join(', ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-800 mb-2">
              Perbandingan Harga &amp; Lead Time Vendor
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {prCandidateVendors.map(({ vendor, isMatch, estTotal }) => {
                const selected = vendor.id === prVendorId;
                return (
                  <button
                    key={vendor.id}
                    type="button"
                    onClick={() => setPrVendorId(vendor.id)}
                    className={`text-left p-3.5 rounded-lg border transition-colors ${
                      selected
                        ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600/30'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{vendor.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {vendor.category}
                          {isMatch ? ' · Rekomendasi' : ''}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-amber-700">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        {vendor.rating.toFixed(1)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-200/70 text-xs">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        Est. {formatRupiah(estTotal)}
                      </span>
                      <span className="text-right text-slate-600 tabular-nums">
                        <span className="block">Lead time {vendor.leadTimeDays} hari</span>
                        <span className="block text-[10px] text-slate-400">
                          Tiba ± {formatDateID(hitungEstimasiKirim(todayISO(), vendor.leadTimeDays).tanggal)}
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Catatan PR</label>
            <textarea
              rows={2}
              value={prNotes}
              onChange={(e) => setPrNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Create PO Modal */}
      <Modal
        isOpen={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Terbitkan Purchase Order (PO)"
        subtitle={`Nomor otomatis: ${generateNextDocNumber(
          'PO',
          state.pos.map((p) => p.docNumber)
        )} · Oleh: Staff Procurement`}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPoModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="simple-po-form"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              Terbitkan PO (Menunggu Approval)
            </button>
          </>
        }
      >
        <form id="simple-po-form" onSubmit={handleSubmitPO} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Referensi PR (otomatis membawa No. MR &amp; Vendor)
            </label>
            <select
              required
              value={poSourcePrId}
              onChange={(e) => setPoSourcePrId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {state.prs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.docNumber} (Ref {p.mrNumber}) — {p.selectedVendorName}
                </option>
              ))}
            </select>
          </div>

          {poSourcePr && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Rantai Dokumen</span>
                <span className="font-mono font-medium text-slate-900">
                  {poSourcePr.mrNumber} → {poSourcePr.docNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vendor Terpilih</span>
                <span className="font-semibold text-slate-900">
                  {poSourcePr.selectedVendorName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Material</span>
                <span className="text-slate-800">
                  {poSourcePr.items
                    .map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`)
                    .join(', ')}
                </span>
              </div>
              {poPreviewEstimate && (
                <div className="flex justify-between items-start gap-2">
                  <span className="text-slate-500">Estimasi Kirim</span>
                  <span className="text-right">
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatDateID(poPreviewEstimate.tanggal)}
                    </span>
                    <span className="block text-[10px] text-slate-500">
                      {poPreviewEstimate.skippedSummary}
                    </span>
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-semibold">
                <span>Total PO</span>
                <span className="font-mono text-teal-800 tabular-nums">
                  {formatRupiah(poSourcePr.totalEstimated)}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Catatan PO</label>
            <textarea
              rows={2}
              value={poNotes}
              onChange={(e) => setPoNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Approve / Reject Confirmation Modal */}
      <Modal
        isOpen={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={
          decisionTarget
            ? `${decisionTarget.approved ? 'Approve' : 'Reject'} ${decisionTarget.docNumber}`
            : ''
        }
        subtitle="Oleh: Manager Procurement"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDecisionTarget(null)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="decision-form"
              className={`px-4 py-2 text-xs font-medium text-white rounded-lg ${
                decisionTarget?.approved
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {decisionTarget?.approved ? 'Konfirmasi Approve' : 'Konfirmasi Reject'}
            </button>
          </>
        }
      >
        <form id="decision-form" onSubmit={handleConfirmDecision} className="space-y-3">
          <p className="text-xs text-slate-600">
            {decisionTarget?.kind === 'PO' && decisionTarget.approved
              ? 'PO yang disetujui otomatis tampil di halaman Info Warehouse & Finance.'
              : decisionTarget?.kind === 'PR' && decisionTarget.approved
              ? 'PR yang disetujui dapat langsung diterbitkan menjadi PO.'
              : 'Dokumen akan berstatus Ditolak.'}
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder={
                decisionTarget?.approved ? 'mis. Disetujui sesuai kebutuhan.' : 'mis. Perlu revisi vendor/qty.'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
