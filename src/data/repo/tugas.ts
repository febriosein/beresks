import { useLiveQuery } from 'dexie-react-hooks';
import { db, pastikanPenyimpananAman, pastikanDatabaseTerbuka, type Tugas, type StatusTugas } from '../db.js';
import { ambilIdMatkulSemester } from './semester.js';

export async function ambilSemuaTugas(matkulId?: number): Promise<Tugas[]> {
  await pastikanDatabaseTerbuka();
  if (matkulId !== undefined) {
    return db.tugas.where('matkulId').equals(matkulId).toArray();
  }
  return db.tugas.toArray();
}

export async function ambilTugasById(id: number): Promise<Tugas | undefined> {
  await pastikanDatabaseTerbuka();
  return db.tugas.get(id);
}

export async function tambahTugas(data: Omit<Tugas, 'id' | 'dibuatPada'>): Promise<number> {
  await pastikanDatabaseTerbuka();
  const tugasBaru: Tugas = {
    ...data,
    dibuatPada: Date.now(),
    selesaiPada: data.status === 'selesai' ? Date.now() : undefined,
  };
  const id = await db.tugas.add(tugasBaru);
  // Persist storage per spec F0/F4
  pastikanPenyimpananAman().catch(() => {});
  return id as number;
}

export async function ubahTugas(id: number, data: Partial<Tugas>): Promise<void> {
  const updateData: Partial<Tugas> = { ...data };
  if (data.status === 'selesai' && !data.selesaiPada) {
    updateData.selesaiPada = Date.now();
  } else if (data.status && data.status !== 'selesai') {
    updateData.selesaiPada = undefined;
  }
  await db.tugas.update(id, updateData);
}

export async function ubahStatusTugas(id: number, status: StatusTugas): Promise<void> {
  await db.tugas.update(id, {
    status,
    selesaiPada: status === 'selesai' ? Date.now() : undefined,
  });
}

export async function hapusTugas(id: number): Promise<void> {
  await db.tugas.delete(id);
}

/**
 * Mengembalikan tugas yang dihapus persis seperti semula (id, waktu dibuat, status, label),
 * dipakai untuk aksi "Urungkan" setelah menghapus.
 */
export async function pulihkanTugas(tugas: Tugas): Promise<void> {
  await pastikanDatabaseTerbuka();
  await db.tugas.put(tugas);
}

export function useDaftarTugas(matkulId?: number): Tugas[] | undefined {
  return useLiveQuery(() => {
    if (matkulId !== undefined) {
      return db.tugas.where('matkulId').equals(matkulId).toArray();
    }
    return db.tugas.toArray();
  }, [matkulId]);
}

export function useTugas(id?: number): Tugas | undefined {
  return useLiveQuery(() => {
    if (id === undefined) return undefined;
    return db.tugas.get(id);
  }, [id]);
}

/** Tugas milik mata kuliah di satu semester (bawaan: semester aktif). */
export function useTugasSemester(semesterId?: number): Tugas[] | undefined {
  return useLiveQuery(async () => {
    const ids = await ambilIdMatkulSemester(semesterId);
    return ids.length > 0 ? db.tugas.where('matkulId').anyOf(ids).toArray() : [];
  }, [semesterId]);
}

/** Tugas belum selesai di semester aktif, terlambat & tenggat terdekat lebih dulu. */
export function useTugasMendesak(limit = 5): Tugas[] | undefined {
  return useLiveQuery(async () => {
    const ids = await ambilIdMatkulSemester();
    const semua = ids.length > 0
      ? await db.tugas.where('matkulId').anyOf(ids).filter((t) => t.status !== 'selesai').toArray()
      : [];
    
    // Urutkan: terlambat duluan, lalu tenggat terdekat
    const diurutkan = semua.sort((a, b) => {
      if (a.tenggat === null && b.tenggat === null) return 0;
      if (a.tenggat === null) return 1;
      if (b.tenggat === null) return -1;
      return a.tenggat - b.tenggat;
    });

    return diurutkan.slice(0, limit);
  }, [limit]);
}
