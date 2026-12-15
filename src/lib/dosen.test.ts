import { describe, expect, it } from 'vitest';
import { pisahDosen, gabungDosen, ringkasDosen } from './dosen.js';

describe('dosen', () => {
  it('memisah nama di titik koma dan baris baru, tetapi tidak di koma gelar', () => {
    expect(
      pisahDosen('Ir. Arie Vatresia, S.T., M.T.I., Ph.D.; Ir. Novalio Daratha, S.T., M.Sc., Ph.D.')
    ).toEqual(['Ir. Arie Vatresia, S.T., M.T.I., Ph.D.', 'Ir. Novalio Daratha, S.T., M.Sc., Ph.D.']);
    expect(pisahDosen('Dr. Ani\nBudi, M.Kom.')).toEqual(['Dr. Ani', 'Budi, M.Kom.']);
    expect(pisahDosen('Dr. Ani & Dr. Budi / Citra')).toEqual(['Dr. Ani', 'Dr. Budi', 'Citra']);
  });

  it('membuang yang kosong dan nama kembar', () => {
    expect(pisahDosen(' ;Dr. Ani;; dr. ani ;\n')).toEqual(['Dr. Ani']);
    expect(pisahDosen(undefined)).toEqual([]);
    expect(pisahDosen('')).toEqual([]);
  });

  it('menggabungkan untuk disimpan, satu nama per baris', () => {
    expect(gabungDosen(['Dr. Ani', '  ', 'Budi, M.Kom.'])).toBe('Dr. Ani\nBudi, M.Kom.');
    expect(gabungDosen(['', null, undefined])).toBeUndefined();
  });

  it('meringkas untuk tempat sempit', () => {
    expect(ringkasDosen('Dr. Ani\nBudi\nCitra')).toBe('Dr. Ani +2');
    expect(ringkasDosen('Dr. Ani')).toBe('Dr. Ani');
    expect(ringkasDosen('')).toBeUndefined();
  });
});
