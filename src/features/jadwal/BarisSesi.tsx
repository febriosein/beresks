import { Icon } from '../../ui/index.js';
import type { MataKuliah, SesiKelas } from '../../data/db.js';
import { ringkasDosen } from '../../lib/dosen.js';

export type StatusSesi = 'berlangsung' | 'selesai' | 'mendatang';

interface BarisSesiProps {
  sesi: SesiKelas;
  matkul?: MataKuliah;
  onClick?: () => void;
  /** Status relatif terhadap jam sekarang (untuk tampilan hari ini) */
  status?: StatusSesi;
  /** 0–100, untuk sesi yang sedang berlangsung */
  progres?: number;
  bentrok?: boolean;
  /** Tampilkan dosen (satu baris ringkas) */
  denganDosen?: boolean;
}

/** Satu sesi kuliah: kolom jam, garis warna matkul, nama, dan info ringkas. */
export function BarisSesi({ sesi, matkul, onClick, status, progres, bentrok, denganDosen = true }: BarisSesiProps) {
  const berlangsung = status === 'berlangsung';
  const dosen = denganDosen ? ringkasDosen(matkul?.dosen) : undefined;
  const warnaSekunder = berlangsung ? 'inherit' : 'var(--md-sys-color-on-surface-variant)';

  return (
    <button
      type="button"
      onClick={onClick}
      className="m3-card m3-card--interactive"
      aria-label={`${matkul?.nama ?? 'Mata kuliah'}, ${sesi.jamMulai} sampai ${sesi.jamSelesai}${sesi.ruang ? `, ${sesi.ruang}` : ''}${berlangsung ? ', sedang berlangsung' : ''}${bentrok ? ', bentrok jadwal' : ''}`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'stretch',
        gap: '12px',
        width: '100%',
        padding: '12px 14px',
        textAlign: 'left',
        border: 'none',
        borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
        backgroundColor: berlangsung ? 'var(--md-sys-color-primary-container)' : 'var(--md-sys-color-surface-container-low)',
        color: berlangsung ? 'var(--md-sys-color-on-primary-container)' : 'var(--md-sys-color-on-surface)',
        opacity: status === 'selesai' ? 0.55 : 1,
        fontFamily: 'var(--md-ref-typeface-plain)',
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      {/* Jam */}
      <span style={{ width: '44px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '2px', paddingTop: '1px' }}>
        <span className="typescale-title-small tabular" style={{ fontWeight: 700 }}>
          {sesi.jamMulai}
        </span>
        <span className="typescale-body-small tabular" style={{ color: warnaSekunder, opacity: berlangsung ? 0.8 : 1 }}>
          {sesi.jamSelesai}
        </span>
      </span>

      {/* Warna matkul */}
      <span
        aria-hidden="true"
        style={{
          width: '4px',
          flexShrink: 0,
          borderRadius: '9999px',
          backgroundColor: matkul?.warna || 'var(--md-sys-color-primary)',
        }}
      />

      {/* Isi */}
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span
          className="typescale-body-large"
          style={{
            fontWeight: 600,
            lineHeight: 1.3,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            overflowWrap: 'anywhere',
          }}
        >
          {matkul?.nama ?? 'Mata kuliah'}
        </span>

        {(sesi.ruang || sesi.tipe === 'praktikum' || dosen) && (
          <span
            className="typescale-body-small"
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 12px', color: warnaSekunder }}
          >
            {sesi.ruang && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Icon name="meeting_room" size="14px" />
                {sesi.ruang}
              </span>
            )}
            {sesi.tipe === 'praktikum' && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                <Icon name="bolt" size="14px" />
                Praktikum
              </span>
            )}
            {dosen && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0, maxWidth: '100%' }}>
                <Icon name="person" size="14px" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{dosen}</span>
              </span>
            )}
          </span>
        )}

        {bentrok && (
          <span
            className="typescale-label-medium"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: 'var(--kk-status-mendesak)' }}
          >
            <Icon name="warning" size="14px" />
            Bentrok dengan sesi lain
          </span>
        )}
      </span>

      {berlangsung && (
        <span
          className="typescale-label-small"
          style={{
            alignSelf: 'flex-start',
            flexShrink: 0,
            padding: '2px 8px',
            borderRadius: '9999px',
            backgroundColor: 'var(--md-sys-color-primary)',
            color: 'var(--md-sys-color-on-primary)',
            fontWeight: 700,
          }}
        >
          Sekarang
        </span>
      )}

      {berlangsung && progres !== undefined && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            height: '3px',
            width: `${Math.min(100, Math.max(0, progres))}%`,
            backgroundColor: 'var(--md-sys-color-primary)',
            transition: 'width 300ms ease',
          }}
        />
      )}
    </button>
  );
}
