import type { ReactNode } from 'react';
import { Button, Icon } from '../../ui/index.js';
import type { MataKuliah, SesiKelas, Tugas } from '../../data/db.js';
import { pisahDosen } from '../../lib/dosen.js';
import { formatTenggat, getNamaHari } from '../../lib/tanggal.js';
import { parseWaktuKeMenit } from './sesiHelpers.js';
import { formatDurasi, formatSisa } from './formSesiHelpers.js';

export type ModeFokus = 'berikutnya' | 'berlangsung' | 'baru_selesai';

interface KartuFokusKelasProps {
  mode: ModeFokus;
  sesi: SesiKelas;
  matkul: MataKuliah;
  sekarang: Date;
  /** Waktu mulai (ms) untuk mode "berikutnya" */
  mulaiMs?: number;
  /** Untuk mode "berikutnya": apakah kelasnya hari ini */
  hariSama?: boolean;
  /** Tugas aktif mata kuliah ini, terdekat dulu */
  tugasMatkul: Tugas[];
  /** Kelas berikutnya hari ini setelah kelas yang sedang berjalan */
  setelahIni?: { sesi: SesiKelas; matkul?: MataKuliah };
  onBuka: () => void;
  onCatatTugas: () => void;
}

/** Satu baris info berikon; teks panjang turun ke baris berikutnya. */
function Baris({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div className="typescale-body-medium" style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
      <Icon name={icon} size="18px" color="var(--md-sys-color-on-surface-variant)" style={{ flexShrink: 0, marginTop: '1px' }} />
      <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  );
}

