import { describe, expect, it } from 'vitest';
import { escapeIcs, hasilkanIcs } from './exportIcs.js';

describe('escapeIcs', () => {
  it('meng-escape garis miring terbalik, titik koma, koma, dan baris baru', () => {
    expect(escapeIcs('a\\b; c, d\ne\r\nf')).toBe('a\\\\b\\; c\\, d\\ne\\nf');
  });
});

describe('hasilkanIcs', () => {
  it('menulis banyak dosen dalam satu baris DESCRIPTION yang valid', () => {
    const ics = hasilkanIcs({
      semester: { id: 1, nama: 'S1', tanggalMulai: Date.UTC(2026, 8, 7), tanggalSelesai: Date.UTC(2027, 0, 31), aktif: true },
      daftarMatkul: [
        { id: 1, semesterId: 1, nama: 'Sistem Digital', sks: 3, warna: '#000', dosen: 'Ir. Arie, S.T., Ph.D.\nIr. Novalio, M.Sc.' },
      ],
      daftarSesi: [{ id: 1, matkulId: 1, hari: 1, jamMulai: '08:00', jamSelesai: '10:30', tipe: 'teori' }],
      daftarTugas: [],
    });
    const deskripsi = ics.split('\r\n').find((b) => b.startsWith('DESCRIPTION:'));
    expect(deskripsi).toBe('DESCRIPTION:Dosen: Ir. Arie\\, S.T.\\, Ph.D.\\, Ir. Novalio\\, M.Sc.\\nSKS: 3');
  });
});
