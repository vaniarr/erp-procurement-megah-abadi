import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  GitBranch,
  LayoutDashboard,
  Menu,
  ReceiptText,
  RotateCcw,
  Warehouse,
  X,
} from 'lucide-react';
import {
  ERPState,
  InvoiceRefType,
  Material,
  MaterialRequisition,
  NavSection,
  PrintDocRef,
  ProcurementTab,
  PurchaseOrder,
  PurchaseRequisition,
  StockMovement,
  StockOutPurpose,
  ToastMessage,
  Vendor,
} from './types/erp';
import { buildInitialERPState, STORAGE_KEY } from './data/seedData';
import { createId, formatNumber, todayISO } from './utils/format';
import { BrandMark } from './components/StatusBadge';
import { ToastContainer } from './components/ToastContainer';
import { Modal } from './components/Modal';
import { DashboardView } from './components/DashboardView';
import { MasterDataView } from './components/MasterDataView';
import { ProcurementFlowView } from './components/ProcurementFlowView';
import { WarehouseView } from './components/WarehouseView';
import { FinanceView } from './components/FinanceView';
import { PrintPreviewModal } from './components/PrintPreviewModal';

function loadInitialState(): ERPState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialERPState();
    const parsed = JSON.parse(raw) as Partial<ERPState>;
    if (
      Array.isArray(parsed.materials) &&
      Array.isArray(parsed.vendors) &&
      Array.isArray(parsed.mrs) &&
      Array.isArray(parsed.prs) &&
      Array.isArray(parsed.pos)
    ) {
      return {
        materials: parsed.materials,
        vendors: parsed.vendors,
        mrs: parsed.mrs,
        prs: parsed.prs,
        pos: parsed.pos.map((p) => ({
          ...p,
          warehouseStatus: p.warehouseStatus ?? (p.warehouseConfirmed ? 'received' : 'pending'),
        })),
        stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      };
    }
    return buildInitialERPState();
  } catch {
    return buildInitialERPState();
  }
}

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan pengadaan, peringatan stok menipis, dan alur MR → PR → PO.',
  },
  master_data: {
    title: 'Master Data',
    subtitle: 'Daftar bahan baku material perhiasan dan direktori vendor pemasok.',
  },
  procurement: {
    title: 'Proses MR - PR - PO',
    subtitle: 'Alur terintegrasi dari pengajuan material, pemilihan vendor, hingga approval PO.',
  },
  warehouse: {
    title: 'Tampilan Warehouse',
    subtitle: 'Acuan Penerimaan Barang dari PO yang sudah di-Approve oleh Procurement.',
  },
  finance: {
    title: 'Tampilan Finance',
    subtitle: 'Acuan Tagihan & Pembayaran vendor berdasarkan PO Approved dan status barang.',
  },
};

