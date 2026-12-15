import { db, pastikanDatabaseTerbuka } from '../../data/db.js';
import { dapatkanWarnaMatkulDefault } from '../../lib/warna.js';
import { gabungDosen } from '../../lib/dosen.js';
import type { JadwalImpor } from './skemaJadwal.js';

export interface RingkasanImpor {
  matkulBaru: number;
  matkulDiperbarui: number;
  sesiBaru: number;
  sesiDilewati: number;
}

/** Ruang yang paling sering muncul di sesi matkul (jadi ruang bawaan). */
function ruangTerbanyak(daftar: (string | null)[]): string | undefined {
  const hitung = new Map<string, number>();
  for (const r of daftar) if (r) hitung.set(r, (hitung.get(r) ?? 0) + 1);
  let terbaik: string | undefined;
  let jumlah = 0;
  for (const [r, n] of hitung) if (n > jumlah) [terbaik, jumlah] = [r, n];
  return terbaik;
}

/**
 * Menerapkan jadwal hasil impor ke semester tertentu dalam satu transaksi.
 * - Matkul dengan nama sama (tanpa beda huruf besar/kecil) dipakai ulang; kolom kosongnya dilengkapi.
 * - Sesi yang persis sama (hari & jam) tidak ditambahkan dua kali, jadi impor ulang aman.
 */
export async function terapkanJadwal(jadwal: JadwalImpor, semesterId: number): Promise<RingkasanImpor> {
  await pastikanDatabaseTerbuka();
  const ringkasan: RingkasanImpor = { matkulBaru: 0, matkulDiperbarui: 0, sesiBaru: 0, sesiDilewati: 0 };

  await db.transaction('rw', [db.mataKuliah, db.sesiKelas], async () => {
    const matkulAda = await db.mataKuliah.where('semesterId').equals(semesterId).toArray();
    let urutanWarna = matkulAda.length;

    for (const m of jadwal.mataKuliah) {
      const ruangBawaan = ruangTerbanyak(m.sesi.map((s) => s.ruang));
      const dosen = gabungDosen(m.dosen);
      const ada = matkulAda.find((x) => x.nama.trim().toLowerCase() === m.nama.trim().toLowerCase());
      let matkulId: number;

      if (ada) {
        matkulId = ada.id!;
        const lengkapi = {
          ...(!ada.kode && m.kode ? { kode: m.kode } : {}),
          ...(!ada.dosen && dosen ? { dosen } : {}),
          ...(!ada.ruangDefault && ruangBawaan ? { ruangDefault: ruangBawaan } : {}),
          ...(!ada.sks && m.sks ? { sks: m.sks } : {}),
        };
        if (Object.keys(lengkapi).length > 0) {
          await db.mataKuliah.update(matkulId, lengkapi);
          ringkasan.matkulDiperbarui++;
        }
      } else {
        matkulId = (await db.mataKuliah.add({
          semesterId,
          nama: m.nama,
          kode: m.kode ?? undefined,
          sks: m.sks ?? 3,
          dosen,
          ruangDefault: ruangBawaan,
          warna: dapatkanWarnaMatkulDefault(urutanWarna++),
        })) as number;
        matkulAda.push({ id: matkulId, semesterId, nama: m.nama, warna: '' });
        ringkasan.matkulBaru++;
      }

      const sesiAda = await db.sesiKelas.where('matkulId').equals(matkulId).toArray();
      for (const s of m.sesi) {
        const kembar = sesiAda.some(
          (x) => x.hari === s.hari && x.jamMulai === s.jamMulai && x.jamSelesai === s.jamSelesai
        );
        if (kembar) {
          ringkasan.sesiDilewati++;
          continue;
        }
        await db.sesiKelas.add({
          matkulId,
          hari: s.hari,
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          ruang: s.ruang ?? ruangBawaan,
          tipe: s.tipe,
        });
        ringkasan.sesiBaru++;
      }
    }
  });

  return ringkasan;
}
