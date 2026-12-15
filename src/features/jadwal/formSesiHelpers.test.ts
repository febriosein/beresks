import { describe, expect, it } from 'vitest';
import type { SesiKelas } from '../../data/db.js';
import {
  geserJam,
  selisihMenit,
  formatDurasi,
  formatDurasiSingkat,
  formatSisa,
  errorJamSesi,
  cariSesiBentrok,
  type NilaiSesi,
} from './formSesiHelpers.js';

describe('formSesiHelpers', () => {
  it('menggeser jam dan membatasinya dalam satu hari', () => {
    expect(geserJam('08:00', 100)).toBe('09:40');
    expect(geserJam('13:30', 150)).toBe('16:00');
    expect(geserJam('23:00', 120)).toBe('23:59');
    expect(geserJam('00:30', -60)).toBe('00:00');
  });

  it('menghitung dan memformat durasi', () => {
    expect(selisihMenit('08:00', '09:40')).toBe(100);
    expect(formatDurasi(50)).toBe('50 menit');
    expect(formatDurasi(100)).toBe('1 jam 40 menit');
    expect(formatDurasi(120)).toBe('2 jam');
    expect(formatDurasiSingkat(150)).toBe('2 j 30 m');
  });

  it('memformat sisa waktu hingga hitungan hari', () => {
    expect(formatSisa(0)).toBe('kurang dari 1 menit');
    expect(formatSisa(45)).toBe('45 menit');
    expect(formatSisa(552)).toBe('9 jam 12 menit');
    expect(formatSisa(60 * 24 + 180)).toBe('1 hari 3 jam');
    expect(formatSisa(60 * 48)).toBe('2 hari');
    expect(formatSisa(-5)).toBe('kurang dari 1 menit');
  });

  it('memvalidasi jam selesai harus setelah jam mulai', () => {
    expect(errorJamSesi({ jamMulai: '08:00', jamSelesai: '09:40' })).toBeUndefined();
    expect(errorJamSesi({ jamMulai: '10:00', jamSelesai: '09:00' })).toBe('Harus setelah jam mulai');
    expect(errorJamSesi({ jamMulai: '10:00', jamSelesai: '10:00' })).toBe('Harus setelah jam mulai');
    expect(errorJamSesi({ jamMulai: '', jamSelesai: '10:00' })).toBe('Isi jam mulai dan selesai');
  });

  it('menemukan sesi bentrok di hari yang sama, kecuali sesi yang sedang diubah', () => {
    const semua: SesiKelas[] = [
      { id: 1, matkulId: 1, hari: 2, jamMulai: '08:00', jamSelesai: '09:40', tipe: 'teori' },
      { id: 2, matkulId: 2, hari: 2, jamMulai: '10:00', jamSelesai: '11:40', tipe: 'teori' },
      { id: 3, matkulId: 3, hari: 3, jamMulai: '08:00', jamSelesai: '09:40', tipe: 'teori' },
    ];
    const nilai: NilaiSesi = {
      matkulId: '4',
      hari: 2,
      jamMulai: '09:00',
      jamSelesai: '10:30',
      ruang: '',
      tipe: 'teori',
    };
    expect(cariSesiBentrok(nilai, semua).map((s) => s.id)).toEqual([1, 2]);
    expect(cariSesiBentrok(nilai, semua, 1).map((s) => s.id)).toEqual([2]);
    expect(cariSesiBentrok({ ...nilai, jamMulai: '09:40', jamSelesai: '10:00' }, semua)).toEqual([]);
  });
});
