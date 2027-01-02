import React, { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { ERPState, PrintDocRef } from '../types/erp';
import { formatDateID, formatNumber, formatRupiah } from '../utils/format';
import { hitungEstimasiKirim } from '../utils/deliveryDate';
import { BrandMark, StatusBadge } from './StatusBadge';

interface PrintPreviewModalProps {
  docRef: PrintDocRef | null;
  state: ERPState;
  onClose: () => void;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  docRef,
  state,
  onClose,
}) => {
  useEffect(() => {
    if (!docRef) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [docRef, onClose]);

  if (!docRef) return null;

  const mr = docRef.type === 'MR' ? state.mrs.find((m) => m.id === docRef.id) : undefined;
  const pr = docRef.type === 'PR' ? state.prs.find((p) => p.id === docRef.id) : undefined;
  const po = docRef.type === 'PO' ? state.pos.find((p) => p.id === docRef.id) : undefined;

  if (!mr && !pr && !po) return null;

  const hidePrices = Boolean(docRef.hidePrices);

  const titleMap = {
    MR: 'MATERIAL REQUISITION (MR)',
    PR: 'PURCHASE REQUISITION (PR)',
    PO: hidePrices ? 'PURCHASE ORDER — VERSI WAREHOUSE' : 'PURCHASE ORDER (PO)',
  };

  const docNumber = mr?.docNumber ?? pr?.docNumber ?? po?.docNumber ?? '';
  const docDate = mr?.date ?? pr?.date ?? po?.date ?? '';
  const status = mr?.status ?? pr?.status ?? po?.status ?? '';

  const diajukanRole = mr
    ? `${mr.requester} (${mr.department})`
    : 'Staff Procurement';

  const isManagerApproved =
    status === 'Disetujui' || status === 'Approved' || status === 'Diproses ke PO';
  const isManagerRejected = status === 'Ditolak';

  const signedDate = pr?.signedAt ?? pr?.decisionAt ?? po?.signedAt ?? po?.decisionAt;
  const poEstimate = po ? hitungEstimasiKirim(po.date, po.leadTimeDays) : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-slate-900/65 backdrop-blur-[2px] p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl my-auto">
        {/* Toolbar (hidden when printing) */}
        <div className="no-print flex items-center justify-between gap-3 bg-[#0F172A] text-white px-5 py-3 rounded-t-xl">
          <div className="min-w-0">
            <p className="text-xs text-slate-300">
              {hidePrices ? 'Preview / View Order (Warehouse — Tanpa Harga)' : 'Pratinjau Dokumen Resmi'}
            </p>
            <p className="text-sm font-mono font-semibold truncate">{docNumber}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Print / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
              aria-label="Tutup pratinjau"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Formal Letterhead Sheet */}
        <div
          id="print-document-root"
          className="bg-white rounded-b-xl border border-slate-200 shadow-2xl p-8 sm:p-10 text-slate-900"
        >
          {/* Kop Surat */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#0F172A]">
            <div className="flex items-start gap-3.5">
              <BrandMark variant="light" size={44} />
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
                  PT MEGAH ABADI
                </h1>
                <p className="text-xs font-medium text-amber-700">
                  Manufaktur Perhiasan Emas &amp; Perak
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Jl. Industri Logam Mulia No. 18, Pulogadung, Jakarta Timur · procurement@megahabadi.co.id
                </p>
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-xs font-semibold text-teal-800">{titleMap[docRef.type]}</p>
              <p className="font-mono text-base font-bold text-[#0F172A] mt-0.5">{docNumber}</p>
              <div className="mt-1.5 sm:flex sm:justify-end">
                <StatusBadge status={status} />
              </div>
            </div>
          </div>

          {/* Info grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-5 border-b border-slate-200 text-xs">
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <span className="w-28 text-slate-500 shrink-0">Tanggal</span>
                <span className="font-medium tabular-nums">: {formatDateID(docDate)}</span>
              </div>
              {mr && (
                <>
                  <div className="flex gap-2">
                    <span className="w-28 text-slate-500 shrink-0">Departemen</span>
                    <span className="font-medium">: {mr.department}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-28 text-slate-500 shrink-0">Ref. PR</span>
                    <span className="font-mono">: {mr.linkedPrNumber ?? '-'}</span>
                  </div>
                </>
              )}
              {pr && (
                <>
                  <div className="flex gap-2">
                    <span className="w-28 text-slate-500 shrink-0">Referensi MR</span>
                    <span className="font-mono font-semibold">: {pr.mrNumber}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-28 text-slate-500 shrink-0">Ref. PO</span>
                    <span className="font-mono">: {pr.linkedPoNumber ?? '-'}</span>
                  </div>
                </>
              )}
              {po && poEstimate && (
                <>
                  <div className="flex gap-2">
                    <span className="w-28 text-slate-500 shrink-0">Referensi</span>
                    <span className="font-mono font-semibold">
                      : {po.mrNumber} → {po.prNumber}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className="w-28 text-slate-500 shrink-0">Estimasi Kirim</span>
                    <div>
                      <span className="font-medium tabular-nums">
                        : {formatDateID(poEstimate.tanggal)}
                      </span>
                      <span className="block text-[10px] text-slate-500 pl-2">
                        {poEstimate.skippedSummary}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {(pr || po) && (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-[11px] font-semibold text-slate-500">VENDOR TERPILIH:</p>
                <p className="text-sm font-bold text-slate-900">
                  {pr?.selectedVendorName ?? po?.vendorName}
                </p>
                <p className="text-xs text-slate-600">
                  Estimasi lead time: {pr?.leadTimeDays ?? po?.leadTimeDays} hari (Sabtu aktif)
                </p>
                {po && !hidePrices && <p className="text-xs text-slate-500">{po.vendorContact}</p>}
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="py-5">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-y border-slate-300 text-slate-700">
                  <th className="text-center py-2.5 px-2 w-10">No</th>
                  <th className="text-left py-2.5 px-3">Kode Material</th>
                  <th className="text-left py-2.5 px-3">Nama Material</th>
                  <th className="text-right py-2.5 px-3">Qty</th>
                  <th className="text-left py-2.5 px-2">Satuan</th>
                  {(pr || po) && !hidePrices && (
                    <>
                      <th className="text-right py-2.5 px-3">Harga Satuan</th>
                      <th className="text-right py-2.5 px-3">Subtotal</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 border-b border-slate-300">
                {mr?.items.map((i, idx) => (
                  <tr key={idx}>
                    <td className="text-center py-2.5 px-2 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono">{i.materialCode}</td>
                    <td className="py-2.5 px-3 font-medium">{i.materialName}</td>
                    <td className="text-right py-2.5 px-3 font-mono tabular-nums">
                      {formatNumber(i.qty)}
                    </td>
                    <td className="py-2.5 px-2">{i.uom}</td>
                  </tr>
                ))}
                {pr?.items.map((i, idx) => (
                  <tr key={idx}>
                    <td className="text-center py-2.5 px-2 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono">{i.materialCode}</td>
                    <td className="py-2.5 px-3 font-medium">{i.materialName}</td>
                    <td className="text-right py-2.5 px-3 font-mono tabular-nums">
                      {formatNumber(i.qty)}
                    </td>
                    <td className="py-2.5 px-2">{i.uom}</td>
                    {!hidePrices && (
                      <>
                        <td className="text-right py-2.5 px-3 font-mono tabular-nums">
                          {formatRupiah(i.estimatedUnitPrice)}
                        </td>
                        <td className="text-right py-2.5 px-3 font-mono font-semibold tabular-nums">
                          {formatRupiah(i.qty * i.estimatedUnitPrice)}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
                {po?.items.map((i, idx) => (
                  <tr key={idx}>
                    <td className="text-center py-2.5 px-2 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono">{i.materialCode}</td>
                    <td className="py-2.5 px-3 font-medium">{i.materialName}</td>
                    <td className="text-right py-2.5 px-3 font-mono tabular-nums">
                      {formatNumber(i.qty)}
                    </td>
                    <td className="py-2.5 px-2">{i.uom}</td>
                    {!hidePrices && (
                      <>
                        <td className="text-right py-2.5 px-3 font-mono tabular-nums">
                          {formatRupiah(i.unitPrice)}
                        </td>
                        <td className="text-right py-2.5 px-3 font-mono font-semibold tabular-nums">
                          {formatRupiah(i.qty * i.unitPrice)}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>

            {(pr || po) && !hidePrices && (
              <div className="flex justify-end mt-4">
                <div className="w-64 pt-2 border-t-2 border-[#0F172A] flex justify-between text-sm font-bold">
                  <span>{pr ? 'Estimasi Total' : 'Total Harga'}</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(pr?.totalEstimated ?? po?.totalAmount ?? 0)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {(mr?.notes || pr?.notes || po?.notes) && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs mb-6">
              <span className="font-semibold text-slate-700">Catatan: </span>
              <span className="text-slate-600">{mr?.notes ?? pr?.notes ?? po?.notes}</span>
            </div>
          )}

          {/* Digital Signature Blocks */}
          <div className="grid grid-cols-2 gap-10 pt-6 border-t border-slate-200 text-xs text-center">
            <div>
              <p className="text-slate-500">Diajukan Oleh,</p>
              <div className="h-20 flex flex-col items-center justify-center">
                <span className="font-mono text-xs font-bold tracking-[0.2em] px-3.5 py-1.5 border-2 border-slate-700 text-slate-800 rounded rotate-[-3deg] select-none">
                  SIGNED
                </span>
                <span className="text-[10px] text-slate-400 mt-1.5 tabular-nums">
                  {formatDateID(docDate)} · Ditandatangani secara digital
                </span>
              </div>
              <p className="font-semibold text-slate-900 border-t border-slate-300 pt-1.5 inline-block min-w-[190px]">
                {diajukanRole}
              </p>
            </div>

            <div>
              <p className="text-slate-500">
                {mr ? 'Diterima & Divalidasi Oleh,' : 'Disetujui Oleh,'}
              </p>
              <div className="h-20 flex flex-col items-center justify-center">
                {mr ? (
                  mr.status === 'Diproses ke PR' ? (
                    <>
                      <span className="font-mono text-xs font-bold tracking-[0.15em] px-3.5 py-1.5 border-2 border-teal-700 bg-teal-50 text-teal-800 rounded rotate-[-2deg] select-none">
                        ✓ SIGNED · PROSES PR
                      </span>
                      <span className="text-[10px] text-slate-400 mt-1.5 tabular-nums">
                        {formatDateID(
                          mr.validatedAt ??
                            (mr.linkedPrNumber
                              ? state.prs.find((p) => p.docNumber === mr.linkedPrNumber)?.date
                              : undefined) ??
                            mr.date
                        )}{' '}
                        · Ditandatangani secara digital
                      </span>
                    </>
                  ) : mr.status === 'Ditolak' ? (
                    <>
                      <span className="font-mono text-xs font-bold tracking-[0.14em] px-3.5 py-1.5 border-2 border-rose-700 bg-rose-50 text-rose-800 rounded rotate-[-3deg] select-none">
                        REJECTED · DITOLAK
                      </span>
                      <span className="text-[10px] text-rose-600 mt-1.5 tabular-nums">
                        {formatDateID(mr.rejectedAt ?? mr.validatedAt ?? mr.date)} · Ditandatangani secara digital
                      </span>
                    </>
                  ) : (
                    <span className="text-xs italic text-slate-400">
                      (Menunggu Validasi)
                    </span>
                  )
                ) : isManagerApproved ? (
                  <>
                    <span className="font-mono text-xs font-bold tracking-[0.14em] px-3.5 py-1.5 border-2 border-emerald-700 bg-emerald-50 text-emerald-800 rounded rotate-[-2deg] select-none">
                      ✓ SIGNED · APPROVED
                    </span>
                    <span className="text-[10px] text-slate-500 mt-1.5 tabular-nums">
                      {signedDate ? `${formatDateID(signedDate)} · ` : ''}Ditandatangani secara digital
                    </span>
                  </>
                ) : isManagerRejected ? (
                  <>
                    <span className="font-mono text-xs font-bold tracking-[0.18em] px-3.5 py-1.5 border-2 border-rose-700 bg-rose-50 text-rose-800 rounded rotate-[-3deg] select-none">
                      REJECTED
                    </span>
                    <span className="text-[10px] text-rose-600 mt-1.5 tabular-nums">
                      {po?.decisionNote ?? pr?.decisionNote ?? 'Ditolak Manager Procurement'}
                    </span>
                  </>
                ) : (
                  <span className="text-xs italic text-slate-400">
                    (Menunggu Tanda Tangan)
                  </span>
                )}
              </div>
              <p className="font-semibold text-slate-900 border-t border-slate-300 pt-1.5 inline-block min-w-[190px]">
                {mr ? 'Staff Procurement' : 'Manager Procurement'}
              </p>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 text-center mt-8">
            Dokumen dicetak dari Sistem Procurement PT Megah Abadi
            {hidePrices ? ' · Salinan Operasional Warehouse (Tanpa Nominal Harga).' : '.'}
          </p>
        </div>
      </div>
    </div>
  );
};
