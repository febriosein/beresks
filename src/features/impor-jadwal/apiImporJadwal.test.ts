import { describe, expect, it, vi } from 'vitest';
import { ambilJson, tanganiImporJadwal, DEPLOY_URL, MODEL_AI } from '../../../api/impor-jadwal.js';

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
