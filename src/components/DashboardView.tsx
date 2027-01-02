import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  FileCheck2,
  FileText,
  Printer,
  ShoppingCart,
  Warehouse,
} from 'lucide-react';
import {
  ERPState,
  Material,
  NavSection,
  PrintDocRef,
  ProcurementTab,
} from '../types/erp';
import { formatDateID, formatNumber, formatRupiah } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface DashboardViewProps {
  state: ERPState;
  onNavigate: (section: NavSection, subTab?: ProcurementTab | 'materials' | 'vendors') => void;
  onQuickCreateMR: (material: Material) => void;
  onOpenPrint: (ref: PrintDocRef) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onQuickCreateMR,
  onOpenPrint,
}) => {
  const lowStockMaterials = useMemo(
    () => state.materials.filter((m) => m.currentStock <= m.minStock),
    [state.materials]
  );

  const mrOpen = state.mrs.filter((m) => m.status === 'Diajukan').length;
  const prPending = state.prs.filter((p) => p.status === 'Menunggu Approval').length;
  const prApproved = state.prs.filter((p) => p.status === 'Disetujui').length;
  const poPending = state.pos.filter((p) => p.status === 'Menunggu Approval').length;
  const poApproved = state.pos.filter((p) => p.status === 'Approved').length;
  const poTotalValue = state.pos
    .filter((p) => p.status !== 'Ditolak')
    .reduce((acc, p) => acc + p.totalAmount, 0);

  const recentDocs = useMemo(() => {
    return [
      ...state.mrs.map((mr) => ({
        id: mr.id,
        type: 'MR' as const,
        docNumber: mr.docNumber,
        date: mr.date,
        detail: mr.items.map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`).join(', '),
        party: mr.department,
        amount: null as number | null,
        status: mr.status,
      })),
      ...state.prs.map((pr) => ({
        id: pr.id,
        type: 'PR' as const,
        docNumber: pr.docNumber,
        date: pr.date,
        detail: pr.items.map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`).join(', '),
        party: pr.selectedVendorName,
        amount: pr.totalEstimated,
        status: pr.status,
      })),
      ...state.pos.map((po) => ({
        id: po.id,
        type: 'PO' as const,
        docNumber: po.docNumber,
        date: po.date,
        detail: po.items.map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`).join(', '),
        party: po.vendorName,
        amount: po.totalAmount,
        status: po.status,
      })),
    ]
      .sort((a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber))
      .slice(0, 6);
  }, [state]);

  const flowSteps = [
    {
      step: '1',
      title: 'Material Requisition (MR)',
      desc: `${mrOpen} perlu diproses ke PR`,
      icon: FileText,
      action: () => onNavigate('procurement', 'mr'),
    },
    {
      step: '2',
      title: 'Purchase Requisition (PR)',
      desc: `${prPending} tunggu approval · ${prApproved} siap PO`,
      icon: FileCheck2,
      action: () => onNavigate('procurement', 'pr'),
    },
    {
      step: '3',
      title: 'Purchase Order (PO)',
      desc: `${poPending} tunggu approval · ${poApproved} Approved`,
      icon: ShoppingCart,
      action: () => onNavigate('procurement', 'po'),
    },
    {
      step: '4',
      title: 'Warehouse & Finance',
      desc: (() => {
        const waitWh = state.pos.filter(
          (p) =>
            p.status === 'Approved' &&
            (p.warehouseStatus ? p.warehouseStatus === 'pending' : !p.warehouseConfirmed)
        ).length;
        const rejectWh = state.pos.filter(
          (p) => p.status === 'Approved' && p.warehouseStatus === 'rejected'
        ).length;
        const unpaid = state.pos.filter((p) => p.status === 'Approved' && !p.financeConfirmed).length;
        return `${waitWh} tunggu terima${rejectWh > 0 ? ` · ${rejectWh} reject` : ''} · ${unpaid} belum lunas`;
      })(),
      icon: Warehouse,
      action: () => onNavigate('warehouse'),
    },
  ];

  const kpiCards = [
    {
      label: 'Stok Material Menipis',
      value: String(lowStockMaterials.length),
      sub: `dari ${state.materials.length} material`,
      tone: lowStockMaterials.length > 0 ? 'text-rose-600' : 'text-emerald-600',
      onClick: () => onNavigate('master_data', 'materials'),
    },
    {
      label: 'Dokumen MR',
      value: String(state.mrs.length),
      sub: `${mrOpen} menunggu diproses`,
      tone: 'text-amber-600',
      onClick: () => onNavigate('procurement', 'mr'),
    },
    {
      label: 'Dokumen PR',
      value: String(state.prs.length),
      sub: `${prPending} menunggu approval`,
      tone: 'text-teal-700',
      onClick: () => onNavigate('procurement', 'pr'),
    },
    {
      label: 'Dokumen PO',
      value: String(state.pos.length),
      sub: `Nilai ${formatRupiah(poTotalValue)}`,
      tone: 'text-slate-900',
      onClick: () => onNavigate('procurement', 'po'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Alur Visual MR -> PR -> PO */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Alur Procurement PT Megah Abadi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik setiap tahap untuk membuka langkah pengadaan secara langsung.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {flowSteps.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={s.action}
              className="group flex items-center gap-3 text-left p-4 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-teal-600 transition-colors"
            >
              <div className="w-8 h-8 rounded-md bg-[#0F172A] text-amber-400 group-hover:bg-teal-700 group-hover:text-white flex items-center justify-center font-mono text-sm font-semibold shrink-0 transition-colors">
                {s.step}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                  {s.title}
                </p>
                <p className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                  {s.desc}
                </p>
              </div>
              {idx < flowSteps.length - 1 ? (
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 shrink-0" />
              ) : (
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 shrink-0" />
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Ringkasan Angka */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`text-3xl font-semibold tabular-nums tracking-tight mt-2 ${card.tone}`}>
              {card.value}
            </p>
            <p className="text-xs text-slate-400 mt-1 tabular-nums">{card.sub}</p>
          </button>
        ))}
      </section>

      {/* Peringatan Stok Menipis */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 ${
                lowStockMaterials.length > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Peringatan Stok Material Menipis ({lowStockMaterials.length})
              </h2>
              <p className="text-xs text-slate-500">
                Material di bawah batas minimum dapat langsung diajukan menjadi MR.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('master_data', 'materials')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
          >
            Lihat semua material →
          </button>
        </div>

        {lowStockMaterials.length === 0 ? (
          <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">
            Seluruh stok material saat ini berada di atas batas minimum (Aman).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="text-left py-2 pr-3">Kode</th>
                  <th className="text-left py-2 px-3">Nama Material</th>
                  <th className="text-right py-2 px-3">Stok</th>
                  <th className="text-right py-2 px-3">Stok Min</th>
                  <th className="text-left py-2 px-3">Status</th>
                  <th className="text-right py-2 pl-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lowStockMaterials.map((mat) => (
                  <tr key={mat.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {mat.code}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{mat.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                      {formatNumber(mat.currentStock)} {mat.uom}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatNumber(mat.minStock)} {mat.uom}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status="Menipis" />
                    </td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onQuickCreateMR(mat)}
                        className="px-3 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                      >
                        + Buat MR
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Ringkasan Dokumen Terbaru */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Ringkasan Dokumen Terbaru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau status MR, PR, dan PO serta buka pratinjau cetak dokumen resmi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('procurement', 'mr')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            Kelola MR - PR - PO →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="text-left py-2 pr-3">No. Dokumen</th>
                <th className="text-left py-2 px-3">Tanggal</th>
                <th className="text-left py-2 px-3">Material &amp; Qty</th>
                <th className="text-left py-2 px-3">Departemen / Vendor</th>
                <th className="text-right py-2 px-3">Nilai</th>
                <th className="text-left py-2 px-3">Status</th>
                <th className="text-right py-2 pl-3">Cetak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentDocs.map((doc) => (
                <tr key={`${doc.type}-${doc.id}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {doc.docNumber}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {formatDateID(doc.date)}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-800 max-w-xs truncate">
                    {doc.detail}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                    {doc.party}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                    {doc.amount !== null ? formatRupiah(doc.amount) : '-'}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenPrint({ type: doc.type, id: doc.id })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Lihat / Cetak
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
