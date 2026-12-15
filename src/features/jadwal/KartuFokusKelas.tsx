import type { CSSProperties, ReactNode } from 'react';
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

function Baris({ icon, children, style }: { icon: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="typescale-body-medium" style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', ...style }}>
      <Icon name={icon} size="18px" style={{ flexShrink: 0, marginTop: '1px', opacity: 0.8 }} />
      <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  );
}

/** Kartu kelas yang sedang berjalan, baru selesai, atau berikutnya, dengan info lengkap. */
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
  const dosen = pisahDosen(matkul.dosen);
  const aktif = mode === 'berlangsung';
  const progres = aktif ? Math.min(100, Math.max(0, ((menitSekarang - mulai) / Math.max(1, durasi)) * 100)) : 0;
  const tugasTerdekat = tugasMatkul[0];

  // Teks status di kanan atas & kalimat waktu utama
  let label: string;
  let sorotan: string;
  if (mode === 'berlangsung') {
    label = 'Sedang berlangsung';
    sorotan = `Sisa ${formatSisa(selesai - menitSekarang)}`;
  } else if (mode === 'baru_selesai') {
    label = 'Baru selesai';
    sorotan = menitSekarang - selesai <= 0 ? 'Selesai baru saja' : `Selesai ${formatSisa(menitSekarang - selesai)} lalu`;
  } else {
    label = hariSama ? 'Berikutnya · hari ini' : `Berikutnya · ${getNamaHari(sesi.hari)}`;
    sorotan = mulaiMs !== undefined ? `Mulai dalam ${formatSisa((mulaiMs - sekarang.getTime()) / 60000)}` : '';
  }

  const latar = aktif
    ? 'var(--md-sys-color-primary-container)'
    : `color-mix(in srgb, ${matkul.warna} 10%, var(--md-sys-color-surface-container-low))`;
  const warnaTeks = aktif ? 'var(--md-sys-color-on-primary-container)' : 'var(--md-sys-color-on-surface)';

  return (
    <section
      aria-label={`${label}: ${matkul.nama}`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        padding: '18px',
        borderRadius: 'var(--md-sys-shape-corner-extra-large, 28px)',
        backgroundColor: latar,
        color: warnaTeks,
        border: aktif ? 'none' : `1px solid color-mix(in srgb, ${matkul.warna} 25%, transparent)`,
      }}
    >
      {/* Status & waktu */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span
          className="typescale-label-medium"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontWeight: 700,
            color: aktif ? 'inherit' : 'var(--md-sys-color-primary)',
          }}
        >
          {aktif && (
            <span
              aria-hidden="true"
              style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'currentColor', animation: 'bs-skeleton-pulse 1.2s infinite' }}
            />
          )}
          {label}
        </span>
        <span
          className="typescale-label-small"
          style={{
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
        <div className="typescale-body-small" style={{ marginTop: '2px', opacity: 0.8 }}>
          {[matkul.kode, matkul.sks ? `${matkul.sks} SKS` : null].filter(Boolean).join(' · ')}
        </div>
      </div>

      {/* Sorotan waktu: label pil kecil agar nama matkul tetap paling menonjol */}
      {sorotan && (
        <span
          className="typescale-label-large tabular"
          style={{
            alignSelf: 'flex-start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            marginTop: '-4px',
            padding: '5px 12px 5px 10px',
            borderRadius: '9999px',
            fontWeight: 700,
            backgroundColor: aktif
              ? 'color-mix(in srgb, currentColor 12%, transparent)'
              : 'color-mix(in srgb, var(--md-sys-color-primary) 12%, transparent)',
            color: aktif ? 'inherit' : 'var(--md-sys-color-primary)',
          }}
        >
          <Icon name={mode === 'baru_selesai' ? 'check_circle' : 'timer'} size="16px" />
          {sorotan}
        </span>
      )}

      {/* Progres kelas */}
      {aktif && (
        <div>
          <div
            role="progressbar"
            aria-label="Progres kelas"
            aria-valuenow={Math.round(progres)}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{
              height: '8px',
              borderRadius: '9999px',
              backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progres}%`,
                height: '100%',
                borderRadius: 'inherit',
                backgroundColor: 'var(--md-sys-color-primary)',
                transition: 'width 300ms ease',
              }}
            />
          </div>
          <div className="typescale-label-small tabular" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', opacity: 0.85 }}>
            <span>{sesi.jamMulai}</span>
            <span style={{ fontWeight: 700 }}>{Math.round(progres)}% berjalan</span>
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
          <span style={{ opacity: 0.75 }}> · {formatDurasi(durasi)}</span>
        </Baris>
        <Baris icon="meeting_room">{ruang || <span style={{ opacity: 0.7 }}>Ruang belum diisi</span>}</Baris>
        {dosen.length > 0 && (
          <Baris icon="person">
            {dosen.map((nama) => (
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
              <span style={{ opacity: 0.75 }}>
                {' · '}terdekat: {tugasTerdekat.judul}
                {tugasTerdekat.tenggat ? ` (${formatTenggat(tugasTerdekat.tenggat)})` : ''}
              </span>
            </>
          ) : (
            <span style={{ opacity: 0.75 }}>Tidak ada tugas aktif</span>
          )}
        </Baris>
        {setelahIni && (
          <Baris icon="event_upcoming">
            <span style={{ opacity: 0.75 }}>Setelah ini: </span>
            {setelahIni.matkul?.nama ?? 'Kelas lain'}
            <span className="tabular" style={{ opacity: 0.75 }}>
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
