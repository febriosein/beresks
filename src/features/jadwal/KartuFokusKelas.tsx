import type { ReactNode } from 'react';
import { Button, Icon } from '../../ui/index.js';
import type { MataKuliah, SesiKelas, Tugas } from '../../data/db.js';
import { pisahDosen } from '../../lib/dosen.js';
import { DosenSatuBaris } from '../matkul/DaftarDosen.js';
import { formatTenggat, getNamaHari } from '../../lib/tanggal.js';
import { parseWaktuKeMenit } from './sesiHelpers.js';
import { formatDurasiSingkat, formatSisa } from './formSesiHelpers.js';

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

/** Satu baris info berikon, satu baris saja (teks panjang dipotong). */
function Baris({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className="typescale-body-medium" style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
      <Icon name={icon} size="16px" color="var(--md-sys-color-on-surface-variant)" style={{ flexShrink: 0 }} />
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
    </span>
  );
}

/**
 * Kartu kelas yang akan datang, sedang berjalan, atau baru selesai.
 * Ringkas & netral: warna matkul hanya sebagai garis aksen; seluruh kartu membuka detail.
 */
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
  const adaDosen = pisahDosen(matkul.dosen).length > 0;
  const aktif = mode === 'berlangsung';
  const progres = aktif ? Math.min(100, Math.max(0, ((menitSekarang - mulai) / Math.max(1, durasi)) * 100)) : 0;
  const tugasTerdekat = tugasMatkul[0];

  // Baris status di paling atas (sekaligus hitung mundur)
  let status: string;
  if (mode === 'berlangsung') {
    status = `Berlangsung · sisa ${formatSisa(selesai - menitSekarang)}`;
  } else if (mode === 'baru_selesai') {
    status = menitSekarang - selesai <= 0 ? 'Baru saja selesai' : `Selesai ${formatSisa(menitSekarang - selesai)} lalu`;
  } else {
    status = mulaiMs !== undefined ? `Mulai ${formatSisa((mulaiMs - sekarang.getTime()) / 60000)} lagi` : 'Kelas berikutnya';
  }
  const hari = mode === 'berikutnya' && !hariSama ? getNamaHari(sesi.hari) : 'Hari ini';

  return (
    <section
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 'var(--md-sys-shape-corner-extra-large, 24px)',
        backgroundColor: 'var(--md-sys-color-surface-container-low)',
        border: '1px solid var(--md-sys-color-outline-variant)',
      }}
    >
      {/* Aksen warna mata kuliah */}
      <span
        aria-hidden="true"
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '5px', backgroundColor: matkul.warna }}
      />

      {/* Seluruh kartu membuka detail mata kuliah */}
      <button
        type="button"
        onClick={onBuka}
        aria-label={`${status}. ${matkul.nama}, ${hari} ${sesi.jamMulai} sampai ${sesi.jamSelesai}${ruang ? `, ${ruang}` : ''}. Buka detail.`}
        className="m3-card--interactive"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          width: '100%',
          padding: '16px 16px 16px 21px',
          border: 'none',
          background: 'transparent',
          color: 'var(--md-sys-color-on-surface)',
          fontFamily: 'var(--md-ref-typeface-plain)',
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        {/* Status + hitung mundur (ruang kanan untuk tombol tugas) */}
        <span
          className="typescale-label-large tabular"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            paddingRight: '96px',
            fontWeight: 700,
            color: 'var(--md-sys-color-primary)',
            minHeight: '24px',
          }}
        >
          {aktif && (
            <span
              aria-hidden="true"
              style={{ width: '8px', height: '8px', flexShrink: 0, borderRadius: '50%', backgroundColor: 'currentColor', animation: 'bs-skeleton-pulse 1.2s infinite' }}
            />
          )}
          {status}
        </span>

        {/* Nama & identitas */}
        <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <span className="typescale-title-large" style={{ fontWeight: 800, lineHeight: 1.25, overflowWrap: 'anywhere' }}>
            {matkul.nama}
          </span>
          <span className="typescale-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            {[matkul.kode, matkul.sks ? `${matkul.sks} SKS` : null].filter(Boolean).join(' · ')}
            {(matkul.kode || matkul.sks) && ' · '}
            <span style={{ fontWeight: 700, color: praktikum ? 'var(--md-sys-color-tertiary)' : undefined }}>
              {praktikum ? 'Praktikum' : 'Teori'}
            </span>
          </span>
        </span>

        {/* Progres (kelas berjalan) */}
        {aktif && (
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="typescale-label-small tabular" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              {sesi.jamMulai}
            </span>
            <span
              role="progressbar"
              aria-label="Progres kelas"
              aria-valuenow={Math.round(progres)}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{ flex: 1, height: '6px', borderRadius: '9999px', backgroundColor: 'var(--md-sys-color-surface-container-highest)', overflow: 'hidden' }}
            >
              <span
                style={{ display: 'block', width: `${progres}%`, height: '100%', borderRadius: 'inherit', backgroundColor: 'var(--md-sys-color-primary)', transition: 'width 300ms ease' }}
              />
            </span>
            <span className="typescale-label-small tabular" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
              {sesi.jamSelesai}
            </span>
          </span>
        )}

        {/* Info ringkas */}
        <span style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}>
          {!aktif && (
            <Baris icon="schedule">
              <span className="tabular">
                {hari}, {sesi.jamMulai}–{sesi.jamSelesai}
              </span>
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}> · {formatDurasiSingkat(durasi)}</span>
            </Baris>
          )}
          {(ruang || adaDosen) && (
            <span className="typescale-body-medium" style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
              {ruang && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0, maxWidth: '50%' }}>
                  <Icon name="meeting_room" size="16px" color="var(--md-sys-color-on-surface-variant)" style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ruang}</span>
                </span>
              )}
              {adaDosen && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <Icon name="person" size="16px" color="var(--md-sys-color-on-surface-variant)" style={{ flexShrink: 0 }} />
                  <DosenSatuBaris dosen={matkul.dosen} />
                </span>
              )}
            </span>
          )}
          {tugasTerdekat && (
            <Baris icon="assignment">
              {tugasMatkul.length} tugas
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                {' · '}
                {tugasTerdekat.judul}
                {tugasTerdekat.tenggat ? ` (${formatTenggat(tugasTerdekat.tenggat)})` : ''}
              </span>
            </Baris>
          )}
          {setelahIni && (
            <Baris icon="event_upcoming">
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Setelah ini: </span>
              {setelahIni.matkul?.nama ?? 'Kelas lain'}
              <span className="tabular" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                {' · '}
                {setelahIni.sesi.jamMulai}
              </span>
            </Baris>
          )}
        </span>
      </button>

      {/* Aksi cepat kecil */}
      <span style={{ position: 'absolute', top: '8px', right: '8px' }}>
        <Button variant="text" icon="add_task" ariaLabel={`Catat tugas untuk ${matkul.nama}`} onClick={onCatatTugas}>
          Tugas
        </Button>
      </span>
    </section>
  );
}
