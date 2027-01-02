/**
 * Daftar Hari Libur Nasional Indonesia (format YYYY-MM-DD).
 *
 * CATATAN PEMELIHARAAN:
 * Daftar di bawah berisi tanggal libur tetap nasional tahun 2026 & 2027.
 * Untuk menambahkan hari raya keagamaan (Idul Fitri, Nyepi, Waisak, Kenaikan
 * Yesus Kristus, Idul Adha, Tahun Baru Islam, Maulid Nabi, Imlek) maupun
 * Cuti Bersama sesuai SKB 3 Menteri, cukup tambahkan baris baru di array ini.
 */
export interface HariLiburNasional {
  tanggal: string; // 'YYYY-MM-DD'
  keterangan: string;
}

export const HARI_LIBUR_NASIONAL: HariLiburNasional[] = [
  // === 2026 (Tanggal Merah Tetap Nasional) ===
  { tanggal: '2026-01-01', keterangan: 'Tahun Baru 2026 Masehi' },
  { tanggal: '2026-05-01', keterangan: 'Hari Buruh Internasional' },
  { tanggal: '2026-06-01', keterangan: 'Hari Lahir Pancasila' },
  { tanggal: '2026-08-17', keterangan: 'Hari Kemerdekaan RI' },
  { tanggal: '2026-12-25', keterangan: 'Hari Raya Natal' },

  // === 2027 (Tanggal Merah Tetap Nasional) ===
  { tanggal: '2027-01-01', keterangan: 'Tahun Baru 2027 Masehi' },
  { tanggal: '2027-05-01', keterangan: 'Hari Buruh Internasional' },
  { tanggal: '2027-06-01', keterangan: 'Hari Lahir Pancasila' },
  { tanggal: '2027-08-17', keterangan: 'Hari Kemerdekaan RI' },
  { tanggal: '2027-12-25', keterangan: 'Hari Raya Natal' },

  // Tambahkan hari raya keagamaan & cuti bersama SKB 3 Menteri di bawah ini:
  // { tanggal: '2027-03-10', keterangan: 'Hari Raya Idul Fitri (contoh)' },
];

export interface EstimasiKirimResult {
  tanggal: string; // 'YYYY-MM-DD'
  skippedSundays: number;
  skippedHolidays: string[]; // nama/keterangan libur yang dilewati
  skippedSummary: string; // ringkasan singkat untuk ditampilkan di UI
}

function parseISODateParts(iso: string): { y: number; m: number; d: number } {
  const clean = iso.slice(0, 10);
  const parts = clean.split('-').map((n) => parseInt(n, 10));
  if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
    return { y: parts[0], m: parts[1], d: parts[2] };
  }
  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Menghitung Estimasi Tanggal Kirim dari tanggal mulai + lead time (hari kerja pengiriman):
 * - Hari Sabtu (day === 6): TETAP dihitung sebagai hari pengiriman.
 * - Hari Minggu (day === 0): DILEWATI.
 * - Tanggal merah pada HARI_LIBUR_NASIONAL: DILEWATI.
 */
export function hitungEstimasiKirim(
  tanggalMulai: string,
  leadTimeHari: number
): EstimasiKirimResult {
  const { y, m, d } = parseISODateParts(tanggalMulai);
  const cursor = new Date(y, m - 1, d);
  const targetDays = Math.max(0, Math.round(leadTimeHari));

  let counted = 0;
  let skippedSundays = 0;
  const skippedHolidays: string[] = [];

  const holidayMap = new Map<string, string>();
  for (const h of HARI_LIBUR_NASIONAL) {
    holidayMap.set(h.tanggal, h.keterangan);
  }

  let safety = 0;
  while (counted < targetDays && safety < 365) {
    safety += 1;
    cursor.setDate(cursor.getDate() + 1);
    const iso = toISODate(cursor);
    const dayOfWeek = cursor.getDay();
    const holidayName = holidayMap.get(iso);

    if (dayOfWeek === 0) {
      skippedSundays += 1;
      continue;
    }

    if (holidayName) {
      if (!skippedHolidays.includes(holidayName)) {
        skippedHolidays.push(holidayName);
      }
      continue;
    }

    // Senin–Sabtu (selama bukan tanggal merah) tetap dihitung
    counted += 1;
  }

  const parts: string[] = [];
  if (skippedHolidays.length > 0) {
    parts.push(...skippedHolidays);
  }
  if (skippedSundays > 0) {
    parts.push(skippedSundays === 1 ? 'Minggu' : `${skippedSundays} Minggu`);
  }

  const skippedSummary =
    parts.length > 0
      ? `Melewati: ${parts.join(' & ')}`
      : 'Sabtu aktif; Minggu & tgl merah libur';

  return {
    tanggal: toISODate(cursor),
    skippedSundays,
    skippedHolidays,
    skippedSummary,
  };
}
