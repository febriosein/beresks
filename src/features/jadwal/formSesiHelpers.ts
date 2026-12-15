import type { SesiKelas } from '../../data/db.js';
import { parseWaktuKeMenit, apakahSesiBentrok } from './sesiHelpers.js';

export type Hari = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface NilaiSesi {
  matkulId: string;
  hari: Hari;
  jamMulai: string;
  jamSelesai: string;
  ruang: string;
  tipe: 'teori' | 'praktikum';
}

/** Lama satu SKS tatap muka (menit) bila pengaturan belum diubah */
export const MENIT_PER_SKS_BAWAAN = 50;

const dua = (n: number) => String(n).padStart(2, '0');

/** Menggeser jam "HH:mm" sebanyak `menit`, dibatasi dalam satu hari (00:00–23:59). */
export function geserJam(jam: string, menit: number): string {
  const total = Math.min(23 * 60 + 59, Math.max(0, parseWaktuKeMenit(jam) + menit));
  return `${dua(Math.floor(total / 60))}:${dua(total % 60)}`;
}

export function selisihMenit(mulai: string, selesai: string): number {
  return parseWaktuKeMenit(selesai) - parseWaktuKeMenit(mulai);
}

/** "50 menit", "1 jam 40 menit", "2 jam" */
export function formatDurasi(menit: number): string {
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  if (jam === 0) return `${sisa} menit`;
  return sisa === 0 ? `${jam} jam` : `${jam} jam ${sisa} menit`;
}

/** Versi ringkas untuk tombol: "50 m", "1 j 40 m" */
export function formatDurasiSingkat(menit: number): string {
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  if (jam === 0) return `${sisa} m`;
  return sisa === 0 ? `${jam} j` : `${jam} j ${sisa} m`;
}

/** Pesan error jam, atau undefined bila valid. */
export function errorJamSesi(nilai: Pick<NilaiSesi, 'jamMulai' | 'jamSelesai'>): string | undefined {
  if (!nilai.jamMulai || !nilai.jamSelesai) return 'Isi jam mulai dan selesai';
  if (selisihMenit(nilai.jamMulai, nilai.jamSelesai) <= 0) return 'Harus setelah jam mulai';
  return undefined;
}

/** Sesi lain di hari yang sama yang waktunya bertabrakan. */
export function cariSesiBentrok(
  nilai: NilaiSesi,
  semuaSesi: SesiKelas[],
  abaikanSesiId?: number | null
): SesiKelas[] {
  if (errorJamSesi(nilai)) return [];
  const calon: SesiKelas = {
    matkulId: Number(nilai.matkulId),
    hari: nilai.hari,
    jamMulai: nilai.jamMulai,
    jamSelesai: nilai.jamSelesai,
    tipe: nilai.tipe,
  };
  return semuaSesi.filter((s) => s.id !== abaikanSesiId && apakahSesiBentrok(calon, s));
}
