import { describe, expect, it, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../data/db.js';
import { normalisasiJadwal } from './skemaJadwal.js';
import { terapkanJadwal } from './terapkanJadwal.js';

const jadwal = () =>
  normalisasiJadwal(
    {
      mataKuliah: [
        {
          nama: 'Basis Data',
          kode: 'IF201',
          sks: 3,
          dosen: ['Dr. Ani', 'Ir. Budi, M.T.'],
          sesi: [
            { hari: 'Senin', jamMulai: '07:30', jamSelesai: '10:00', ruang: 'R.301', tipe: 'teori' },
            { hari: 'Rabu', jamMulai: '13:00', jamSelesai: '15:30', ruang: 'Lab 2', tipe: 'praktikum' },
            { hari: 'Jumat', jamMulai: '09:00', jamSelesai: '10:40', ruang: 'R.301', tipe: 'teori' },
          ],
        },
        { nama: 'Kalkulus', sks: 2, sesi: [{ hari: 'Selasa', jamMulai: '08:00', jamSelesai: '09:40', ruang: null, tipe: 'teori' }] },
      ],
    },
    { menitPerSks: 50 }
  );

describe('terapkanJadwal', () => {
  beforeEach(async () => {
    await db.mataKuliah.clear();
    await db.sesiKelas.clear();
  });

  it('membuat matkul dan sesi baru, dengan ruang bawaan dari ruang terbanyak', async () => {
    const ringkasan = await terapkanJadwal(jadwal(), 1);
    expect(ringkasan).toEqual({ matkulBaru: 2, matkulDiperbarui: 0, sesiBaru: 4, sesiDilewati: 0 });

    const bd = (await db.mataKuliah.toArray()).find((m) => m.nama === 'Basis Data')!;
    expect(bd).toMatchObject({ semesterId: 1, kode: 'IF201', sks: 3, dosen: 'Dr. Ani\nIr. Budi, M.T.', ruangDefault: 'R.301' });
    expect(await db.sesiKelas.where('matkulId').equals(bd.id!).count()).toBe(3);
  });

  it('aman diimpor ulang: matkul dipakai ulang dan sesi kembar dilewati', async () => {
    await terapkanJadwal(jadwal(), 1);
    const ulang = await terapkanJadwal(jadwal(), 1);
    expect(ulang).toEqual({ matkulBaru: 0, matkulDiperbarui: 0, sesiBaru: 0, sesiDilewati: 4 });
    expect(await db.mataKuliah.count()).toBe(2);
    expect(await db.sesiKelas.count()).toBe(4);
  });

  it('melengkapi kolom kosong matkul yang sudah ada tanpa menimpa data lama', async () => {
    const id = (await db.mataKuliah.add({ semesterId: 1, nama: 'basis data', kode: 'LAMA', warna: '#000' })) as number;
    const ringkasan = await terapkanJadwal(jadwal(), 1);
    expect(ringkasan.matkulBaru).toBe(1);
    expect(ringkasan.matkulDiperbarui).toBe(1);
    expect(await db.mataKuliah.get(id)).toMatchObject({ kode: 'LAMA', dosen: 'Dr. Ani\nIr. Budi, M.T.', ruangDefault: 'R.301', sks: 3 });
  });

  it('tidak mencampur matkul semester lain', async () => {
    await db.mataKuliah.add({ semesterId: 99, nama: 'Kalkulus', warna: '#000' });
    const ringkasan = await terapkanJadwal(jadwal(), 1);
    expect(ringkasan.matkulBaru).toBe(2);
  });
});
