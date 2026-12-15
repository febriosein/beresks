import type { ReactNode } from 'react';
import { Icon } from './Icon.js';

/** Baris kosong yang ringkas (pengganti kartu kosong besar). */
export function BarisKosong({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div
      className="typescale-body-medium"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '14px 16px',
        borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
        border: '1px dashed var(--md-sys-color-outline-variant)',
        color: 'var(--md-sys-color-on-surface-variant)',
      }}
    >
      <Icon name={icon} size="22px" color="var(--md-sys-color-primary)" style={{ flexShrink: 0 }} />
      <span>{children}</span>
    </div>
  );
}
