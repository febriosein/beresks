export interface NilaiMatkul {
  nama: string;
  kode: string;
  sks: number;
  /** Satu kolom per dosen; minimal satu (boleh kosong) */
  dosen: string[];
  ruangDefault: string;
  catatan: string;
  warna: string;
}

export function nilaiMatkulBaru(warna: string): NilaiMatkul {
  return { nama: '', kode: '', sks: 3, dosen: [''], ruangDefault: '', catatan: '', warna };
}

export function inisialMatkul(nama: string): string {
  const bagian = nama.trim().split(/\s+/).filter(Boolean);
  if (bagian.length === 0) return 'MK';
  if (bagian.length === 1) return bagian[0].slice(0, 2).toUpperCase();
  return (bagian[0][0] + bagian[1][0]).toUpperCase();
}
