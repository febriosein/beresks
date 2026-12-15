/**
 * Satu mata kuliah bisa diampu beberapa dosen. Di database tetap satu string
 * (kompatibel dengan cadangan lama), dengan satu nama per baris.
 *
 * Pemisah yang dikenali: baris baru, titik koma, " & ", dan " / ".
 * Koma TIDAK dipakai sebagai pemisah karena gelar memakai koma ("S.T., M.T.I., Ph.D.").
 */
const POLA_PEMISAH = /\r?\n|;|\s&\s|\s\/\s/;

export function pisahDosen(dosen: string | null | undefined): string[] {
  if (!dosen) return [];
  const hasil: string[] = [];
  for (const bagian of dosen.split(POLA_PEMISAH)) {
    const nama = bagian.trim().replace(/\s+/g, ' ');
    if (nama && !hasil.some((h) => h.toLowerCase() === nama.toLowerCase())) hasil.push(nama);
  }
  return hasil;
}

/** Gabungkan daftar nama menjadi format simpan (satu per baris); undefined bila kosong. */
export function gabungDosen(daftar: readonly (string | null | undefined)[]): string | undefined {
  const bersih = pisahDosen(daftar.filter(Boolean).join('\n'));
  return bersih.length > 0 ? bersih.join('\n') : undefined;
}

/** Versi satu baris untuk tempat sempit: "Nama Pertama +1". */
export function ringkasDosen(dosen: string | null | undefined): string | undefined {
  const daftar = pisahDosen(dosen);
  if (daftar.length === 0) return undefined;
  return daftar.length === 1 ? daftar[0] : `${daftar[0]} +${daftar.length - 1}`;
}
