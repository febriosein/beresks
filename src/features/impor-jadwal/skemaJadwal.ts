import { geserJam, selisihMenit, type Hari } from '../jadwal/formSesiHelpers.js';
import { pisahDosen } from '../../lib/dosen.js';

export interface SesiImpor {
  hari: Hari;
  jamMulai: string;
  jamSelesai: string;
  /** true bila jam selesai tidak ada di foto dan diperkirakan dari SKS */
  jamSelesaiPerkiraan: boolean;
  ruang: string | null;
  tipe: 'teori' | 'praktikum';
}

export interface MatkulImpor {
  nama: string;
  kode: string | null;
  sks: number | null;
  /** Satu nama per elemen (mata kuliah bisa diampu beberapa dosen) */
  dosen: string[];
  sesi: SesiImpor[];
}

export interface JadwalImpor {
  semester: string | null;
  mataKuliah: MatkulImpor[];
  /** Catatan dari AI + peringatan dari validasi */
  peringatan: string[];
}

const NAMA_HARI: Record<string, Hari> = {
  senin: 1, sen: 1, monday: 1, mon: 1,
  selasa: 2, sel: 2, tuesday: 2, tue: 2,
  rabu: 3, rab: 3, wednesday: 3, wed: 3,
  kamis: 4, kam: 4, thursday: 4, thu: 4,
  jumat: 5, jum: 5, friday: 5, fri: 5,
  sabtu: 6, sab: 6, saturday: 6, sat: 6,
  minggu: 7, min: 7, ahad: 7, sunday: 7, sun: 7,
};

