export type PotonganTeks =
  | { jenis: 'teks'; isi: string }
  | { jenis: 'tautan'; isi: string; href: string };

const POLA_TAUTAN = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
const TANDA_BACA_PENUTUP = /[.,;:!?)\]}]+$/;

/**
 * Memecah teks catatan menjadi potongan teks biasa dan tautan (http/https/www),
 * agar tautan di catatan tugas bisa diklik. Hanya skema http(s) yang dihasilkan.
 */
export function pisahkanTautan(teks: string): PotonganTeks[] {
  const hasil: PotonganTeks[] = [];
  let posisi = 0;

  for (const cocok of teks.matchAll(POLA_TAUTAN)) {
    const mulai = cocok.index ?? 0;
    // Tanda baca di ujung kalimat biasanya bukan bagian dari tautan
    const url = cocok[0].replace(TANDA_BACA_PENUTUP, '');

    if (mulai > posisi) {
      hasil.push({ jenis: 'teks', isi: teks.slice(posisi, mulai) });
    }
    hasil.push({
      jenis: 'tautan',
      isi: url,
      href: /^www\./i.test(url) ? `https://${url}` : url,
    });
    posisi = mulai + url.length;
  }

  if (posisi < teks.length) {
    hasil.push({ jenis: 'teks', isi: teks.slice(posisi) });
  }

  return hasil;
}
