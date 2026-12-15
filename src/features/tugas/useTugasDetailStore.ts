import { create } from 'zustand';

interface TugasDetailStore {
  /** Tugas yang sedang/terakhir dipratinjau; tetap disimpan saat lembar menutup agar animasi tutup mulus */
  tugasId: number | null;
  terbuka: boolean;
  bukaDetail: (tugasId: number) => void;
  tutupDetail: () => void;
}

/** Membuka pratinjau lengkap tugas dari layar mana pun. */
export const useTugasDetailStore = create<TugasDetailStore>((set) => ({
  tugasId: null,
  terbuka: false,
  bukaDetail: (tugasId) => set({ tugasId, terbuka: true }),
  tutupDetail: () => set({ terbuka: false }),
}));
