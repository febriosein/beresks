import type { Tugas } from '../../data/db.js';

/** Tenggat terdekat dulu, tanpa tenggat paling akhir; bila sama, tugas penting didahulukan. */
export function urutkanTugasAktif(a: Tugas, b: Tugas): number {
  if (a.tenggat !== b.tenggat) {
    if (a.tenggat === null) return 1;
    if (b.tenggat === null) return -1;
    return a.tenggat - b.tenggat;
  }
  if (a.prioritas !== b.prioritas) return a.prioritas ? -1 : 1;
  return b.dibuatPada - a.dibuatPada;
}

/** Yang terakhir diselesaikan tampil paling atas. */
export function urutkanTugasSelesai(a: Tugas, b: Tugas): number {
  return (b.selesaiPada ?? b.dibuatPada) - (a.selesaiPada ?? a.dibuatPada);
}
