/**
 * Memperkecil foto sebelum dikirim ke AI: lebih cepat, lebih hemat kuota,
 * dan tetap di bawah batas ukuran permintaan server (±4 MB).
 */
const SISI_MAKS = 2048;
const BATAS_PANJANG = 3_500_000;

async function muatGambar(file: File): Promise<{ sumber: CanvasImageSource; lebar: number; tinggi: number; tutup: () => void }> {
  if ('createImageBitmap' in window) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { sumber: bitmap, lebar: bitmap.width, tinggi: bitmap.height, tutup: () => bitmap.close() };
    } catch {
      // jatuh ke <img> (mis. format yang tidak didukung createImageBitmap)
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Foto tidak bisa dibuka. Coba format JPG atau PNG.');
  }
  return { sumber: img, lebar: img.naturalWidth, tinggi: img.naturalHeight, tutup: () => URL.revokeObjectURL(url) };
}

export async function kompresGambar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('File yang dipilih bukan gambar.');
  const gambar = await muatGambar(file);

  try {
    for (const [sisi, kualitas] of [[SISI_MAKS, 0.85], [1600, 0.75], [1280, 0.65]] as const) {
      const skala = Math.min(1, sisi / Math.max(gambar.lebar, gambar.tinggi));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(gambar.lebar * skala));
      canvas.height = Math.max(1, Math.round(gambar.tinggi * skala));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Browser tidak mendukung pengolahan gambar.');
      // Latar putih agar PNG transparan tetap terbaca
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(gambar.sumber, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', kualitas);
      if (dataUrl.length <= BATAS_PANJANG) return dataUrl;
    }
    throw new Error('Foto terlalu besar untuk diproses.');
  } finally {
    gambar.tutup();
  }
}

/** Mengirim foto ke server (/api/impor-jadwal) dan mengembalikan JSON jadwal mentah dari AI. */
export async function bacaJadwalDariFoto(gambar: string, signal?: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch('/api/impor-jadwal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gambar }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new Error('Tidak bisa terhubung. Periksa koneksi internetmu.');
  }

  let data: { jadwal?: unknown; error?: string } | null = null;
  try {
    data = await res.json();
  } catch {
    // bukan JSON (mis. halaman 404 dari hosting tanpa fungsi server)
  }
  if (!res.ok || !data) {
    if (!data && res.status === 404) throw new Error('Fitur AI belum tersedia di server ini.');
    throw new Error(data?.error || 'Gagal membaca jadwal. Coba lagi.');
  }
  return data.jadwal;
}
