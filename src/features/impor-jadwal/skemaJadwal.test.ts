import { describe, expect, it } from 'vitest';
import { normalisasiJadwal, parseHari, parseJam, jadwalKeJson } from './skemaJadwal.js';

describe('parseHari & parseJam', () => {
  it('mengenali nama hari Indonesia, Inggris, singkatan, dan angka', () => {
    expect(parseHari('Senin')).toBe(1);
    expect(parseHari("Jum'at")).toBe(5);
    expect(parseHari('SAB')).toBe(6);
    expect(parseHari('wednesday')).toBe(3);
    expect(parseHari(7)).toBe(7);
    expect(parseHari('8')).toBeNull();
    expect(parseHari('besok')).toBeNull();
  });

  it('merapikan berbagai format jam', () => {
    expect(parseJam('07.30')).toBe('07:30');
    expect(parseJam('7:30')).toBe('07:30');
    expect(parseJam('13:00:00')).toBe('13:00');
    expect(parseJam('1:00 PM')).toBe('13:00');
    expect(parseJam('12:15 am')).toBe('00:15');
    expect(parseJam('13.00 WIB')).toBe('13:00');
    expect(parseJam('25:00')).toBeNull();
    expect(parseJam(null)).toBeNull();
  });
});

describe('normalisasiJadwal', () => {
  it('menolak data yang bukan jadwal', () => {
    expect(() => normalisasiJadwal({ foo: 1 }, { menitPerSks: 50 })).toThrow();
    expect(() => normalisasiJadwal(null, { menitPerSks: 50 })).toThrow();
  });

  it('menggabungkan matkul ganda, membuang sesi rusak, dan memperkirakan jam selesai', () => {
    const hasil = normalisasiJadwal(
      {
        semester: 'Ganjil 2026/2027',
        mataKuliah: [
          { nama: 'Basis Data', kode: 'IF201', sks: 3, sesi: [{ hari: 'Senin', jamMulai: '07.30', jamSelesai: '10.00', ruang: 'R.301', tipe: 'Teori' }] },
          { nama: 'basis data', dosen: 'Dr. Ani; Ir. Budi, M.T.', sesi: [{ hari: 'Rabu', jamMulai: '13:00', jamSelesai: null, tipe: 'Praktikum Lab' }] },
          { nama: 'Kalkulus', sks: '2', sesi: [{ hari: 'Besok', jamMulai: '08:00' }, { hari: 'Selasa', jamMulai: 'pagi' }] },
          { nama: '', sesi: [] },
        ],
        catatan: 'Baris terakhir buram.',
      },
      { menitPerSks: 50 }
    );

    expect(hasil.semester).toBe('Ganjil 2026/2027');
    expect(hasil.mataKuliah).toHaveLength(2);

    const bd = hasil.mataKuliah[0];
    expect(bd).toMatchObject({ nama: 'Basis Data', kode: 'IF201', sks: 3, dosen: ['Dr. Ani', 'Ir. Budi, M.T.'] });
    expect(bd.sesi).toEqual([
      { hari: 1, jamMulai: '07:30', jamSelesai: '10:00', jamSelesaiPerkiraan: false, ruang: 'R.301', tipe: 'teori' },
      // 3 SKS × 50 menit = 2 jam 30 menit
      { hari: 3, jamMulai: '13:00', jamSelesai: '15:30', jamSelesaiPerkiraan: true, ruang: null, tipe: 'praktikum' },
    ]);

    expect(hasil.mataKuliah[1]).toMatchObject({ nama: 'Kalkulus', sks: 2, sesi: [] });
    expect(hasil.peringatan).toEqual([
      'Baris terakhir buram.',
      '2 sesi dilewati karena hari atau jamnya tidak terbaca.',
      'Jam selesai bertanda * tidak tertulis di foto, jadi diperkirakan dari SKS (1 SKS = 50 menit).',
    ]);
  });

  it('menerima dosen berupa array dan menggabungkan dosen dari baris matkul yang sama', () => {
    const hasil = normalisasiJadwal(
      {
        mataKuliah: [
          { nama: 'Sistem Digital', dosen: ['Ir. Arie Vatresia, S.T., M.T.I., Ph.D.'], sesi: [] },
          { nama: 'SISTEM DIGITAL', dosen: ['Ir. Novalio Daratha, S.T., M.Sc., Ph.D.', 'Ir. Arie Vatresia, S.T., M.T.I., Ph.D.'], sesi: [] },
          { nama: 'Kalkulus', dosen: [], sesi: [] },
        ],
      },
      { menitPerSks: 50 }
    );
    expect(hasil.mataKuliah[0].dosen).toEqual([
      'Ir. Arie Vatresia, S.T., M.T.I., Ph.D.',
      'Ir. Novalio Daratha, S.T., M.Sc., Ph.D.',
    ]);
    expect(hasil.mataKuliah[1].dosen).toEqual([]);
  });

  it('memakai durasi SKS dari pengaturan', () => {
    const hasil = normalisasiJadwal(
      { mataKuliah: [{ nama: 'Fisika', sks: 2, sesi: [{ hari: 'Kamis', jamMulai: '08:00' }] }] },
      { menitPerSks: 60 }
    );
    expect(hasil.mataKuliah[0].sesi[0].jamSelesai).toBe('10:00');
  });

  it('hasil ekspor JSON bisa dinormalisasi ulang tanpa berubah', () => {
    const awal = normalisasiJadwal(
      { mataKuliah: [{ nama: 'Fisika', sks: 2, sesi: [{ hari: 'Kamis', jamMulai: '08:00', jamSelesai: '09:40', ruang: 'Lab 1', tipe: 'praktikum' }] }] },
      { menitPerSks: 50 }
    );
    const ulang = normalisasiJadwal(JSON.parse(jadwalKeJson(awal)), { menitPerSks: 50 });
    expect(ulang.mataKuliah).toEqual(awal.mataKuliah);
  });
});
