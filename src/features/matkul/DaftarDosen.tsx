import type { CSSProperties } from 'react';
import { Icon } from '../../ui/index.js';
import { pisahDosen, ringkasDosen } from '../../lib/dosen.js';

interface DaftarDosenProps {
  dosen?: string | null;
  /** Satu baris "Nama +1" untuk tempat sempit */
  ringkas?: boolean;
  warna?: string;
  style?: CSSProperties;
}

/** Nama dosen pengampu; bila lebih dari satu, tiap dosen di barisnya sendiri. */
export function DaftarDosen({ dosen, ringkas = false, warna = 'var(--md-sys-color-on-surface-variant)', style }: DaftarDosenProps) {
  const daftar = pisahDosen(dosen);
  if (daftar.length === 0) return null;

  return (
    <span
      className="typescale-body-small"
      style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: warna, minWidth: 0, ...style }}
    >
      <Icon name="person" size="16px" color={warna} style={{ flexShrink: 0, marginTop: '1px' }} />
      {ringkas ? (
        <span title={daftar.join('\n')} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
          {ringkasDosen(dosen)}
        </span>
      ) : (
        <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
          {daftar.map((nama) => (
            <span key={nama} style={{ overflowWrap: 'anywhere' }}>
              {nama}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** Satu baris: nama dosen pertama (dipotong bila panjang) + penanda "+n" yang selalu terlihat. */
export function DosenSatuBaris({ dosen }: { dosen?: string | null }) {
  const daftar = pisahDosen(dosen);
  if (daftar.length === 0) return null;
  return (
    <span title={daftar.join('\n')} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0, maxWidth: '100%' }}>
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{daftar[0]}</span>
      {daftar.length > 1 && <span style={{ flexShrink: 0, fontWeight: 700 }}>+{daftar.length - 1}</span>}
    </span>
  );
}
