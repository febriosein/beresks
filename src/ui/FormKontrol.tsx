import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './Icon.js';
import { IconButton } from './IconButton.js';
import { FieldFrame } from './FieldFrame.js';
import { haptic } from '../lib/haptic.js';

/** Label bagian di dalam form, mis. "Tenggat", "Warna", "Hari". */
export function LabelForm({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <span id={id} className="bs-form-label">
      {children}
    </span>
  );
}

interface TombolPilihanProps {
  terpilih: boolean;
  onClick: () => void;
  children: ReactNode;
  icon?: string;
  /** 'radio' untuk pilihan tunggal dalam grup, 'toggle' untuk tombol nyala/mati */
  peran?: 'radio' | 'toggle';
  ariaLabel?: string;
  /** Tanpa ikon centang saat terpilih (untuk tombol sempit, mis. hari) */
  ringkas?: boolean;
  style?: CSSProperties;
}

/** Tombol pilihan berbentuk pil dengan status terpilih yang jelas. */
export function TombolPilihan({
  terpilih,
  onClick,
  children,
  icon,
  peran = 'toggle',
  ariaLabel,
  ringkas = false,
  style,
}: TombolPilihanProps) {
  const ikon = icon ?? (terpilih && !ringkas ? 'check' : undefined);
  return (
    <button
      type="button"
      className="bs-pilihan"
      role={peran === 'radio' ? 'radio' : undefined}
      aria-checked={peran === 'radio' ? terpilih : undefined}
      aria-pressed={peran === 'toggle' ? terpilih : undefined}
      aria-label={ariaLabel}
      onClick={() => {
        haptic('selection');
        onClick();
      }}
      style={style}
    >
      {ikon && <Icon name={ikon} size="18px" />}
      {children}
    </button>
  );
}

interface StepperAngkaProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Satuan di belakang angka, mis. "SKS" */
  satuan?: string;
  /** Besar perubahan per ketukan (bawaan 1) */
  langkah?: number;
}

/** Isian angka dengan tombol − dan + (lebih mudah daripada mengetik di ponsel). */
export function StepperAngka({ label, value, onChange, min = 0, max = 99, satuan, langkah = 1 }: StepperAngkaProps) {
  const ubah = (delta: number) => {
    const baru = Math.min(max, Math.max(min, value + delta));
    if (baru !== value) {
      haptic('selection');
      onChange(baru);
    }
  };

  return (
    <FieldFrame label={label}>
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '4px',
          margin: '0 -8px 0 -12px',
        }}
      >
        <IconButton
          icon="remove"
          ariaLabel={`Kurangi ${label}`}
          disabled={value <= min}
          onClick={() => ubah(-langkah)}
        />
        <span
          aria-live="polite"
          className="tabular"
          style={{
            fontFamily: 'var(--md-ref-typeface-plain)',
            fontSize: 'var(--md-sys-typescale-body-large-size, 16px)',
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          {value}
          {satuan && (
            <span style={{ fontWeight: 400, color: 'var(--md-sys-color-on-surface-variant)' }}> {satuan}</span>
          )}
        </span>
        <IconButton
          icon="add"
          ariaLabel={`Tambah ${label}`}
          disabled={value >= max}
          onClick={() => ubah(langkah)}
        />
      </div>
    </FieldFrame>
  );
}