export default function App() {
  const [state, setState] = useState<ERPState>(loadInitialState);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [masterTab, setMasterTab] = useState<'materials' | 'vendors'>('materials');
  const [procurementTab, setProcurementTab] = useState<ProcurementTab>('mr');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [prefillMRMaterial, setPrefillMRMaterial] = useState<Material | null>(null);
  const [printRef, setPrintRef] = useState<PrintDocRef | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, message?: string) => {
      const id = createId('toast');
      setToasts((prev) => [...prev, { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleNavigate = (
    section: NavSection,
    subTab?: ProcurementTab | 'materials' | 'vendors'
  ) => {
    setActiveSection(section);
    if (section === 'master_data' && (subTab === 'materials' || subTab === 'vendors')) {
      setMasterTab(subTab);
    }
    if (
      section === 'procurement' &&
      (subTab === 'mr' || subTab === 'pr' || subTab === 'po')
    ) {
      setProcurementTab(subTab);
    }
    setMobileNavOpen(false);
  };

  // Master Data handlers
  const handleSaveMaterial = (material: Material, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      materials: isNew
        ? [...prev.materials, material]
        : prev.materials.map((m) => (m.id === material.id ? material : m)),
    }));
    addToast(
      'success',
      isNew ? 'Material ditambahkan' : 'Material diperbarui',
      `${material.code} — ${material.name}`
    );
  };

  const handleSaveVendor = (vendor: Vendor, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      vendors: isNew
        ? [...prev.vendors, vendor]
        : prev.vendors.map((v) => (v.id === vendor.id ? vendor : v)),
    }));
    addToast(
      'success',
      isNew ? 'Vendor ditambahkan' : 'Data vendor diperbarui',
      `${vendor.code} — ${vendor.name}`
    );
  };

  // MR / PR / PO handlers
  const handleQuickCreateMR = (material: Material) => {
    setPrefillMRMaterial(material);
    setActiveSection('procurement');
    setProcurementTab('mr');
    setMobileNavOpen(false);
  };

  const handleCreateMR = (mr: MaterialRequisition) => {
    setState((prev) => ({ ...prev, mrs: [mr, ...prev.mrs] }));
    addToast('success', `${mr.docNumber} diajukan`, 'Klik "Proses ke PR" untuk melanjutkan.');
  };

  const handleCreatePR = (pr: PurchaseRequisition, sourceMrId: string) => {
    setState((prev) => ({
      ...prev,
      prs: [pr, ...prev.prs],
      mrs: prev.mrs.map((m) =>
        m.id === sourceMrId
          ? {
              ...m,
              status: 'Diproses ke PR',
              linkedPrNumber: pr.docNumber,
              validatedBy: 'Staff Procurement',
              validatedAt: pr.date,
            }
          : m
      ),
    }));
    addToast(
      'success',
      `${pr.docNumber} dibuat`,
      `Vendor ${pr.selectedVendorName} dipilih · Menunggu Approval.`
    );
  };

  const handleDecisionPR = (prId: string, approved: boolean, note: string) => {
    const target = state.prs.find((p) => p.id === prId);
    const today = todayISO();
    setState((prev) => ({
      ...prev,
      prs: prev.prs.map((p) =>
        p.id === prId
          ? {
              ...p,
              status: approved ? 'Disetujui' : 'Ditolak',
              decisionNote: note || (approved ? 'Disetujui Manager.' : 'Ditolak Manager.'),
              decisionAt: today,
              signedBy: approved ? 'Manager Procurement' : undefined,
              signedAt: approved ? today : undefined,
            }
          : p
      ),
    }));
    if (target) {
      addToast(
        approved ? 'success' : 'error',
        `${target.docNumber} ${approved ? 'Disetujui' : 'Ditolak'}`,
        approved ? 'Siap klik "Terbitkan PO".' : note || undefined
      );
    }
  };

  const handleCreatePO = (po: PurchaseOrder, sourcePrId: string) => {
    setState((prev) => ({
      ...prev,
      pos: [po, ...prev.pos],
      prs: prev.prs.map((p) =>
        p.id === sourcePrId
          ? { ...p, status: 'Diproses ke PO', linkedPoNumber: po.docNumber }
          : p
      ),
    }));
    addToast(
      'success',
      `${po.docNumber} diterbitkan`,
      'Silakan klik Approve agar otomatis masuk ke Warehouse & Finance.'
    );
  };

  const handleDecisionPO = (poId: string, approved: boolean, note: string) => {
    const target = state.pos.find((p) => p.id === poId);
    const today = todayISO();
    setState((prev) => ({
      ...prev,
      pos: prev.pos.map((p) =>
        p.id === poId
          ? {
              ...p,
              status: approved ? 'Approved' : 'Ditolak',
              decisionNote: note || (approved ? 'Approved oleh Manager.' : 'Ditolak oleh Manager.'),
              decisionAt: today,
              signedBy: approved ? 'Manager Procurement' : undefined,
              signedAt: approved ? today : undefined,
            }
          : p
      ),
    }));
    if (target) {
      addToast(
        approved ? 'success' : 'error',
        `${target.docNumber} ${approved ? 'Approved' : 'Ditolak'}`,
        approved
          ? 'PO otomatis tampil di Tampilan Warehouse dan Tampilan Finance.'
          : note || undefined
      );
    }
  };

  // Warehouse receipt confirmation (supports initial receive & re-receiving replacement goods)
  const handleConfirmWarehouse = (
    poId: string,
    payload: { conditionOk: boolean; receiverName: string; receivedDate: string }
  ) => {
    const target = state.pos.find((p) => p.id === poId);
    if (!target || target.warehouseConfirmed) return;

    setState((prev) => {
      const newMovements: StockMovement[] = [];
      const updatedMaterials = prev.materials.map((mat) => {
        const received = target.items.find((i) => i.materialId === mat.id);
        if (!received) return mat;
        const nextBalance = mat.currentStock + received.qty;
        newMovements.push({
          id: createId('sm'),
          date: payload.receivedDate,
          type: 'IN',
          materialId: mat.id,
          materialCode: mat.code,
          materialName: mat.name,
          uom: mat.uom,
          qty: received.qty,
          balanceAfter: nextBalance,
          reference: target.docNumber,
          note: `Penerimaan barang dari ${target.vendorName}${
            payload.receiverName ? ` (Oleh: ${payload.receiverName})` : ''
          }`,
        });
        return { ...mat, currentStock: nextBalance };
      });

      return {
        ...prev,
        materials: updatedMaterials,
        pos: prev.pos.map((p) =>
          p.id === poId
            ? {
                ...p,
                warehouseStatus: 'received',
                warehouseConfirmed: true,
                warehouseConfirmedAt: payload.receivedDate,
                warehouseReceiverName: payload.receiverName,
                warehouseConditionChecked: payload.conditionOk,
                warehouseRejectReason: undefined,
                warehouseRejectedQty: undefined,
                warehouseRejectedNote: undefined,
                warehouseRejectedAt: undefined,
              }
            : p
        ),
        stockMovements: [...newMovements, ...prev.stockMovements],
      };
    });

    const itemSummary = target.items
      .map((i) => `+${formatNumber(i.qty)} ${i.uom} ${i.materialName}`)
      .join(', ');
    addToast(
      'success',
      `${target.docNumber} Sudah Diterima`,
      `Stok bertambah (${itemSummary}) & status Finance ikut ter-update.`
    );
  };

  // Warehouse goods rejection (stock does NOT increase)
  const handleRejectGoods = (
    poId: string,
    payload: { reason: string; rejectedQty: number; note: string }
  ) => {
    const target = state.pos.find((p) => p.id === poId);
    if (!target) return;

    setState((prev) => ({
      ...prev,
      pos: prev.pos.map((p) =>
        p.id === poId
          ? {
              ...p,
              warehouseStatus: 'rejected',
              warehouseConfirmed: false,
              warehouseRejectReason: payload.reason,
              warehouseRejectedQty: payload.rejectedQty,
              warehouseRejectedNote: payload.note,
              warehouseRejectedAt: todayISO(),
            }
          : p
      ),
    }));

    addToast(
      'warning',
      `${target.docNumber} Ditolak Warehouse`,
      `Stok tidak ditambah. Alasan: ${payload.reason}. Pembayaran Finance ditahan.`
    );
  };

  // Warehouse outgoing stock recording
  const handleReduceStock = (payload: {
    materialId: string;
    qty: number;
    purpose: StockOutPurpose;
    note: string;
  }) => {
    const mat = state.materials.find((m) => m.id === payload.materialId);
    if (!mat || payload.qty <= 0 || payload.qty > mat.currentStock) return;

    const nextBalance = mat.currentStock - payload.qty;
    const movement: StockMovement = {
      id: createId('sm'),
      date: todayISO(),
      type: 'OUT',
      materialId: mat.id,
      materialCode: mat.code,
      materialName: mat.name,
      uom: mat.uom,
      qty: payload.qty,
      balanceAfter: nextBalance,
      reference: payload.purpose,
      note: payload.note.trim() || undefined,
    };

    setState((prev) => ({
      ...prev,
      materials: prev.materials.map((m) =>
        m.id === payload.materialId ? { ...m, currentStock: Math.max(0, m.currentStock - payload.qty) } : m
      ),
      stockMovements: [movement, ...prev.stockMovements],
    }));

    const nowLow = nextBalance <= mat.minStock;
    addToast(
      nowLow ? 'warning' : 'success',
      `Stok ${mat.name} dikurangi`,
      `-${formatNumber(payload.qty)} ${mat.uom} (${payload.purpose}). Sisa: ${formatNumber(nextBalance)} ${mat.uom}${
        nowLow ? ' — Status MENIPIS!' : ''
      }`
    );
  };

  // Finance invoice / payment confirmation & editing
  const handleRecordFinancePayment = (
    poId: string,
    invoiceNumber: string,
    invoiceRefType: InvoiceRefType
  ) => {
    const target = state.pos.find((p) => p.id === poId);
    if (!target) return;
    const wasPaid = target.financeConfirmed;

    setState((prev) => ({
      ...prev,
      pos: prev.pos.map((p) =>
        p.id === poId
          ? {
              ...p,
              financeConfirmed: true,
              financeConfirmedAt: p.financeConfirmedAt ?? todayISO(),
              invoiceNumber,
              invoiceRefType,
            }
          : p
      ),
    }));

    const refLabel = invoiceRefType === 'PO_REF' ? 'Ref PO' : 'Inv Vendor';
    addToast(
      'success',
      wasPaid ? `Referensi invoice ${target.docNumber} diperbarui` : `${target.docNumber} ditandai Lunas`,
      `${refLabel}: ${invoiceNumber} berhasil disimpan oleh Finance.`
    );
  };

  const handleResetDemo = () => {
    const fresh = buildInitialERPState();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setResetModalOpen(false);
    addToast('info', 'Data demo dikembalikan', 'Seluruh data kembali ke kondisi awal presentasi.');
  };

  // Live sidebar badge counters
  const lowStockCount = state.materials.filter((m) => m.currentStock <= m.minStock).length;
  const pendingFlowCount =
    state.mrs.filter((m) => m.status === 'Diajukan').length +
    state.prs.filter((p) => p.status === 'Menunggu Approval' || p.status === 'Disetujui').length +
    state.pos.filter((p) => p.status === 'Menunggu Approval').length;
  const warehousePendingCount = state.pos.filter(
    (p) =>
      p.status === 'Approved' &&
      (p.warehouseStatus ? p.warehouseStatus === 'pending' : !p.warehouseConfirmed)
  ).length;
  const financePendingCount = state.pos.filter(
    (p) => p.status === 'Approved' && !p.financeConfirmed
  ).length;

  const mainNavItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: string;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'master_data',
      label: 'Master Data',
      icon: Database,
      badge: lowStockCount,
      badgeTone: 'bg-rose-500/20 text-rose-200',
    },
    {
      id: 'procurement',
      label: 'Proses MR - PR - PO',
      icon: GitBranch,
      badge: pendingFlowCount,
      badgeTone: 'bg-amber-500/20 text-amber-200',
    },
  ];

  const divisionNavItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge: number;
    badgeTone: string;
  }> = [
    {
      id: 'warehouse',
      label: 'Tampilan Warehouse',
      icon: Warehouse,
      badge: warehousePendingCount,
      badgeTone: 'bg-teal-500/20 text-teal-200',
    },
    {
      id: 'finance',
      label: 'Tampilan Finance',
      icon: ReceiptText,
      badge: financePendingCount,
      badgeTone: 'bg-sky-500/20 text-sky-200',
    },
  ];

  const currentMeta = SECTION_META[activeSection];

  const renderNavButton = (item: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: string;
  }) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavigate(item.id)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left text-[13px] font-medium transition-colors ${
          isActive
            ? 'bg-teal-600/20 text-teal-200'
            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-400' : 'text-slate-400'}`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge !== undefined && item.badge > 0 && (
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold tabular-nums shrink-0 ${item.badgeTone}`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-[#0F172A] text-slate-200">
      <div className="flex items-center justify-between gap-3 px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark variant="dark" size={36} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white tracking-tight truncate">
              PT Megah Abadi
            </p>
            <p className="text-[11px] text-amber-400/90 truncate">
              ERP Procurement · MR–PR–PO
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-5 overflow-y-auto">
        <div className="space-y-1.5">{mainNavItems.map(renderNavButton)}</div>

        <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
          <p className="px-3 pt-1 pb-1 text-[10px] font-semibold tracking-wider text-slate-400">
            DIVISI TERKAIT
          </p>
          {divisionNavItems.map(renderNavButton)}
        </div>
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2">
        <button
          type="button"
          onClick={() => setResetModalOpen(true)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 hover:text-white transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Data Demo
        </button>
        <p className="text-[10px] text-slate-500 text-center">
          Data tersimpan otomatis di browser
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {renderSidebar()}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">
            {renderSidebar()}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate leading-tight">
                {currentMeta.title}
              </h1>
              <p className="text-xs text-slate-500 truncate mt-0.5">{currentMeta.subtitle}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1360px] w-full mx-auto no-print">
          {activeSection === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={handleNavigate}
              onQuickCreateMR={handleQuickCreateMR}
              onOpenPrint={setPrintRef}
            />
          )}

          {activeSection === 'master_data' && (
            <MasterDataView
              key={`master-${masterTab}`}
              materials={state.materials}
              vendors={state.vendors}
              initialTab={masterTab}
              onSaveMaterial={handleSaveMaterial}
              onSaveVendor={handleSaveVendor}
              onQuickCreateMR={handleQuickCreateMR}
            />
          )}

          {activeSection === 'procurement' && (
            <ProcurementFlowView
              state={state}
              activeTab={procurementTab}
              onTabChange={setProcurementTab}
              prefillMRMaterial={prefillMRMaterial}
              onClearPrefillMRMaterial={() => setPrefillMRMaterial(null)}
              onCreateMR={handleCreateMR}
              onCreatePR={handleCreatePR}
              onDecisionPR={handleDecisionPR}
              onCreatePO={handleCreatePO}
              onDecisionPO={handleDecisionPO}
              onOpenPrint={setPrintRef}
            />
          )}

          {activeSection === 'warehouse' && (
            <WarehouseView
              pos={state.pos}
              materials={state.materials}
              stockMovements={state.stockMovements}
              onConfirmReceive={handleConfirmWarehouse}
              onRejectGoods={handleRejectGoods}
              onReduceStock={handleReduceStock}
              onOpenPrint={setPrintRef}
            />
          )}

          {activeSection === 'finance' && (
            <FinanceView
              pos={state.pos}
              onRecordPayment={handleRecordFinancePayment}
              onOpenPrint={setPrintRef}
            />
          )}
        </main>
      </div>

      <Modal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Data Demo?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
            >
              Ya, Reset Sekarang
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Seluruh perubahan stok dan dokumen MR, PR, PO akan dikembalikan ke data awal studi kasus
          PT Megah Abadi.
        </p>
      </Modal>

      <PrintPreviewModal
        docRef={printRef}
        state={state}
        onClose={() => setPrintRef(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
