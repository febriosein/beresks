import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../db.js';
import { ambilPengaturan, simpanPengaturan } from './pengaturan.js';

describe('pengaturanRepo theme support', () => {
  beforeEach(async () => {
    await db.pengaturan.clear();
  });

  it('returns default pengaturan with sistem tema', async () => {
    const config = await ambilPengaturan();
    expect(config.tema).toBe('sistem');
  });

  it('updates and persists theme setting to gelap or terang', async () => {
    await simpanPengaturan({ tema: 'gelap' });
    let config = await ambilPengaturan();
    expect(config.tema).toBe('gelap');

    await simpanPengaturan({ tema: 'terang' });
    config = await ambilPengaturan();
    expect(config.tema).toBe('terang');
  });

  it('memberi durasi 1 SKS bawaan 50 menit, juga untuk data lama tanpa field ini', async () => {
    expect((await ambilPengaturan()).menitPerSks).toBe(50);

    // Data dari versi lama (sebelum ada menitPerSks)
    await db.pengaturan.put({ id: 1, tema: 'gelap', waktuPengingatDefault: '08:00', hariAwalMinggu: 1 } as never);
    const lama = await ambilPengaturan();
    expect(lama.menitPerSks).toBe(50);
    expect(lama.tema).toBe('gelap');

    await simpanPengaturan({ menitPerSks: 45 });
    expect((await ambilPengaturan()).menitPerSks).toBe(45);
  });
});
