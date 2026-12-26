import React, { useMemo, useState } from 'react';
import { PackageCheck, Printer } from 'lucide-react';
import { PrintDocRef, PurchaseOrder } from '../types/erp';
import { formatDateID, formatNumber, todayISO } from '../utils/format';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

interface WarehouseViewProps {
  pos: PurchaseOrder[];
  onConfirmReceive: (
    poId: string,
    payload: { conditionOk: boolean; receiverName: string; receivedDate: string }
  ) => void;
  onOpenPrint: (ref: PrintDocRef) => void;
}

export const WarehouseView: React.FC<WarehouseViewProps> = ({
  pos,
  onConfirmReceive,
  onOpenPrint,
}) => {
  const approvedPOs = useMemo(
    () =>
      pos
        .filter((p) => p.status === 'Approved')
        .sort((a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber)),
    [pos]
  );

  const waitingCount = approvedPOs.filter((p) => !p.warehouseConfirmed).length;
  const receivedCount = approvedPOs.filter((p) => p.warehouseConfirmed).length;

  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [conditionOk, setConditionOk] = useState(true);
  const [receiverName, setReceiverName] = useState('');
  const [receivedDate, setReceivedDate] = useState(todayISO());

  const openModal = (po: PurchaseOrder) => {
    setSelectedPO(po);
    setConditionOk(true);
    setReceiverName('');
    setReceivedDate(todayISO());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPO || !conditionOk) return;
    onConfirmReceive(selectedPO.id, {
      conditionOk,
      receiverName: receiverName.trim() || 'Tim Warehouse',
      receivedDate: receivedDate || todayISO(),
    });
    setSelectedPO(null);
  };

  return (
    <div className="space-y-5">
      {/* Header singkat */}
      <p className="text-xs sm:text-sm text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        Halaman Warehouse – Daftar PO dari Procurement untuk acuan pengecekan &amp; penerimaan barang.
      </p>

      {/* 2 Kartu Ringkasan */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">PO Menunggu Diterima</p>
          <p className="text-3xl font-semibold text-amber-600 tabular-nums mt-1.5">
            {waitingCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Siap dicek &amp; diterima gudang</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">PO Sudah Diterima</p>
          <p className="text-3xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {receivedCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Stok otomatis bertambah</p>
        </div>
      </section>

      {/* Tabel PO Approved */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Daftar PO Approved ({approvedPOs.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Konfirmasi penerimaan barang otomatis menambah stok di Master Material dan memperbarui status barang di Tampilan Finance.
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
                {approvedPOs.map((po) => (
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
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-800">
                      {po.items.map((item, idx) => (
                        <div key={idx} className="font-medium">
                          {item.materialName}{' '}
                          <span className="font-mono text-slate-600 tabular-nums">
                            ({formatNumber(item.qty)} {item.uom})
                          </span>
                        </div>
                      ))}
                      {po.warehouseConfirmed && (
                        <p className="text-[11px] text-emerald-700 mt-0.5 tabular-nums">
                          Diterima {formatDateID(po.warehouseConfirmedAt)}
                          {po.warehouseReceiverName ? ` · Oleh: ${po.warehouseReceiverName}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDateID(po.estimatedDeliveryDate)}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        status={po.warehouseConfirmed ? 'Sudah Diterima' : 'Menunggu Barang'}
                      />
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!po.warehouseConfirmed && (
                          <button
                            type="button"
                            onClick={() => openModal(po)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            Konfirmasi Terima Barang
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenPrint({ type: 'PO', id: po.id })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Popup Konfirmasi Terima Barang */}
      <Modal
        isOpen={Boolean(selectedPO)}
        onClose={() => setSelectedPO(null)}
        title={`Konfirmasi Terima Barang — ${selectedPO?.docNumber ?? ''}`}
        subtitle="Stok material di Master Material akan otomatis bertambah setelah disimpan."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedPO(null)}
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
        {selectedPO && (
          <form id="wh-receive-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="text-slate-500">
                Vendor: <strong className="text-slate-900">{selectedPO.vendorName}</strong>
              </p>
              <p className="text-slate-700">
                {selectedPO.items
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
    </div>
  );
};
