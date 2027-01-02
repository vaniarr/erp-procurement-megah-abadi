import React, { useState } from 'react';
import { Building2, Edit3, Package, Plus, Star } from 'lucide-react';
import { Material, MaterialCategory, Vendor } from '../types/erp';
import { createId, formatNumber, formatRupiah } from '../utils/format';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

interface MasterDataViewProps {
  materials: Material[];
  vendors: Vendor[];
  initialTab?: 'materials' | 'vendors';
  onSaveMaterial: (material: Material, isNew: boolean) => void;
  onSaveVendor: (vendor: Vendor, isNew: boolean) => void;
  onQuickCreateMR: (material: Material) => void;
}

const VENDOR_CATEGORIES = [
  'Emas & Perak',
  'Perak & Semi Component',
  'Batu Permata',
  'Cairan Krum',
  'Packaging',
];

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  materials,
  vendors,
  initialTab = 'materials',
  onSaveMaterial,
  onSaveVendor,
  onQuickCreateMR,
}) => {
  const [tab, setTab] = useState<'materials' | 'vendors'>(initialTab);
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');

  const lowStockCount = materials.filter((m) => m.currentStock <= m.minStock).length;
  const displayedMaterials =
    stockFilter === 'low'
      ? materials.filter((m) => m.currentStock <= m.minStock)
      : materials;

  // Material modal
  const [matOpen, setMatOpen] = useState(false);
  const [editingMat, setEditingMat] = useState<Material | null>(null);
  const [matForm, setMatForm] = useState({
    code: '',
    name: '',
    category: 'RM' as MaterialCategory,
    currentStock: 0,
    minStock: 100,
    uom: 'gram',
    standardPrice: 0,
    vendorCategory: 'Emas & Perak',
  });

  // Vendor modal
  const [vndOpen, setVndOpen] = useState(false);
  const [editingVnd, setEditingVnd] = useState<Vendor | null>(null);
  const [vndForm, setVndForm] = useState({
    code: '',
    name: '',
    category: 'Emas & Perak',
    priceIndex: 1.0,
    estimatedPriceNote: '',
    leadTimeDays: 3,
    rating: 4.5,
    contact: '',
  });

  const openNewMat = () => {
    setEditingMat(null);
    setMatForm({
      code: '',
      name: '',
      category: 'RM',
      currentStock: 0,
      minStock: 100,
      uom: 'gram',
      standardPrice: 0,
      vendorCategory: 'Emas & Perak',
    });
    setMatOpen(true);
  };

  const openEditMat = (m: Material) => {
    setEditingMat(m);
    setMatForm({
      code: m.code,
      name: m.name,
      category: m.category,
      currentStock: m.currentStock,
      minStock: m.minStock,
      uom: m.uom,
      standardPrice: m.standardPrice,
      vendorCategory: m.vendorCategory,
    });
    setMatOpen(true);
  };

  const submitMat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.code.trim() || !matForm.name.trim()) return;
    onSaveMaterial(
      {
        id: editingMat ? editingMat.id : createId('mat'),
        code: matForm.code.trim().toUpperCase(),
        name: matForm.name.trim(),
        category: matForm.category,
        currentStock: Number(matForm.currentStock),
        minStock: Number(matForm.minStock),
        uom: matForm.uom.trim(),
        standardPrice: Number(matForm.standardPrice),
        vendorCategory: matForm.vendorCategory,
      },
      !editingMat
    );
    setMatOpen(false);
  };

  const openNewVnd = () => {
    setEditingVnd(null);
    setVndForm({
      code: `VND-${String(vendors.length + 1).padStart(3, '0')}`,
      name: '',
      category: 'Emas & Perak',
      priceIndex: 1.0,
      estimatedPriceNote: '',
      leadTimeDays: 4,
      rating: 4.5,
      contact: '',
    });
    setVndOpen(true);
  };

  const openEditVnd = (v: Vendor) => {
    setEditingVnd(v);
    setVndForm({
      code: v.code,
      name: v.name,
      category: v.category,
      priceIndex: v.priceIndex,
      estimatedPriceNote: v.estimatedPriceNote,
      leadTimeDays: v.leadTimeDays,
      rating: v.rating,
      contact: v.contact,
    });
    setVndOpen(true);
  };

  const submitVnd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vndForm.code.trim() || !vndForm.name.trim()) return;
    onSaveVendor(
      {
        id: editingVnd ? editingVnd.id : createId('vnd'),
        code: vndForm.code.trim().toUpperCase(),
        name: vndForm.name.trim(),
        category: vndForm.category,
        priceIndex: Number(vndForm.priceIndex) || 1.0,
        estimatedPriceNote: vndForm.estimatedPriceNote.trim(),
        leadTimeDays: Number(vndForm.leadTimeDays),
        rating: Math.min(5, Math.max(1, Number(vndForm.rating))),
        contact: vndForm.contact.trim(),
      },
      !editingVnd
    );
    setVndOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header tabs & Add button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center p-1 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('materials')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'materials'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="w-4 h-4" />
            Master Material ({materials.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('vendors')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'vendors'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Master Vendor ({vendors.length})
          </button>
        </div>

        <button
          type="button"
          onClick={tab === 'materials' ? openNewMat : openNewVnd}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {tab === 'materials' ? 'Tambah Material' : 'Tambah Vendor'}
        </button>
      </div>

      {/* 1-sentence guide */}
      <p className="text-xs sm:text-sm text-slate-600 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        {tab === 'materials'
          ? 'Pantau stok bahan baku perhiasan secara langsung; jika status Menipis, klik + Buat MR untuk mengajukan pengadaan.'
          : 'Daftar vendor terpusat beserta perbandingan harga estimasi, lead time, dan rating untuk memudahkan pemilihan saat membuat PR.'}
      </p>

      {tab === 'materials' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setStockFilter('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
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
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  stockFilter === 'low'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                Hanya Stok Menipis ({lowStockCount})
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Batas <span className="font-semibold text-rose-700">Menipis</span>: stok &le; stok minimum.
            </p>
          </div>

          {displayedMaterials.length === 0 ? (
            <div className="py-10 text-center text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
              Tidak ada material dengan stok menipis. Seluruh stok berada di atas batas minimum.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="text-left py-2.5 pr-3">Kode</th>
                    <th className="text-left py-2.5 px-3">Nama Material</th>
                    <th className="text-right py-2.5 px-3">Stok</th>
                    <th className="text-right py-2.5 px-3">Stok Min</th>
                    <th className="text-right py-2.5 px-3">Harga Standar</th>
                    <th className="text-left py-2.5 px-3">Status</th>
                    <th className="text-right py-2.5 pl-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedMaterials.map((m) => {
                    const isLow = m.currentStock <= m.minStock;
                    return (
                      <tr
                        key={m.id}
                        className={isLow ? 'bg-rose-50/35 hover:bg-rose-50/60' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {m.code}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900">
                          {m.name}
                          <span className="text-xs font-normal text-slate-400 ml-2">
                            {m.vendorCategory}
                          </span>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            isLow ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {formatNumber(m.currentStock)} {m.uom}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatNumber(m.minStock)} {m.uom}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {formatRupiah(m.standardPrice)}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={isLow ? 'Menipis' : 'Aman'} />
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onQuickCreateMR(m)}
                              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                                isLow
                                  ? 'bg-teal-700 hover:bg-teal-800 text-white'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                              }`}
                            >
                              + Buat MR
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditMat(m)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              title="Edit material"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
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
      )}

      {tab === 'vendors' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="text-left py-2.5 pr-3">Kode</th>
                  <th className="text-left py-2.5 px-3">Nama Vendor</th>
                  <th className="text-left py-2.5 px-3">Kategori</th>
                  <th className="text-left py-2.5 px-3">Harga Estimasi</th>
                  <th className="text-right py-2.5 px-3">Lead Time</th>
                  <th className="text-center py-2.5 px-3">Rating</th>
                  <th className="text-right py-2.5 pl-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {v.code}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-slate-900 whitespace-nowrap">{v.name}</p>
                      <p className="text-[11px] text-slate-500">{v.contact}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {v.category}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      <span className="font-mono font-medium text-slate-900 mr-1.5 tabular-nums">
                        {Math.round(v.priceIndex * 100)}% std
                      </span>
                      <span className="text-slate-500">{v.estimatedPriceNote}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {v.leadTimeDays} hari
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-700 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        {v.rating.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditVnd(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Material Modal */}
      <Modal
        isOpen={matOpen}
        onClose={() => setMatOpen(false)}
        title={editingMat ? 'Edit Material' : 'Tambah Material Baru'}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMatOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="mat-simple-form"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              Simpan
            </button>
          </>
        }
      >
        <form id="mat-simple-form" onSubmit={submitMat} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode *</label>
              <input
                required
                value={matForm.code}
                onChange={(e) => setMatForm({ ...matForm, code: e.target.value })}
                placeholder="RM-PLT-950"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
              <select
                value={matForm.vendorCategory}
                onChange={(e) => setMatForm({ ...matForm, vendorCategory: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {VENDOR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Material *</label>
            <input
              required
              value={matForm.name}
              onChange={(e) => setMatForm({ ...matForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Stok *</label>
              <input
                type="number"
                min={0}
                required
                value={matForm.currentStock}
                onChange={(e) => setMatForm({ ...matForm, currentStock: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Stok Min *</label>
              <input
                type="number"
                min={0}
                required
                value={matForm.minStock}
                onChange={(e) => setMatForm({ ...matForm, minStock: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Satuan *</label>
              <input
                required
                value={matForm.uom}
                onChange={(e) => setMatForm({ ...matForm, uom: e.target.value })}
                placeholder="gram / pcs"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Harga Standar per Satuan (Rp) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={matForm.standardPrice}
              onChange={(e) => setMatForm({ ...matForm, standardPrice: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Vendor Modal */}
      <Modal
        isOpen={vndOpen}
        onClose={() => setVndOpen(false)}
        title={editingVnd ? 'Edit Vendor' : 'Tambah Vendor Baru'}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setVndOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="vnd-simple-form"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              Simpan
            </button>
          </>
        }
      >
        <form id="vnd-simple-form" onSubmit={submitVnd} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode *</label>
              <input
                required
                value={vndForm.code}
                onChange={(e) => setVndForm({ ...vndForm, code: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
              <select
                value={vndForm.category}
                onChange={(e) => setVndForm({ ...vndForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {VENDOR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Vendor *</label>
            <input
              required
              value={vndForm.name}
              onChange={(e) => setVndForm({ ...vndForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Indeks Harga (1.0 = std)
              </label>
              <input
                type="number"
                step="0.01"
                min={0.5}
                max={2}
                value={vndForm.priceIndex}
                onChange={(e) => setVndForm({ ...vndForm, priceIndex: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Lead Time (hari) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={vndForm.leadTimeDays}
                onChange={(e) => setVndForm({ ...vndForm, leadTimeDays: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rating (1–5) *
              </label>
              <input
                type="number"
                step="0.1"
                min={1}
                max={5}
                required
                value={vndForm.rating}
                onChange={(e) => setVndForm({ ...vndForm, rating: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Catatan Harga Estimasi
            </label>
            <input
              value={vndForm.estimatedPriceNote}
              onChange={(e) => setVndForm({ ...vndForm, estimatedPriceNote: e.target.value })}
              placeholder="mis. Diskon 3% untuk pembelian grosir"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kontak / Email</label>
            <input
              value={vndForm.contact}
              onChange={(e) => setVndForm({ ...vndForm, contact: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
