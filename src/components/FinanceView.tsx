import React, { useMemo, useState } from 'react';
import { AlertTriangle, Edit3, Printer, ReceiptText, Search } from 'lucide-react';
import { InvoiceRefType, PrintDocRef, PurchaseOrder } from '../types/erp';
import { formatDateID, formatRupiah } from '../utils/format';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

interface FinanceViewProps {
  pos: PurchaseOrder[];
  onRecordPayment: (
    poId: string,
    invoiceNumber: string,
    invoiceRefType: InvoiceRefType
  ) => void;
  onOpenPrint: (ref: PrintDocRef) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  pos,
  onRecordPayment,
  onOpenPrint,
}) => {
  const [search, setSearch] = useState('');

  const approvedPOs = useMemo(
    () =>
      pos
        .filter((p) => p.status === 'Approved')
        .sort((a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber)),
    [pos]
  );

  const filteredPOs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return approvedPOs;
    return approvedPOs.filter(
      (po) =>
        po.docNumber.toLowerCase().includes(q) ||
        (po.invoiceNumber ?? '').toLowerCase().includes(q) ||
        po.vendorName.toLowerCase().includes(q)
    );
  }, [approvedPOs, search]);

  const totalPOValue = approvedPOs.reduce((sum, p) => sum + p.totalAmount, 0);
  const waitingPaymentCount = approvedPOs.filter((p) => !p.financeConfirmed).length;
  const paidCount = approvedPOs.filter((p) => p.financeConfirmed).length;

  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [isEditingInvoice, setIsEditingInvoice] = useState(false);
  const [refType, setRefType] = useState<InvoiceRefType>('VENDOR_INVOICE');
  const [invoiceNumber, setInvoiceNumber] = useState('');

  const getWhStatus = (po: PurchaseOrder): 'pending' | 'received' | 'rejected' => {
    if (po.warehouseStatus) return po.warehouseStatus;
    return po.warehouseConfirmed ? 'received' : 'pending';
  };

  const openModal = (po: PurchaseOrder, editing = false) => {
    setSelectedPO(po);
    setIsEditingInvoice(editing);
    const initialType: InvoiceRefType = po.invoiceRefType ?? 'VENDOR_INVOICE';
    setRefType(initialType);
    setInvoiceNumber(
      po.invoiceNumber ?? (initialType === 'PO_REF' ? po.docNumber : '')
    );
  };

  const handleSelectRefType = (nextType: InvoiceRefType) => {
    setRefType(nextType);
    if (!selectedPO) return;
    if (nextType === 'PO_REF') {
      setInvoiceNumber(selectedPO.docNumber);
    } else if (invoiceNumber === selectedPO.docNumber) {
      setInvoiceNumber('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPO || !invoiceNumber.trim()) return;
    onRecordPayment(selectedPO.id, invoiceNumber.trim(), refType);
    setSelectedPO(null);
  };

  const getPaymentStatus = (po: PurchaseOrder): string => {
    if (po.financeConfirmed) return 'Lunas';
    const wh = getWhStatus(po);
    if (wh === 'rejected') return 'Pembayaran Ditahan';
    if (wh === 'received') return 'Siap Dibayar';
    return 'Menunggu Barang';
  };

  return (
    <div className="space-y-5">
      {/* Header singkat */}
      <p className="text-xs sm:text-sm text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        Halaman Finance – Daftar PO dari Procurement untuk pemantauan tagihan &amp; status pembayaran vendor.
      </p>

      {/* 3 Kartu Ringkasan */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Nilai PO Aktif</p>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {formatRupiah(totalPOValue)}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            dari {approvedPOs.length} PO Approved
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Menunggu Pembayaran</p>
          <p className="text-3xl font-semibold text-amber-600 tabular-nums mt-1.5">
            {waitingPaymentCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Belum tercatat lunas</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Sudah Dibayar (Lunas)</p>
          <p className="text-3xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {paidCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Invoice telah dicatat</p>
        </div>
      </section>

      {/* Tabel PO Approved */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Daftar Tagihan PO Approved ({filteredPOs.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Status Barang otomatis tersinkron dari Tampilan Warehouse.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari No. Invoice atau No. PO..."
              className="pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600 w-64"
            />
          </div>
        </div>

        {filteredPOs.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg">
            {search.trim()
              ? 'Tidak ada transaksi yang cocok dengan pencarian Anda.'
              : 'Belum ada PO berstatus Approved dari Procurement.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="text-left py-2.5 pr-3">No. PO</th>
                  <th className="text-left py-2.5 px-3">Vendor</th>
                  <th className="text-right py-2.5 px-3">Total Nilai PO (Rp)</th>
                  <th className="text-left py-2.5 px-3">Status Barang</th>
                  <th className="text-left py-2.5 px-3">No. Invoice / Ref. PO</th>
                  <th className="text-left py-2.5 px-3">Status Pembayaran</th>
                  <th className="text-right py-2.5 pl-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPOs.map((po) => {
                  const wh = getWhStatus(po);
                  const paymentStatus = getPaymentStatus(po);
                  return (
                    <tr key={po.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {po.docNumber}
                        <div className="text-[11px] font-sans font-normal text-slate-500 tabular-nums mt-0.5">
                          {formatDateID(po.date)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-medium text-slate-900 whitespace-nowrap">
                          {po.vendorName}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(po.totalAmount)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge
                          status={
                            wh === 'received'
                              ? 'Sudah Diterima'
                              : wh === 'rejected'
                              ? 'WH: Reject'
                              : 'Belum Diterima'
                          }
                        />
                        {wh === 'received' && po.warehouseConfirmedAt && (
                          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                            {formatDateID(po.warehouseConfirmedAt)}
                          </div>
                        )}
                        {wh === 'rejected' && (
                          <div className="text-[11px] text-rose-700 mt-0.5 max-w-[170px]">
                            Tahan bayar: {po.warehouseRejectReason ?? 'Barang ditolak WH'}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        {po.invoiceNumber ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-medium text-slate-900">
                                {po.invoiceNumber}
                              </span>
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                {po.invoiceRefType === 'PO_REF' ? 'Ref PO' : 'Inv Vendor'}
                              </span>
                            </div>
                            {po.financeConfirmed && po.financeConfirmedAt && (
                              <div className="text-[11px] text-emerald-700 mt-0.5 tabular-nums">
                                Dicatat: {formatDateID(po.financeConfirmedAt)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={paymentStatus} />
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!po.financeConfirmed ? (
                            <button
                              type="button"
                              onClick={() => openModal(po, false)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-medium transition-colors"
                            >
                              <ReceiptText className="w-3.5 h-3.5" />
                              Catat Invoice / Bayar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openModal(po, true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit / Ubah Invoice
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Popup Catat / Edit Invoice & Pembayaran */}
      <Modal
        isOpen={Boolean(selectedPO)}
        onClose={() => setSelectedPO(null)}
        title={
          isEditingInvoice
            ? `Edit / Ubah Invoice — ${selectedPO?.docNumber ?? ''}`
            : `Catat Invoice & Pembayaran — ${selectedPO?.docNumber ?? ''}`
        }
        subtitle={
          selectedPO
            ? `${selectedPO.vendorName} · Total ${formatRupiah(selectedPO.totalAmount)}`
            : ''
        }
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
              form="fin-pay-form"
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
            >
              {isEditingInvoice ? 'Simpan Perubahan' : 'Simpan & Tandai Lunas'}
            </button>
          </>
        }
      >
        {selectedPO && (
          <form id="fin-pay-form" onSubmit={handleSubmit} className="space-y-4">
            {getWhStatus(selectedPO) === 'rejected' && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  Peringatan: barang PO ini berstatus <strong>Reject / Ditolak di Warehouse</strong>{' '}
                  ({selectedPO.warehouseRejectReason ?? 'cek gudang'}). Disarankan menahan pembayaran
                  hingga barang pengganti diterima.
                </span>
              </div>
            )}

            {getWhStatus(selectedPO) === 'pending' && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Perhatian: barang belum dikonfirmasi diterima di <strong>Tampilan Warehouse</strong>.
                  Anda tetap bisa mencatat invoice untuk simulasi demo.
                </span>
              </div>
            )}

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between items-center">
              <span className="text-slate-500">Total Tagihan PO</span>
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {formatRupiah(selectedPO.totalAmount)}
              </span>
            </div>

            {/* Pilihan Tipe Referensi */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tipe Referensi
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleSelectRefType('VENDOR_INVOICE')}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                    refType === 'VENDOR_INVOICE'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  No. Invoice Vendor
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectRefType('PO_REF')}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                    refType === 'PO_REF'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Gunakan No. PO
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                No. Invoice / Ref. PO *
              </label>
              <input
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder={
                  refType === 'PO_REF' ? selectedPO.docNumber : 'mis. INV-JPA-2026-0112'
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>

            <p className="text-[11px] text-slate-500">
              {isEditingInvoice
                ? 'Perubahan nomor referensi tersimpan tanpa mengubah status Lunas dan histori tanggal pembayaran.'
                : 'Saat disimpan, status pembayaran otomatis berubah menjadi Lunas dengan tanggal pencatatan hari ini.'}
            </p>
          </form>
        )}
      </Modal>
    </div>
  );
};