export function parseHari(nilai: unknown): Hari | null {
  if (typeof nilai === 'number' && Number.isInteger(nilai) && nilai >= 1 && nilai <= 7) return nilai as Hari;
  if (typeof nilai !== 'string') return null;
  const kunci = nilai.trim().toLowerCase().replace(/['’`]/g, '');
  if (/^[1-7]$/.test(kunci)) return Number(kunci) as Hari;
  return NAMA_HARI[kunci] ?? null;
}

/** "07.30", "7:30", "07:30:00", "1:00 PM", "13.00 WIB" → "HH:mm" */
export function parseJam(nilai: unknown): string | null {
  if (typeof nilai !== 'string') return null;
  const cocok = nilai.trim().toLowerCase().match(/^(\d{1,2})[.:](\d{2})(?:[.:]\d{2})?\s*(am|pm)?/);
  if (!cocok) return null;
  let jam = Number(cocok[1]);
  const menit = Number(cocok[2]);
  const ampm = cocok[3];
  if (ampm === 'pm' && jam < 12) jam += 12;
  if (ampm === 'am' && jam === 12) jam = 0;
  if (jam > 23 || menit > 59) return null;
  return `${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}`;
}

function teks(nilai: unknown): string | null {
  if (typeof nilai !== 'string' && typeof nilai !== 'number') return null;
  const hasil = String(nilai).trim().replace(/\s+/g, ' ');
  return hasil && hasil.toLowerCase() !== 'null' && hasil !== '-' ? hasil : null;
}

/** Terima array nama atau teks berpemisah (;, baris baru, &, /) */
function parseDosen(nilai: unknown): string[] {
  const daftar = Array.isArray(nilai) ? nilai : [nilai];
  return pisahDosen(daftar.map((d) => teks(d)).filter(Boolean).join('\n'));
}

function parseSks(nilai: unknown): number | null {
  const angka = typeof nilai === 'number' ? nilai : typeof nilai === 'string' ? parseInt(nilai, 10) : NaN;
  return Number.isInteger(angka) && angka >= 1 && angka <= 8 ? angka : null;
}

function parseTipe(nilai: unknown): 'teori' | 'praktikum' {
  return typeof nilai === 'string' && /prak|lab|praktek/i.test(nilai) ? 'praktikum' : 'teori';
}

/**
 * Memeriksa dan merapikan JSON jadwal dari AI (atau dari file JSON).
 * Data yang tidak valid dibuang dan dicatat sebagai peringatan; tidak pernah melempar untuk detail kecil.
 * Melempar Error hanya bila bentuk dasarnya bukan jadwal.
 */
export function normalisasiJadwal(raw: unknown, opsi: { menitPerSks: number }): JadwalImpor {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { mataKuliah?: unknown }).mataKuliah)) {
    throw new Error('Format jadwal tidak dikenali.');
  }
  const sumber = raw as { semester?: unknown; mataKuliah: unknown[]; catatan?: unknown };
  const peringatan: string[] = [];
  const catatanAi = teks(sumber.catatan);
  if (catatanAi) peringatan.push(catatanAi);

  const perNama = new Map<string, MatkulImpor>();
  let sesiDibuang = 0;

  for (const item of sumber.mataKuliah) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const nama = teks(m.nama);
    if (!nama) continue;

    const kunci = nama.toLowerCase();
    const matkul =
      perNama.get(kunci) ??
      { nama, kode: teks(m.kode), sks: parseSks(m.sks), dosen: [], sesi: [] };
    matkul.kode ??= teks(m.kode);
    matkul.sks ??= parseSks(m.sks);
    // Gabungkan dosen dari baris lain matkul yang sama (mis. baris teori & praktikum)
    matkul.dosen = pisahDosen([...matkul.dosen, ...parseDosen(m.dosen)].join('\n'));
    perNama.set(kunci, matkul);

    const daftarSesi = Array.isArray(m.sesi) ? m.sesi : [];
    for (const s of daftarSesi) {
      if (!s || typeof s !== 'object') continue;
      const sesi = s as Record<string, unknown>;
      const hari = parseHari(sesi.hari);
      const jamMulai = parseJam(sesi.jamMulai);
      if (!hari || !jamMulai) {
        sesiDibuang++;
        continue;
      }
      let jamSelesai = parseJam(sesi.jamSelesai);
      let perkiraan = false;
      if (!jamSelesai || selisihMenit(jamMulai, jamSelesai) <= 0) {
        jamSelesai = geserJam(jamMulai, (matkul.sks ?? 2) * opsi.menitPerSks);
        perkiraan = true;
      }
      const duplikat = matkul.sesi.some(
        (x) => x.hari === hari && x.jamMulai === jamMulai && x.jamSelesai === jamSelesai
      );
      if (!duplikat) {
        matkul.sesi.push({ hari, jamMulai, jamSelesai, jamSelesaiPerkiraan: perkiraan, ruang: teks(sesi.ruang), tipe: parseTipe(sesi.tipe) });
      }
    }
  }

  const mataKuliah = [...perNama.values()];
  for (const m of mataKuliah) m.sesi.sort((a, b) => a.hari - b.hari || a.jamMulai.localeCompare(b.jamMulai));

  if (sesiDibuang > 0) {
    peringatan.push(`${sesiDibuang} sesi dilewati karena hari atau jamnya tidak terbaca.`);
  }
  if (mataKuliah.some((m) => m.sesi.some((s) => s.jamSelesaiPerkiraan))) {
    peringatan.push(`Jam selesai bertanda * tidak tertulis di foto, jadi diperkirakan dari SKS (1 SKS = ${opsi.menitPerSks} menit).`);
  }

  return { semester: teks(sumber.semester), mataKuliah, peringatan };
}

/** Bentuk JSON yang rapi untuk diunduh / diimpor ulang. */
export function jadwalKeJson(jadwal: JadwalImpor): string {
  const NAMA = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  return JSON.stringify(
    {
      semester: jadwal.semester,
      mataKuliah: jadwal.mataKuliah.map((m) => ({
        nama: m.nama,
        kode: m.kode,
        sks: m.sks,
        dosen: m.dosen,
        sesi: m.sesi.map((s) => ({
          hari: NAMA[s.hari],
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          ruang: s.ruang,
          tipe: s.tipe,
        })),
      })),
      catatan: null,
    },
    null,
    2
  );
}
