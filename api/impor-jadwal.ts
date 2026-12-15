/**
 * Fungsi Vercel: POST /api/impor-jadwal — baca foto jadwal kuliah dengan AI dan kembalikan JSON.
 *
 * File ini sengaja mandiri (tanpa import relatif) agar aman di-build oleh Vercel.
 * Handler yang sama dipakai proxy lokal di vite.config.ts saat `npm run dev`.
 * Kunci API Deploy hanya ada di server (DEPLOY_API_KEY) dan tidak pernah dikirim ke browser.
 * API Deploy tidak mengizinkan panggilan langsung dari browser (CORS), jadi perantara ini wajib.
 */

export const DEPLOY_URL = 'https://api.deploy.com/api/v1/chat/completions';
export const MODEL_AI = 'deepseek-ai/deepseek-v4.1-flash-1214';

/** Batas ukuran gambar (data URI) yang diterima; foto dikompres di browser jauh di bawah ini */
export const BATAS_UKURAN_GAMBAR = 4_000_000;

const POLA_GAMBAR = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const PROMPT_SISTEM = `Kamu membaca foto atau tangkapan layar jadwal kuliah mahasiswa Indonesia (KRS, kartu rencana studi, tabel jadwal kelas) lalu mengubahnya menjadi JSON.

Balas HANYA dengan satu objek JSON valid, tanpa teks lain dan tanpa markdown, dengan bentuk:
{
  "semester": string | null,
  "mataKuliah": [
    {
      "nama": string,
      "kode": string | null,
      "sks": number | null,
      "dosen": string | null,
      "sesi": [
        {
          "hari": "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu" | "Minggu",
          "jamMulai": "HH:mm",
          "jamSelesai": "HH:mm" | null,
          "ruang": string | null,
          "tipe": "teori" | "praktikum"
        }
      ]
    }
  ],
  "catatan": string | null
}

Aturan:
- Gabungkan baris dengan mata kuliah yang sama menjadi satu entri yang punya beberapa sesi.
- Jam memakai format 24 jam "HH:mm" (contoh: 07.30 menjadi "07:30", 1:00 PM menjadi "13:00").
- Jika jam selesai tidak tertulis, isi null. Jika hanya tertulis rentang seperti "07.30-09.10", pisahkan jadi jamMulai dan jamSelesai.
- tipe "praktikum" bila tertulis praktikum, praktek, lab, atau kode kelas praktikum; selain itu "teori".
- Jangan mengarang data yang tidak terlihat di foto; gunakan null.
- Tulis nama mata kuliah seperti di foto, tetapi rapikan kapitalisasinya bila seluruhnya huruf besar (contoh "BASIS DATA" menjadi "Basis Data"); singkatan tetap huruf besar.
- Jika foto bukan jadwal kuliah atau tidak terbaca, kembalikan "mataKuliah": [] dan jelaskan di "catatan".
- "catatan" berisi peringatan singkat dalam Bahasa Indonesia bila ada bagian yang meragukan atau tidak terbaca; selain itu null.`;

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