/** Kartu kelas berikutnya, sedang berjalan, atau baru selesai, berwarna sesuai mata kuliah. */
export function KartuFokusKelas({
  mode,
  sesi,
  matkul,
  sekarang,
  mulaiMs,
  hariSama,
  tugasMatkul,
  setelahIni,
  onBuka,
  onCatatTugas,
}: KartuFokusKelasProps) {
  const menitSekarang = sekarang.getHours() * 60 + sekarang.getMinutes();
  const mulai = parseWaktuKeMenit(sesi.jamMulai);
  const selesai = parseWaktuKeMenit(sesi.jamSelesai);
  const durasi = Math.max(0, selesai - mulai);
  const praktikum = sesi.tipe === 'praktikum';
  const ruang = sesi.ruang || matkul.ruangDefault;
  const daftarDosen = pisahDosen(matkul.dosen);
  const aktif = mode === 'berlangsung';
  const progres = aktif ? Math.min(100, Math.max(0, ((menitSekarang - mulai) / Math.max(1, durasi)) * 100)) : 0;
  const tugasTerdekat = tugasMatkul[0];

  // Baris status paling atas, sekaligus hitung mundur
  let status: string;
  if (mode === 'berlangsung') {
    status = `Berlangsung · sisa ${formatSisa(selesai - menitSekarang)}`;
  } else if (mode === 'baru_selesai') {
    status = menitSekarang - selesai <= 0 ? 'Baru saja selesai' : `Selesai ${formatSisa(menitSekarang - selesai)} lalu`;
  } else {
    status = mulaiMs !== undefined ? `Mulai ${formatSisa((mulaiMs - sekarang.getTime()) / 60000)} lagi` : 'Kelas berikutnya';
  }

  return (
    <section
      aria-label={`${status}: ${matkul.nama}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        padding: '18px',
        borderRadius: 'var(--md-sys-shape-corner-extra-large, 28px)',
        // Latar mengikuti warna mata kuliah; sedikit lebih kuat saat kelas berjalan
        backgroundColor: `color-mix(in srgb, ${matkul.warna} ${aktif ? 16 : 10}%, var(--md-sys-color-surface-container-low))`,
        border: `1px solid color-mix(in srgb, ${matkul.warna} ${aktif ? 40 : 25}%, transparent)`,
        color: 'var(--md-sys-color-on-surface)',
      }}
    >
      {/* Status + hitung mundur, dan tipe sesi */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span
          className="typescale-label-large tabular"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: 'var(--md-sys-color-primary)', minWidth: 0 }}
        >
          {aktif && (
            <span
              aria-hidden="true"
              style={{ width: '8px', height: '8px', flexShrink: 0, borderRadius: '50%', backgroundColor: 'currentColor', animation: 'bs-skeleton-pulse 1.2s infinite' }}
            />
          )}
          {status}
        </span>
        <span
          className="typescale-label-small"
          style={{
            flexShrink: 0,
            padding: '2px 10px',
            borderRadius: '9999px',
            fontWeight: 700,
            backgroundColor: praktikum ? 'var(--md-sys-color-tertiary-container)' : 'var(--md-sys-color-surface)',
            color: praktikum ? 'var(--md-sys-color-on-tertiary-container)' : 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          {praktikum ? 'Praktikum' : 'Teori'}
        </span>
      </div>

      {/* Nama mata kuliah */}
      <div>
        <div className="typescale-title-large" style={{ fontWeight: 800, lineHeight: 1.25, overflowWrap: 'anywhere' }}>
          {matkul.nama}
        </div>
        <div className="typescale-body-small" style={{ marginTop: '2px', color: 'var(--md-sys-color-on-surface-variant)' }}>
          {[matkul.kode, matkul.sks ? `${matkul.sks} SKS` : null].filter(Boolean).join(' · ')}
        </div>
      </div>

      {/* Progres kelas berjalan */}
      {aktif && (
        <div>
          <div
            role="progressbar"
            aria-label="Progres kelas"
            aria-valuenow={Math.round(progres)}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{ height: '8px', borderRadius: '9999px', backgroundColor: 'color-mix(in srgb, var(--md-sys-color-on-surface) 10%, transparent)', overflow: 'hidden' }}
          >
            <div
              style={{ width: `${progres}%`, height: '100%', borderRadius: 'inherit', backgroundColor: 'var(--md-sys-color-primary)', transition: 'width 300ms ease' }}
            />
          </div>
          <div className="typescale-label-small tabular" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', color: 'var(--md-sys-color-on-surface-variant)' }}>
            <span>{sesi.jamMulai}</span>
            <span style={{ fontWeight: 700, color: 'var(--md-sys-color-primary)' }}>{Math.round(progres)}% berjalan</span>
            <span>{sesi.jamSelesai}</span>
          </div>
        </div>
      )}

      {/* Detail */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <Baris icon="schedule">
          <span className="tabular">
            {mode === 'berikutnya' && !hariSama ? `${getNamaHari(sesi.hari)}, ` : ''}
            {sesi.jamMulai}–{sesi.jamSelesai}
          </span>
          <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}> · {formatDurasi(durasi)}</span>
        </Baris>
        <Baris icon="meeting_room">
          {ruang || <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Ruang belum diisi</span>}
        </Baris>
        {daftarDosen.length > 0 && (
          <Baris icon="person">
            {daftarDosen.map((nama) => (
              <span key={nama} style={{ display: 'block' }}>
                {nama}
              </span>
            ))}
          </Baris>
        )}
        <Baris icon="assignment">
          {tugasTerdekat ? (
            <>
              {tugasMatkul.length} tugas aktif
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                {' · '}terdekat: {tugasTerdekat.judul}
                {tugasTerdekat.tenggat ? ` (${formatTenggat(tugasTerdekat.tenggat)})` : ''}
              </span>
            </>
          ) : (
            <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Tidak ada tugas aktif</span>
          )}
        </Baris>
        {setelahIni && (
          <Baris icon="event_upcoming">
            <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Setelah ini: </span>
            {setelahIni.matkul?.nama ?? 'Kelas lain'}
            <span className="tabular" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              {' · '}
              {setelahIni.sesi.jamMulai}
              {setelahIni.sesi.ruang || setelahIni.matkul?.ruangDefault
                ? ` · ${setelahIni.sesi.ruang || setelahIni.matkul?.ruangDefault}`
                : ''}
            </span>
          </Baris>
        )}
      </div>

      {/* Aksi */}
      <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '8px' }}>
        <Button variant="outlined" icon="menu_book" onClick={onBuka}>
          Detail
        </Button>
        <Button variant="filled" icon="add_task" onClick={onCatatTugas}>
          Catat tugas
        </Button>
      </div>
    </section>
  );
}
