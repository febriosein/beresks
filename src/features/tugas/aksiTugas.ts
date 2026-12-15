import { showSnackbar } from '../../ui/index.js';
import { ubahStatusTugas, hapusTugas, pulihkanTugas } from '../../data/repo/index.js';
import type { Tugas } from '../../data/db.js';

/** Menandai tugas selesai / membukanya lagi, dengan opsi urungkan. */
export async function toggleSelesaiTugas(tugas: Tugas): Promise<void> {
  const statusBaru = tugas.status === 'selesai' ? 'belum' : 'selesai';
  await ubahStatusTugas(tugas.id!, statusBaru);

  showSnackbar({
    message: statusBaru === 'selesai' ? 'Tugas diselesaikan 🎉' : 'Tugas dikembalikan ke aktif',
    actionLabel: 'Urungkan',
    duration: 5000,
    onAction: async () => {
      await ubahStatusTugas(tugas.id!, tugas.status);
    },
  });
}

/** Menghapus tugas; "Urungkan" mengembalikannya persis seperti semula. */
export async function hapusTugasDenganUrungkan(tugas: Tugas): Promise<void> {
  const salinan = { ...tugas };
  await hapusTugas(tugas.id!);

  showSnackbar({
    message: 'Tugas dihapus',
    actionLabel: 'Urungkan',
    duration: 6000,
    onAction: async () => {
      await pulihkanTugas(salinan);
    },
  });
}
