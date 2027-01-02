import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Eye,
  MinusCircle,
  PackageCheck,
  PackageX,
  RotateCcw,
} from 'lucide-react';
import {
  Material,
  PrintDocRef,
  PurchaseOrder,
  StockMovement,
  StockOutPurpose,
} from '../types/erp';
import { formatDateID, formatNumber, todayISO } from '../utils/format';
import { hitungEstimasiKirim } from '../utils/deliveryDate';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

type WarehouseTab = 'receiving' | 'rejected' | 'stock';

interface WarehouseViewProps {
  pos: PurchaseOrder[];
  materials: Material[];
  stockMovements: StockMovement[];
  onConfirmReceive: (
    poId: string,
    payload: { conditionOk: boolean; receiverName: string; receivedDate: string }
  ) => void;
  onRejectGoods: (
    poId: string,
    payload: { reason: string; rejectedQty: number; note: string }
  ) => void;
  onReduceStock: (payload: {
    materialId: string;
    qty: number;
    purpose: StockOutPurpose;
    note: string;
  }) => void;
  onOpenPrint: (ref: PrintDocRef) => void;
}

export const WarehouseView: React.FC<WarehouseViewProps> = ({
  pos,
  materials,
  stockMovements,
  onConfirmReceive,
  onRejectGoods,
  onReduceStock,
  onOpenPrint,
}) => {
  const [subTab, setSubTab] = useState<WarehouseTab>('receiving');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');

  // Helper: normalize legacy status
  const getWhStatus = (po: PurchaseOrder): 'pending' | 'received' | 'rejected' => {
    if (po.warehouseStatus) return po.warehouseStatus;
    return po.warehouseConfirmed ? 'received' : 'pending';
  };

  const approvedPOs = useMemo(
    () =>
      pos
        .filter((p) => p.status === 'Approved')
        .sort((a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber)),
    [pos]
  );

  // Only count PO Approved that are waiting to be processed (not received, not rejected)
  const waitingCount = approvedPOs.filter((p) => getWhStatus(p) === 'pending').length;
  const receivedCount = approvedPOs.filter((p) => getWhStatus(p) === 'received').length;

  const rejectedHistoryPOs = useMemo(
    () =>
      pos
        .filter(
          (p) =>
            p.status === 'Ditolak' ||
            (p.status === 'Approved' && getWhStatus(p) === 'rejected')
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber)),
    [pos]
  );

  // Receive modal state
  const [receivePO, setReceivePO] = useState<PurchaseOrder | null>(null);
  const [conditionOk, setConditionOk] = useState(true);
  const [receiverName, setReceiverName] = useState('');
  const [receivedDate, setReceivedDate] = useState(todayISO());

  // Reject goods modal state
  const [rejectPO, setRejectPO] = useState<PurchaseOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('Barang rusak / cacat');
  const [rejectQty, setRejectQty] = useState(0);
  const [rejectNote, setRejectNote] = useState('');

  // Outgoing stock modal state
  const [outMaterial, setOutMaterial] = useState<Material | null>(null);
  const [outQty, setOutQty] = useState(1);
  const [outPurpose, setOutPurpose] = useState<StockOutPurpose>('Produksi');
  const [outNote, setOutNote] = useState('');
  const [outError, setOutError] = useState('');

  const openReceiveModal = (po: PurchaseOrder) => {
    setReceivePO(po);
    setConditionOk(true);
    setReceiverName('');
    setReceivedDate(todayISO());
  };

  const handleSubmitReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePO || !conditionOk) return;
    onConfirmReceive(receivePO.id, {
      conditionOk,
      receiverName: receiverName.trim() || 'Tim Warehouse',
      receivedDate: receivedDate || todayISO(),
    });
    setReceivePO(null);
  };

  const openRejectModal = (po: PurchaseOrder) => {
    const totalQty = po.items.reduce((s, i) => s + i.qty, 0);
    setRejectPO(po);
    setRejectReason('Barang rusak / cacat');
    setRejectQty(totalQty);
    setRejectNote('');
  };

  const handleSubmitReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectPO || !rejectReason.trim()) return;
    onRejectGoods(rejectPO.id, {
      reason: rejectReason.trim(),
      rejectedQty: Number(rejectQty) || 0,
      note: rejectNote.trim(),
    });
    setRejectPO(null);
  };

  const openOutModal = (mat: Material) => {
    setOutMaterial(mat);
    setOutQty(mat.currentStock > 0 ? Math.min(10, mat.currentStock) : 0);
    setOutPurpose('Produksi');
    setOutNote('');
    setOutError('');
  };

  const handleSubmitOut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!outMaterial) return;
    const qtyNum = Number(outQty);
    if (!qtyNum || qtyNum <= 0) {
      setOutError('Jumlah keluar harus lebih dari 0.');
      return;
    }
    if (qtyNum > outMaterial.currentStock) {
      setOutError(
        `Jumlah keluar tidak boleh melebihi sisa stok saat ini (${formatNumber(
          outMaterial.currentStock
        )} ${outMaterial.uom}).`
      );
      return;
    }
    onReduceStock({
      materialId: outMaterial.id,
      qty: qtyNum,
      purpose: outPurpose,
      note: outNote.trim(),
    });
    setOutMaterial(null);
  };

  // Stock totals helper
  const totalOutByMaterial = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of stockMovements) {
      if (m.type === 'OUT') {
        map[m.materialId] = (map[m.materialId] ?? 0) + m.qty;
      }
    }
    return map;
  }, [stockMovements]);

  const lowStockMaterialsCount = materials.filter((m) => m.currentStock <= m.minStock).length;

  const displayedMaterials = useMemo(() => {
    if (stockFilter === 'low') {
      return materials.filter((m) => m.currentStock <= m.minStock);
    }
    return materials;
  }, [materials, stockFilter]);

  const sortedMovements = useMemo(
    () => [...stockMovements].sort((a, b) => b.date.localeCompare(a.date)),
    [stockMovements]
  );

  return (
    <div className="space-y-5">
      {/* Header singkat */}
      <p className="text-xs sm:text-sm text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        Halaman Warehouse – Daftar PO dari Procurement untuk acuan pengecekan &amp; penerimaan barang
        (tanpa nominal harga), serta kontrol sisa stok &amp; barang keluar.
      </p>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('receiving')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            subTab === 'receiving'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <PackageCheck className="w-4 h-4 text-teal-700" />
          Penerimaan Barang (PO)
          {waitingCount > 0 && (
            <span className="font-mono text-[11px] text-amber-700">({waitingCount})</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('rejected')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            subTab === 'rejected'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <PackageX className="w-4 h-4 text-rose-600" />
          Riwayat Ditolak (Reject)
          {rejectedHistoryPOs.length > 0 && (
            <span className="font-mono text-[11px] text-rose-700">
              ({rejectedHistoryPOs.length})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('stock')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            subTab === 'stock'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Boxes className="w-4 h-4 text-slate-700" />
          Stok &amp; Barang Keluar
          {lowStockMaterialsCount > 0 && (
            <span className="font-mono text-[11px] text-rose-700">
              ({lowStockMaterialsCount} menipis)
            </span>
          )}
        </button>
      </div>

      {/* SUB-TAB 1: PENERIMAAN BARANG */}
      {subTab === 'receiving' && (
        <div className="space-y-5">
          {/* 2 Kartu Ringkasan */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">PO Menunggu Diterima</p>
              <p className="text-3xl font-semibold text-amber-600 tabular-nums mt-1.5">
                {waitingCount}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Hanya PO Approved yang belum diproses
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">PO Sudah Diterima</p>
              <p className="text-3xl font-semibold text-emerald-700 tabular-nums mt-1.5">
                {receivedCount}
              </p>
              <p className="text-xs text-slate-400 mt-1">Stok otomatis bertambah</p>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Daftar PO Approved ({approvedPOs.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Estimasi kirim menghitung hari Senin–Sabtu (hari Minggu &amp; libur nasional dilewati).
                Nominal harga disembunyikan khusus untuk tampilan Warehouse.
              </p>
            </div>

            {approvedPOs.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg">
                Belum ada PO berstatus Approved dari Procurement.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="text-left py-2.5 pr-3">No. PO</th>
                      <th className="text-left py-2.5 px-3">Tanggal PO</th>
                      <th className="text-left py-2.5 px-3">Vendor</th>
                      <th className="text-left py-2.5 px-3">Material &amp; Qty Dipesan</th>
                      <th className="text-left py-2.5 px-3">Estimasi Tiba</th>
                      <th className="text-left py-2.5 px-3">Status Penerimaan</th>
                      <th className="text-right py-2.5 pl-3">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {approvedPOs.map((po) => {
                      const whStatus = getWhStatus(po);
                      const est = hitungEstimasiKirim(po.date, po.leadTimeDays);
                      return (
                        <tr key={po.id} className="hover:bg-slate-50/70 align-top">
                          <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                            {po.docNumber}
                            <div className="text-[11px] font-normal text-slate-400 mt-0.5">
                              {po.prNumber}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateID(po.date)}
                          </td>
                          <td className="py-3 px-3 text-xs font-medium text-slate-900 whitespace-nowrap">
                            {po.vendorName}
                            <div className="text-[11px] font-normal text-slate-400">
                              LT {po.leadTimeDays} hari
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-800">
                            {po.items.map((item, idx) => (
                              <div key={idx} className="font-medium">
                                <span className="font-mono text-[11px] text-slate-500 mr-1.5">
                                  {item.materialCode}
                                </span>
                                {item.materialName}{' '}
                                <span className="font-mono text-slate-600 tabular-nums">
                                  ({formatNumber(item.qty)} {item.uom})
                                </span>
                              </div>
                            ))}
                            {whStatus === 'received' && (
                              <p className="text-[11px] text-emerald-700 mt-0.5 tabular-nums">
                                Diterima {formatDateID(po.warehouseConfirmedAt)}
                                {po.warehouseReceiverName
                                  ? ` · Oleh: ${po.warehouseReceiverName}`
                                  : ''}
                              </p>
                            )}
                            {whStatus === 'rejected' && (
                              <p className="text-[11px] text-rose-700 mt-0.5">
                                Ditolak: {po.warehouseRejectReason}
                                {po.warehouseRejectedQty
                                  ? ` (${formatNumber(po.warehouseRejectedQty)} ditolak)`
                                  : ''}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            <div className="font-medium">{formatDateID(est.tanggal)}</div>
                            <div className="text-[10px] text-slate-400 max-w-[160px] truncate" title={est.skippedSummary}>
                              {est.skippedSummary}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge
                              status={
                                whStatus === 'received'
                                  ? 'Sudah Diterima'
                                  : whStatus === 'rejected'
                                  ? 'Reject / Ditolak'
                                  : 'Menunggu Barang'
                              }
                            />
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                              {whStatus === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openReceiveModal(po)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                                  >
                                    <PackageCheck className="w-3.5 h-3.5" />
                                    Konfirmasi Terima Barang
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openRejectModal(po)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-medium transition-colors"
                                  >
                                    <PackageX className="w-3.5 h-3.5" />
                                    Reject / Tolak Barang
                                  </button>
                                </>
                              )}
                              {whStatus === 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => openReceiveModal(po)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Terima Ulang (Barang Pengganti)
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenPrint({ type: 'PO', id: po.id, hidePrices: true })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Preview / View Order
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 2: RIWAYAT DITOLAK (READ-ONLY) */}
      {subTab === 'rejected' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Riwayat Ditolak (Reject) — Read-Only ({rejectedHistoryPOs.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan barang yang ditolak saat pengecekan fisik Warehouse serta PO yang ditolak Manager Procurement.
            </p>
          </div>

          {rejectedHistoryPOs.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg">
              Belum ada barang maupun PO yang ditolak.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="text-left py-2.5 pr-3">No. PO</th>
                    <th className="text-left py-2.5 px-3">Vendor</th>
                    <th className="text-left py-2.5 px-3">Material &amp; Qty</th>
                    <th className="text-left py-2.5 px-3">Status &amp; Alasan</th>
                    <th className="text-left py-2.5 px-3">Tanggal</th>
                    <th className="text-right py-2.5 pl-3">Dokumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rejectedHistoryPOs.map((po) => {
                    const isManagerRejected = po.status === 'Ditolak';
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {po.docNumber}
                          <div className="text-[11px] font-normal text-slate-400">
                            {po.prNumber}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs font-medium text-slate-900 whitespace-nowrap">
                          {po.vendorName}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700">
                          {po.items
                            .map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`)
                            .join(', ')}
                        </td>
                        <td className="py-3 px-3 text-xs space-y-1">
                          <StatusBadge
                            status={
                              isManagerRejected
                                ? 'Ditolak Manager — Tidak Diterima'
                                : 'Reject / Ditolak'
                            }
                          />
                          <p className="text-[11px] text-slate-600">
                            {isManagerRejected
                              ? po.decisionNote || 'Ditolak saat review Manager Procurement.'
                              : `${po.warehouseRejectReason ?? '-'}${
                                  po.warehouseRejectedNote ? ` · ${po.warehouseRejectedNote}` : ''
                                }${
                                  po.warehouseRejectedQty
                                    ? ` (Qty ditolak: ${formatNumber(po.warehouseRejectedQty)})`
                                    : ''
                                }`}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateID(
                            isManagerRejected ? po.decisionAt ?? po.date : po.warehouseRejectedAt ?? po.date
                          )}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrint({ type: 'PO', id: po.id, hidePrices: true })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview / View Order
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 3: STOK & BARANG KELUAR */}
      {subTab === 'stock' && (
        <div className="space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Monitoring Sisa Stok Material
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Catat barang keluar untuk pemakaian produksi agar stok di Dashboard &amp; MR selalu real-time.
                </p>
              </div>

              <div className="flex items-center p-0.5 bg-slate-100 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setStockFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    stockFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua Material ({materials.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter('low')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    stockFilter === 'low'
                      ? 'bg-white text-rose-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Hanya Menipis (Merah) ({lowStockMaterialsCount})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="text-left py-2.5 pr-3">Kode</th>
                    <th className="text-left py-2.5 px-3">Nama Material</th>
                    <th className="text-right py-2.5 px-3">Sisa Stok Saat Ini</th>
                    <th className="text-right py-2.5 px-3">Batas Min</th>
                    <th className="text-left py-2.5 px-3">Satuan</th>
                    <th className="text-right py-2.5 px-3">Total Keluar</th>
                    <th className="text-left py-2.5 px-3">Status</th>
                    <th className="text-right py-2.5 pl-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedMaterials.map((mat) => {
                    const isLow = mat.currentStock <= mat.minStock;
                    const totalOut = totalOutByMaterial[mat.id] ?? 0;
                    return (
                      <tr
                        key={mat.id}
                        className={isLow ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {mat.code}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900">
                          {mat.name}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            isLow ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {formatNumber(mat.currentStock)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatNumber(mat.minStock)}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {mat.uom}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-amber-700 tabular-nums whitespace-nowrap">
                          {formatNumber(totalOut)} {mat.uom}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={isLow ? 'Menipis' : 'Aman'} />
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openOutModal(mat)}
                            disabled={mat.currentStock <= 0}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors"
                          >
                            <MinusCircle className="w-3.5 h-3.5" />
                            - Kurangi Stok
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {displayedMaterials.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-xs text-slate-500">
                        Tidak ada material dengan status Menipis saat ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Riwayat Pergerakan Stok Masuk & Keluar */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Riwayat Stok Masuk &amp; Keluar ({sortedMovements.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Log otomatis dari penerimaan PO (Masuk) dan pengeluaran stok Warehouse (Keluar).
              </p>
            </div>

            {sortedMovements.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada riwayat pergerakan stok.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="text-left py-2 pr-3">Tanggal</th>
                      <th className="text-left py-2 px-3">Tipe</th>
                      <th className="text-left py-2 px-3">Material</th>
                      <th className="text-right py-2 px-3">Qty</th>
                      <th className="text-right py-2 px-3">Sisa Stok Akhir</th>
                      <th className="text-left py-2 pl-3">Referensi / Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedMovements.map((mv) => (
                      <tr key={mv.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateID(mv.date)}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusBadge status={mv.type === 'IN' ? 'Masuk' : 'Keluar'} />
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-900 whitespace-nowrap">
                          <span className="font-mono text-[11px] text-slate-500 mr-1.5">
                            {mv.materialCode}
                          </span>
                          {mv.materialName}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            mv.type === 'IN' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {mv.type === 'IN' ? '+' : '-'}
                          {formatNumber(mv.qty)} {mv.uom}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                          {formatNumber(mv.balanceAfter)} {mv.uom}
                        </td>
                        <td className="py-2.5 pl-3 text-xs text-slate-600">
                          <span className="font-medium text-slate-800">{mv.reference}</span>
                          {mv.note ? ` · ${mv.note}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal: Konfirmasi Terima Barang / Terima Ulang */}
      <Modal
        isOpen={Boolean(receivePO)}
        onClose={() => setReceivePO(null)}
        title={
          receivePO && getWhStatus(receivePO) === 'rejected'
            ? `Terima Ulang (Barang Pengganti) — ${receivePO.docNumber}`
            : `Konfirmasi Terima Barang — ${receivePO?.docNumber ?? ''}`
        }
        subtitle="Stok material di Master Material otomatis bertambah & dicatat ke Riwayat Stok Masuk."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReceivePO(null)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="wh-receive-form"
              disabled={!conditionOk}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg"
            >
              Simpan Penerimaan
            </button>
          </>
        }
      >
        {receivePO && (
          <form id="wh-receive-form" onSubmit={handleSubmitReceive} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="text-slate-500">
                Vendor: <strong className="text-slate-900">{receivePO.vendorName}</strong>
              </p>
              <p className="text-slate-700">
                {receivePO.items
                  .map((i) => `${i.materialName} (+${formatNumber(i.qty)} ${i.uom})`)
                  .join(', ')}
              </p>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={conditionOk}
                onChange={(e) => setConditionOk(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 accent-teal-700"
              />
              <span className="text-xs sm:text-sm text-slate-800">
                <strong>Lengkap &amp; Sesuai</strong>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Jumlah dan kondisi fisik barang sudah dicek sesuai pesanan PO.
                </span>
              </span>
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Penerima (Opsional)
              </label>
              <input
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="mis. Agus Setiawan"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Terima *
              </label>
              <input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Reject / Tolak Barang */}
      <Modal
        isOpen={Boolean(rejectPO)}
        onClose={() => setRejectPO(null)}
        title={`Reject / Tolak Barang — ${rejectPO?.docNumber ?? ''}`}
        subtitle="Stok TIDAK akan bertambah dan Finance akan mendapat peringatan untuk menahan pembayaran."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRejectPO(null)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="wh-reject-form"
              className="px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
            >
              Konfirmasi Tolak Barang
            </button>
          </>
        }
      >
        {rejectPO && (
          <form id="wh-reject-form" onSubmit={handleSubmitReject} className="space-y-4">
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                Vendor: <strong>{rejectPO.vendorName}</strong> ·{' '}
                {rejectPO.items
                  .map((i) => `${i.materialName} (${formatNumber(i.qty)} ${i.uom})`)
                  .join(', ')}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Penolakan *
              </label>
              <input
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="mis. Barang rusak / cacat / jumlah tidak sesuai"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jumlah yang Ditolak
              </label>
              <input
                type="number"
                min={1}
                value={rejectQty}
                onChange={(e) => setRejectQty(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Tambahan
              </label>
              <textarea
                rows={2}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="Detail cacat atau instruksi retur ke vendor..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Kurangi Stok / Barang Keluar */}
      <Modal
        isOpen={Boolean(outMaterial)}
        onClose={() => setOutMaterial(null)}
        title={`Catat Barang Keluar — ${outMaterial?.name ?? ''}`}
        subtitle={
          outMaterial
            ? `Sisa stok saat ini: ${formatNumber(outMaterial.currentStock)} ${outMaterial.uom} (min ${formatNumber(outMaterial.minStock)} ${outMaterial.uom})`
            : ''
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setOutMaterial(null)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="wh-out-form"
              className="px-4 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg"
            >
              Simpan Barang Keluar
            </button>
          </>
        }
      >
        {outMaterial && (
          <form id="wh-out-form" onSubmit={handleSubmitOut} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jumlah Keluar ({outMaterial.uom}) *
              </label>
              <input
                type="number"
                min={1}
                max={outMaterial.currentStock}
                required
                value={outQty}
                onChange={(e) => {
                  setOutQty(Number(e.target.value));
                  setOutError('');
                }}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500"
              />
              {outError && <p className="text-[11px] text-rose-700 mt-1">{outError}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tujuan / Keperluan *
              </label>
              <select
                value={outPurpose}
                onChange={(e) => setOutPurpose(e.target.value as StockOutPurpose)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Produksi">Produksi</option>
                <option value="Sampel / R&D">Sampel / R&amp;D</option>
                <option value="Penyesuaian / Rusak">Penyesuaian / Rusak</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
              <textarea
                rows={2}
                value={outNote}
                onChange={(e) => setOutNote(e.target.value)}
                placeholder="mis. Batch kalung seri akhir tahun"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
