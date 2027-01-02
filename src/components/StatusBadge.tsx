import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  // Kuning / Amber: Menunggu / Diajukan
  Diajukan: 'bg-amber-50 text-amber-800 border border-amber-200',
  'Menunggu Approval': 'bg-amber-50 text-amber-800 border border-amber-200',
  Menunggu: 'bg-amber-50 text-amber-800 border border-amber-200',
  'Menunggu Barang': 'bg-amber-50 text-amber-800 border border-amber-200',
  'Belum Diterima': 'bg-amber-50 text-amber-800 border border-amber-200',
  'Pembayaran Ditahan': 'bg-amber-50 text-amber-800 border border-amber-200',
  // Biru: Diproses / Siap Dibayar
  'Diproses ke PR': 'bg-sky-50 text-sky-800 border border-sky-200',
  'Diproses ke PO': 'bg-sky-50 text-sky-800 border border-sky-200',
  'Siap Dibayar': 'bg-sky-50 text-sky-800 border border-sky-200',
  Masuk: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  Keluar: 'bg-amber-50 text-amber-800 border border-amber-200',
  // Hijau: Approved / Disetujui / Aman / Diterima / Dicatat / Lunas
  Disetujui: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  Aman: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  Diterima: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  'Sudah Diterima': 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  Dicatat: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  Lunas: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  // Merah: Ditolak / Reject / Menipis
  Ditolak: 'bg-rose-50 text-rose-800 border border-rose-200',
  'Reject / Ditolak': 'bg-rose-50 text-rose-800 border border-rose-200',
  'WH: Reject': 'bg-rose-50 text-rose-800 border border-rose-200',
  'Ditolak Manager — Tidak Diterima': 'bg-rose-50 text-rose-800 border border-rose-200',
  Menipis: 'bg-rose-50 text-rose-800 border border-rose-200',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const style = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${style} ${className}`}
    >
      {status}
    </span>
  );
};

interface BrandMarkProps {
  variant?: 'light' | 'dark';
  size?: number;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ variant = 'dark', size = 34 }) => {
  const strokeColor = variant === 'dark' ? '#F59E0B' : '#B45309';
  const fillBg = variant === 'dark' ? 'rgba(217, 119, 6, 0.14)' : 'rgba(217, 119, 6, 0.10)';
  const accentFill = variant === 'dark' ? '#14B8A6' : '#0D9488';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Logo PT Megah Abadi"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="8" fill={fillBg} stroke={strokeColor} strokeWidth="1.2" />
      <path
        d="M20 7L30 16.5L20 33L10 16.5L20 7Z"
        stroke={strokeColor}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M10 16.5H30" stroke={strokeColor} strokeWidth="1.3" strokeLinecap="round" />
      <path
        d="M20 7L15.5 16.5L20 33L24.5 16.5L20 7Z"
        stroke={accentFill}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
};
