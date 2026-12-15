import { describe, expect, it } from 'vitest';
import { pisahkanTautan } from './teksTautan.js';

describe('pisahkanTautan', () => {
  it('mengembalikan teks apa adanya bila tidak ada tautan', () => {
    expect(pisahkanTautan('Kerjakan bab 3')).toEqual([{ jenis: 'teks', isi: 'Kerjakan bab 3' }]);
  });

  it('memisahkan tautan https di tengah kalimat', () => {
    expect(pisahkanTautan('Kumpul di https://classroom.google.com/c/abc sebelum Jumat')).toEqual([
      { jenis: 'teks', isi: 'Kumpul di ' },
      {
        jenis: 'tautan',
        isi: 'https://classroom.google.com/c/abc',
        href: 'https://classroom.google.com/c/abc',
      },
      { jenis: 'teks', isi: ' sebelum Jumat' },
    ]);
  });

  it('tidak memasukkan tanda baca penutup ke dalam tautan', () => {
    expect(pisahkanTautan('Lihat http://contoh.id/tugas.')).toEqual([
      { jenis: 'teks', isi: 'Lihat ' },
      { jenis: 'tautan', isi: 'http://contoh.id/tugas', href: 'http://contoh.id/tugas' },
      { jenis: 'teks', isi: '.' },
    ]);
  });

  it('menambahkan https untuk tautan www', () => {
    expect(pisahkanTautan('www.kampus.ac.id')).toEqual([
      { jenis: 'tautan', isi: 'www.kampus.ac.id', href: 'https://www.kampus.ac.id' },
    ]);
  });

  it('menangani beberapa tautan dan baris baru', () => {
    const hasil = pisahkanTautan('a https://x.id\nb https://y.id');
    expect(hasil.filter((p) => p.jenis === 'tautan').map((p) => p.isi)).toEqual([
      'https://x.id',
      'https://y.id',
    ]);
    expect(hasil.map((p) => p.isi).join('')).toBe('a https://x.id\nb https://y.id');
  });

  it('mengabaikan skema selain http(s)', () => {
    expect(pisahkanTautan('javascript:alert(1)')).toEqual([
      { jenis: 'teks', isi: 'javascript:alert(1)' },
    ]);
  });
});