/** Mengambil objek JSON dari teks balasan model (tahan terhadap pagar ``` atau teks pembuka). */
export function ambilJson(teks: unknown): unknown | null {
  if (typeof teks !== 'string') return null;
  const tanpaPagar = teks.replace(/```(?:json)?/gi, '');
  const awal = tanpaPagar.indexOf('{');
  const akhir = tanpaPagar.lastIndexOf('}');
  if (awal < 0 || akhir <= awal) return null;
  try {
    return JSON.parse(tanpaPagar.slice(awal, akhir + 1));
  } catch {
    return null;
  }
}

/** Tolak permintaan dari situs lain (browser selalu mengirim Origin untuk POST lintas situs). */
function asalDiizinkan(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function pesanGagalHulu(status: number): { status: number; pesan: string } {
  if (status === 401 || status === 403) return { status: 502, pesan: 'Layanan AI menolak kunci API. Periksa DEPLOY_API_KEY di server.' };
  if (status === 405 || status === 402) return { status: 503, pesan: 'Saldo atau akun layanan AI sedang tidak aktif.' };
  if (status === 429) return { status: 429, pesan: 'Layanan AI sedang sibuk. Coba lagi beberapa detik lagi.' };
  if (status === 400) return { status: 422, pesan: 'Foto tidak bisa diproses oleh AI. Coba foto lain yang lebih jelas.' };
  return { status: 502, pesan: 'Layanan AI sedang bermasalah. Coba lagi nanti.' };
}

export interface OpsiHandler {
  apiKey: string | undefined;
  /** Untuk pengujian */
  fetchFn?: typeof fetch;
  batasWaktuMs?: number;
}

export async function tanganiImporJadwal(request: Request, opsi: OpsiHandler): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ error: 'Gunakan metode POST.' }, 405, { Allow: 'POST' });
  }
  if (!opsi.apiKey) {
    return json({ error: 'Fitur AI belum dikonfigurasi di server (DEPLOY_API_KEY kosong).' }, 503);
  }
  if (!asalDiizinkan(request)) {
    return json({ error: 'Asal permintaan tidak diizinkan.' }, 403);
  }
  const panjang = Number(request.headers.get('content-length') || 0);
  if (panjang > BATAS_UKURAN_GAMBAR + 10_000) {
    return json({ error: 'Foto terlalu besar.' }, 413);
  }

  let gambar: unknown;
  try {
    gambar = ((await request.json()) as { gambar?: unknown })?.gambar;
  } catch {
    return json({ error: 'Permintaan tidak valid.' }, 400);
  }
  if (typeof gambar !== 'string' || !POLA_GAMBAR.test(gambar)) {
    return json({ error: 'Kirim foto berformat JPEG, PNG, atau WebP.' }, 400);
  }
  if (gambar.length > BATAS_UKURAN_GAMBAR) {
    return json({ error: 'Foto terlalu besar.' }, 413);
  }

  const fetchFn = opsi.fetchFn ?? fetch;
  let respon: Response;
  try {
    respon = await fetchFn(DEPLOY_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${opsi.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL_AI,
        messages: [
          { role: 'system', content: PROMPT_SISTEM },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Ubah jadwal kuliah di foto ini menjadi JSON sesuai format.' },
              { type: 'image_url', image_url: { url: gambar } },
            ],
          },
        ],
        temperature: 0,
        reasoning_effort: 'low',
        max_completion_tokens: 6000,
      }),
      signal: AbortSignal.timeout(opsi.batasWaktuMs ?? 55_000),
    });
  } catch (err) {
    const habisWaktu = err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return json(
      { error: habisWaktu ? 'AI terlalu lama merespons. Coba lagi.' : 'Tidak bisa menghubungi layanan AI.' },
      habisWaktu ? 504 : 502
    );
  }

  if (!respon.ok) {
    const { status, pesan } = pesanGagalHulu(respon.status);
    console.error('[impor-jadwal] layanan AI gagal:', respon.status);
    return json({ error: pesan }, status);
  }

  let data: { choices?: { message?: { content?: unknown } }[] };
  try {
    data = await respon.json();
  } catch {
    return json({ error: 'Balasan layanan AI tidak bisa dibaca.' }, 502);
  }

  const jadwal = ambilJson(data?.choices?.[0]?.message?.content);
  if (!jadwal || typeof jadwal !== 'object') {
    return json({ error: 'AI tidak mengembalikan jadwal yang bisa dibaca. Coba foto yang lebih jelas.' }, 502);
  }

  return json({ jadwal });
}

/** Membaca variabel lingkungan tanpa bergantung pada tipe Node (file ini juga diperiksa dengan tsconfig aplikasi). */
function bacaEnv(nama: string): string | undefined {
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[nama];
}

export async function POST(request: Request): Promise<Response> {
  return tanganiImporJadwal(request, { apiKey: bacaEnv('DEPLOY_API_KEY') });
}
