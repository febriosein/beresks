import { useEffect, useRef, useState } from 'react';
import { Button, Icon, StatusPill } from '../../ui/index.js';
import { usePengaturan } from '../../data/repo/index.js';
import { haptic } from '../../lib/haptic.js';
import { kompresGambar, bacaJadwalDariFoto } from './kompresGambar.js';
import { normalisasiJadwal, jadwalKeJson, type JadwalImpor } from './skemaJadwal.js';
import { terapkanJadwal, type RingkasanImpor } from './terapkanJadwal.js';

const HARI_SINGKAT = ['', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

type Tahap =
  | { jenis: 'pilih' }
  | { jenis: 'memproses'; foto: string }
  | { jenis: 'pratinjau'; jadwal: JadwalImpor; dipilih: Set<number> }
  | { jenis: 'gagal'; pesan: string; file?: File };

interface ImporJadwalAiProps {
  /** Mengembalikan id semester tujuan (membuatnya dulu bila perlu) */
  siapkanSemester: () => Promise<number>;
  onSelesai: (ringkasan: RingkasanImpor) => void;
  /** Bila diisi, tampilkan tombol Batal di tahap awal */
  onBatal?: () => void;
}

function hitungSesi(jadwal: JadwalImpor, dipilih: Set<number>) {
  return jadwal.mataKuliah.reduce((n, m, i) => n + (dipilih.has(i) ? m.sesi.length : 0), 0);
}

function unduhTeks(isi: string, namaFile: string) {
  const url = URL.createObjectURL(new Blob([isi], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  a.click();
  URL.revokeObjectURL(url);
}

/** Impor jadwal kuliah dari foto (dibaca AI) atau dari file JSON, dengan pratinjau sebelum diterapkan. */
export function ImporJadwalAi({ siapkanSemester, onSelesai, onBatal }: ImporJadwalAiProps) {
  const { menitPerSks } = usePengaturan();
  const [tahap, setTahap] = useState<Tahap>({ jenis: 'pilih' });
  const [menerapkan, setMenerapkan] = useState(false);
  const [detik, setDetik] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine);
  const abortRef = useRef<AbortController | null>(null);
  const inputGaleri = useRef<HTMLInputElement>(null);
  const inputKamera = useRef<HTMLInputElement>(null);
  const inputJson = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const perbarui = () => setOnline(navigator.onLine);
    window.addEventListener('online', perbarui);
    window.addEventListener('offline', perbarui);
    return () => {
      window.removeEventListener('online', perbarui);
      window.removeEventListener('offline', perbarui);
      abortRef.current?.abort();
    };
  }, []);

  // Penghitung detik selama AI bekerja
  useEffect(() => {
    if (tahap.jenis !== 'memproses') return;
    const t = window.setInterval(() => setDetik((d) => d + 1), 1000);
    return () => window.clearInterval(t);
  }, [tahap.jenis]);

  const tampilkanPratinjau = (raw: unknown) => {
    const jadwal = normalisasiJadwal(raw, { menitPerSks });
    if (jadwal.mataKuliah.length === 0) {
      throw new Error(jadwal.peringatan[0] ?? 'Tidak ada mata kuliah yang terbaca di foto ini.');
    }
    haptic('success');
    setTahap({ jenis: 'pratinjau', jadwal, dipilih: new Set(jadwal.mataKuliah.map((_, i) => i)) });
  };

  const prosesFoto = async (file: File) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const foto = await kompresGambar(file);
      setDetik(0);
      setTahap({ jenis: 'memproses', foto });
      const raw = await bacaJadwalDariFoto(foto, ctrl.signal);
      tampilkanPratinjau(raw);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      haptic('error');
      setTahap({ jenis: 'gagal', pesan: err instanceof Error ? err.message : 'Gagal membaca jadwal.', file });
    }
  };

  const prosesJson = async (file: File) => {
    try {
      tampilkanPratinjau(JSON.parse(await file.text()));
    } catch (err) {
      haptic('error');
      setTahap({
        jenis: 'gagal',
        pesan: err instanceof SyntaxError ? 'File bukan JSON yang valid.' : err instanceof Error ? err.message : 'File tidak bisa dibaca.',
      });
    }
  };

  const terapkan = async () => {
    if (tahap.jenis !== 'pratinjau') return;
    setMenerapkan(true);
    try {
      const semesterId = await siapkanSemester();
      const pilihan = { ...tahap.jadwal, mataKuliah: tahap.jadwal.mataKuliah.filter((_, i) => tahap.dipilih.has(i)) };
      const ringkasan = await terapkanJadwal(pilihan, semesterId);
      haptic('success');
      onSelesai(ringkasan);
    } catch (err) {
      haptic('error');
      setTahap({ jenis: 'gagal', pesan: err instanceof Error ? err.message : 'Gagal menyimpan jadwal.' });
    } finally {
      setMenerapkan(false);
    }
  };

  const inputFile = (
    <>
      <input
        ref={inputGaleri}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) prosesFoto(f);
        }}
      />
      <input
        ref={inputKamera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) prosesFoto(f);
        }}
      />
      <input
        ref={inputJson}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) prosesJson(f);
        }}
      />
    </>
  );

  /* ------------------------------ Tahap: pilih ----------------------------- */
  if (tahap.jenis === 'pilih') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {inputFile}
        <button
          type="button"
          onClick={() => {
            haptic('light');
            inputGaleri.current?.click();
          }}
          disabled={!online}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
            padding: '28px 16px',
            border: '2px dashed var(--md-sys-color-outline-variant)',
            borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
            background: 'var(--md-sys-color-surface-container)',
            color: 'var(--md-sys-color-on-surface)',
            cursor: online ? 'pointer' : 'default',
            opacity: online ? 1 : 0.5,
            fontFamily: 'var(--md-ref-typeface-plain)',
          }}
        >
          <span
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'var(--md-sys-color-primary-container)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="add_photo_alternate" size="28px" color="var(--md-sys-color-on-primary-container)" />
          </span>
          <span className="typescale-title-medium" style={{ fontWeight: 700 }}>
            Pilih foto jadwal
          </span>
          <span className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', textAlign: 'center' }}>
            Foto KRS atau tabel jadwal yang lurus dan terbaca jelas
          </span>
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
          <Button variant="outlined" icon="photo_camera" disabled={!online} onClick={() => inputKamera.current?.click()}>
            Kamera
          </Button>
          <Button variant="outlined" icon="upload_file" onClick={() => inputJson.current?.click()}>
            File JSON
          </Button>
        </div>

        <p
          className="typescale-body-small"
          style={{ margin: 0, display: 'flex', gap: '8px', alignItems: 'flex-start', color: 'var(--md-sys-color-on-surface-variant)' }}
        >
          <Icon name={online ? 'info' : 'cloud_off'} size="16px" style={{ flexShrink: 0, marginTop: '1px' }} />
          {online
            ? 'Foto dikirim ke layanan AI hanya untuk dibaca, tidak disimpan. Kamu bisa memeriksa hasilnya dulu sebelum diterapkan.'
            : 'Membaca foto butuh koneksi internet. Impor dari file JSON tetap bisa dipakai.'}
        </p>

        {onBatal && (
          <Button variant="text" onClick={onBatal}>
            Isi manual saja
          </Button>
        )}
      </div>
    );
  }

  /* ---------------------------- Tahap: memproses --------------------------- */
  if (tahap.jenis === 'memproses') {
    return (
      <div role="status" aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div
          style={{
            position: 'relative',
            borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
            overflow: 'hidden',
            maxHeight: '220px',
            backgroundColor: 'var(--md-sys-color-surface-container)',
          }}
        >
          <img src={tahap.foto} alt="Foto jadwal yang sedang dibaca" style={{ width: '100%', display: 'block', objectFit: 'cover', opacity: 0.55 }} />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                backgroundColor: 'var(--md-sys-color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
              }}
            >
              <Icon name="wand_stars" size="28px" color="var(--md-sys-color-on-primary)" />
            </span>
          </div>
        </div>
        <div className="bs-progres" />
        <div>
          <div className="typescale-title-small" style={{ fontWeight: 700 }}>
            {detik < 8 ? 'AI sedang membaca jadwal…' : detik < 25 ? 'Menyusun mata kuliah dan sesi…' : 'Hampir selesai, foto ini cukup padat…'}
          </div>
          <div className="typescale-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            Biasanya 10–30 detik · {detik} dtk
          </div>
        </div>
        <Button
          variant="text"
          onClick={() => {
            abortRef.current?.abort();
            setTahap({ jenis: 'pilih' });
          }}
        >
          Batalkan
        </Button>
      </div>
    );
  }

  /* ------------------------------ Tahap: gagal ----------------------------- */
  if (tahap.jenis === 'gagal') {
    const file = tahap.file;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {inputFile}
        <div
          role="alert"
          style={{
            display: 'flex',
            gap: '10px',
            padding: '14px',
            borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
            backgroundColor: 'var(--md-sys-color-error-container)',
            color: 'var(--md-sys-color-on-error-container)',
          }}
        >
          <Icon name="error" size="22px" style={{ flexShrink: 0 }} />
          <span className="typescale-body-medium">{tahap.pesan}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: file ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: '8px' }}>
          <Button variant="outlined" icon="add_photo_alternate" onClick={() => setTahap({ jenis: 'pilih' })}>
            Foto lain
          </Button>
          {file && (
            <Button variant="filled" icon="refresh" onClick={() => prosesFoto(file)}>
              Coba lagi
            </Button>
          )}
        </div>
      </div>
    );
  }

  /* ---------------------------- Tahap: pratinjau --------------------------- */
  const { jadwal, dipilih } = tahap;
  const jumlahDipilih = dipilih.size;
  const jumlahSesi = hitungSesi(jadwal, dipilih);
  const alihkan = (i: number) => {
    haptic('selection');
    const baru = new Set(dipilih);
    if (baru.has(i)) baru.delete(i);
    else baru.add(i);
    setTahap({ jenis: 'pratinjau', jadwal, dipilih: baru });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Icon name="check_circle" size="24px" color="var(--kk-status-selesai)" />
        <div style={{ flex: 1 }}>
          <div className="typescale-title-small" style={{ fontWeight: 700 }}>
            {jadwal.mataKuliah.length} mata kuliah ditemukan
          </div>
          <div className="typescale-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            Periksa dulu, ketuk untuk memilih yang akan dimasukkan
          </div>
        </div>
      </div>

      {jadwal.peringatan.length > 0 && (
        <div
          style={{
            display: 'flex',
            gap: '10px',
            padding: '10px 12px',
            borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
            backgroundColor: 'var(--kk-status-mendesak-container)',
            color: 'var(--kk-status-on-mendesak-container)',
          }}
        >
          <Icon name="warning" size="20px" style={{ flexShrink: 0 }} />
          <ul className="typescale-body-small" style={{ margin: 0, paddingLeft: '16px' }}>
            {jadwal.peringatan.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div role="group" aria-label="Mata kuliah hasil impor" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {jadwal.mataKuliah.map((m, i) => {
          const aktif = dipilih.has(i);
          const info = [m.kode, m.sks ? `${m.sks} SKS` : null].filter(Boolean).join(' · ');
          return (
            <button
              key={m.nama}
              type="button"
              role="checkbox"
              aria-checked={aktif}
              onClick={() => alihkan(i)}
              style={{
                display: 'flex',
                gap: '12px',
                alignItems: 'flex-start',
                width: '100%',
                padding: '12px 14px',
                textAlign: 'left',
                borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
                border: `1px solid ${aktif ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-outline-variant)'}`,
                backgroundColor: aktif ? 'color-mix(in srgb, var(--md-sys-color-primary) 6%, transparent)' : 'transparent',
                color: 'var(--md-sys-color-on-surface)',
                opacity: aktif ? 1 : 0.6,
                cursor: 'pointer',
                fontFamily: 'var(--md-ref-typeface-plain)',
                transition: 'opacity 150ms ease, border-color 150ms ease',
              }}
            >
              <Icon
                name={aktif ? 'check_circle' : 'radio_button_unchecked'}
                size="22px"
                color={aktif ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-outline)'}
                style={{ flexShrink: 0, marginTop: '1px' }}
              />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="typescale-title-small" style={{ display: 'block', fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {m.nama}
                </span>
                {info && (
                  <span className="typescale-body-small" style={{ display: 'block', color: 'var(--md-sys-color-on-surface-variant)' }}>
                    {info}
                  </span>
                )}
                {m.dosen.map((d) => (
                  <span
                    key={d}
                    className="typescale-body-small"
                    style={{ display: 'flex', gap: '4px', alignItems: 'flex-start', color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    <Icon name="person" size="14px" style={{ flexShrink: 0, marginTop: '2px' }} />
                    {d}
                  </span>
                ))}
                <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                  {m.sesi.length === 0 ? (
                    <span className="typescale-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                      Jadwal tidak terbaca — bisa ditambah manual nanti
                    </span>
                  ) : (
                    m.sesi.map((s) => (
                      <span
                        key={`${s.hari}-${s.jamMulai}`}
                        className="typescale-body-small tabular"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}
                      >
                        <strong style={{ minWidth: '30px' }}>{HARI_SINGKAT[s.hari]}</strong>
                        <span>
                          {s.jamMulai}–{s.jamSelesai}
                          {s.jamSelesaiPerkiraan ? '*' : ''}
                        </span>
                        {s.ruang && <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>· {s.ruang}</span>}
                        {s.tipe === 'praktikum' && <StatusPill status="info" icon="" label="Praktikum" />}
                      </span>
                    ))
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <Button
        variant="text"
        icon="data_object"
        onClick={() => unduhTeks(jadwalKeJson(jadwal), 'jadwal-beresks.json')}
      >
        Unduh hasil sebagai JSON
      </Button>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
        <Button variant="outlined" onClick={() => setTahap({ jenis: 'pilih' })} disabled={menerapkan}>
          Ulangi
        </Button>
        <Button variant="filled" icon="check" onClick={terapkan} disabled={jumlahDipilih === 0 || menerapkan}>
          {menerapkan ? 'Menyimpan…' : `Terapkan (${jumlahSesi} sesi)`}
        </Button>
      </div>
    </div>
  );
}
