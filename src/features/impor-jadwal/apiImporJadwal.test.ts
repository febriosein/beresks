import { describe, expect, it, vi } from 'vitest';
import { ambilJson, tanganiImporJadwal, kirimDenganCadangan, DEPLOY_URL, MODEL_AI } from '../../../api/impor-jadwal.js';

const GAMBAR = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD';

function permintaan(body: unknown, headers: Record<string, string> = {}, method = 'POST') {
  return new Request('http://localhost:5173/api/impor-jadwal', {
    method,
    headers: { 'Content-Type': 'application/json', host: 'localhost:5173', ...headers },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

function balasanAi(content: string, status = 200) {
  return vi.fn(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })
  ) as unknown as typeof fetch;
}

describe('ambilJson', () => {
  it('membaca JSON polos, berpagar markdown, atau berteks pembuka', () => {
    expect(ambilJson('{"a":1}')).toEqual({ a: 1 });
    expect(ambilJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(ambilJson('Berikut hasilnya: {"a":{"b":2}} semoga membantu')).toEqual({ a: { b: 2 } });
    expect(ambilJson('bukan json')).toBeNull();
    expect(ambilJson(undefined)).toBeNull();
  });
});

describe('tanganiImporJadwal', () => {
  it('menolak bila kunci API belum dikonfigurasi', async () => {
    const res = await tanganiImporJadwal(permintaan({ gambar: GAMBAR }), { apiKey: undefined });
    expect(res.status).toBe(503);
  });

  it('hanya menerima POST', async () => {
    const res = await tanganiImporJadwal(permintaan(null, {}, 'GET'), { apiKey: 'k' });
    expect(res.status).toBe(405);
  });

  it('menolak permintaan dari situs lain', async () => {
    const res = await tanganiImporJadwal(permintaan({ gambar: GAMBAR }, { origin: 'https://jahat.example' }), {
      apiKey: 'k',
      fetchFn: balasanAi('{}'),
    });
    expect(res.status).toBe(403);
  });

  it('menolak data yang bukan gambar', async () => {
    const res = await tanganiImporJadwal(permintaan({ gambar: 'data:text/plain;base64,aGFp' }), { apiKey: 'k' });
    expect(res.status).toBe(400);
  });

  it('mengirim gambar ke model yang benar dan mengembalikan jadwal', async () => {
    const fetchFn = balasanAi('```json\n{"semester":null,"mataKuliah":[{"nama":"Kalkulus","sesi":[]}],"catatan":null}\n```');
    const res = await tanganiImporJadwal(permintaan({ gambar: GAMBAR }, { origin: 'http://localhost:5173' }), {
      apiKey: 'rahasia',
      fetchFn,
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      jadwal: { semester: null, mataKuliah: [{ nama: 'Kalkulus', sesi: [] }], catatan: null },
    });

    const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(DEPLOY_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer rahasia');
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe(MODEL_AI);
    // Deploy membalas 500 untuk max_completion_tokens dan untuk reasoning 'none' dengan gambar
    expect(body.max_tokens).toBeGreaterThan(0);
    expect(body).not.toHaveProperty('max_completion_tokens');
    expect(body.reasoning_effort).toBe('low');
    expect(body.messages[1].content[1]).toEqual({ type: 'image_url', image_url: { url: GAMBAR } });
  });

  it('menerjemahkan error layanan AI menjadi pesan yang jelas', async () => {
    const res = await tanganiImporJadwal(permintaan({ gambar: GAMBAR }), {
      apiKey: 'k',
      fetchFn: balasanAi('', 429),
    });
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/sibuk/);
  });

  it('melapor bila AI tidak mengembalikan JSON', async () => {
    const res = await tanganiImporJadwal(permintaan({ gambar: GAMBAR }), {
      apiKey: 'k',
      fetchFn: balasanAi('Maaf, saya tidak bisa membaca gambar ini.'),
    });
    expect(res.status).toBe(502);
  });
});

describe('kirimDenganCadangan', () => {
  const sukses = () => new Response('{}', { status: 200 });
  /** Permintaan yang menggantung sampai dibatalkan */
  const menggantung = (signal: AbortSignal) =>
    new Promise<Response>((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('batal', 'AbortError'))));

  it('langsung mencoba lagi bila layanan membalas 500', async () => {
    const kirim = vi.fn().mockResolvedValueOnce(new Response('', { status: 500 })).mockResolvedValueOnce(sukses());
    const res = await kirimDenganCadangan(kirim, { batasMs: 2000, jedaMs: 1000, maks: 3 });
    expect(res.status).toBe(200);
    expect(kirim).toHaveBeenCalledTimes(2);
  });

  it('mengirim cadangan bila percobaan pertama lambat, lalu membatalkan yang lambat', async () => {
    const sinyal: AbortSignal[] = [];
    const kirim = vi.fn((signal: AbortSignal) => {
      sinyal.push(signal);
      return sinyal.length === 1 ? menggantung(signal) : Promise.resolve(sukses());
    });
    const res = await kirimDenganCadangan(kirim, { batasMs: 2000, jedaMs: 30, maks: 3 });
    expect(res.status).toBe(200);
    expect(kirim).toHaveBeenCalledTimes(2);
    expect(sinyal[0].aborted).toBe(true);
  });

  it('tidak mengulang error pasti seperti kunci ditolak', async () => {
    const kirim = vi.fn().mockResolvedValue(new Response('', { status: 401 }));
    const res = await kirimDenganCadangan(kirim, { batasMs: 2000, jedaMs: 1000, maks: 3 });
    expect(res.status).toBe(401);
    expect(kirim).toHaveBeenCalledTimes(1);
  });

  it('mengembalikan kegagalan terakhir setelah semua percobaan gagal', async () => {
    const kirim = vi.fn().mockResolvedValue(new Response('', { status: 500 }));
    const res = await kirimDenganCadangan(kirim, { batasMs: 2000, jedaMs: 1000, maks: 3 });
    expect(res.status).toBe(500);
    expect(kirim).toHaveBeenCalledTimes(3);
  });

  it('berhenti saat batas waktu total habis', async () => {
    const kirim = vi.fn(menggantung);
    await expect(kirimDenganCadangan(kirim, { batasMs: 80, jedaMs: 20, maks: 3 })).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(kirim).toHaveBeenCalledTimes(3);
  });
});

describe('tanganiImporJadwal dengan kegagalan acak', () => {
  it('tetap berhasil bila percobaan pertama dibalas 500', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response('Internal Server Error', { status: 500 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: '{"mataKuliah":[]}' } }] }), { status: 200 })
      ) as unknown as typeof fetch;
    const res = await tanganiImporJadwal(permintaan({ gambar: GAMBAR }), { apiKey: 'k', fetchFn, jedaCadanganMs: 1000 });
    expect(res.status).toBe(200);
  });
});

describe('tanganiImporJadwal membaca isi jawaban sampai habis', () => {
  it('tidak membatalkan permintaan pemenang sebelum isinya selesai dibaca', async () => {
    // Meniru fetch asli: isi jawaban ikut terputus bila sinyalnya dibatalkan
    const fetchFn = vi.fn(async (_url: string, init: RequestInit) => {
      const signal = init.signal!;
      const isi = JSON.stringify({ choices: [{ message: { content: '{"mataKuliah":[]}' } }] });
      const stream = new ReadableStream<Uint8Array>({
        start(ctrl) {
          signal.addEventListener('abort', () => ctrl.error(new DOMException('batal', 'AbortError')));
          setTimeout(() => {
            if (signal.aborted) return;
            ctrl.enqueue(new TextEncoder().encode(isi));
            ctrl.close();
          }, 10);
        },
      });
      return new Response(stream, { status: 200 });
    }) as unknown as typeof fetch;

    const res = await tanganiImporJadwal(permintaan({ gambar: GAMBAR }), { apiKey: 'k', fetchFn });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ jadwal: { mataKuliah: [] } });
  });
});
