import { useLiveQuery } from 'dexie-react-hooks';
import { db, pastikanDatabaseTerbuka, type Pengaturan } from '../db.js';

export const PENGATURAN_DEFAULT: Pengaturan = {
  id: 1,
  tema: 'sistem',
  waktuPengingatDefault: '08:00',
  hariAwalMinggu: 1,
  menitPerSks: 50,
};

/** Batas wajar durasi 1 SKS (menit) */
export const MENIT_PER_SKS_MIN = 30;
export const MENIT_PER_SKS_MAX = 120;

/** Lengkapi data lama yang belum punya field baru dengan nilai bawaan. */
function lengkapi(data: Partial<Pengaturan> | undefined): Pengaturan {
  return { ...PENGATURAN_DEFAULT, ...data, id: 1 };
}

export async function ambilPengaturan(): Promise<Pengaturan> {
  await pastikanDatabaseTerbuka();
  const ada = await db.pengaturan.get(1);
  if (!ada) {
    try {
      await db.pengaturan.put(PENGATURAN_DEFAULT);
    } catch {
      // safe fallback if in a read-only transaction
    }
    return PENGATURAN_DEFAULT;
  }
  return lengkapi(ada);
}

export async function simpanPengaturan(data: Partial<Omit<Pengaturan, 'id'>>): Promise<void> {
  await pastikanDatabaseTerbuka();
  const current = lengkapi(await db.pengaturan.get(1));
  await db.pengaturan.put({
    ...current,
    ...data,
    id: 1,
  });
}

export function usePengaturan(): Pengaturan {
  const data = useLiveQuery(async () => {
    await pastikanDatabaseTerbuka();
    return lengkapi(await db.pengaturan.get(1));
  }, []);

  return data ?? PENGATURAN_DEFAULT;
}
