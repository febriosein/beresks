import { useEffect, useRef, useState } from 'react';
import '@material/web/dialog/dialog.js';
import { Icon } from './Icon.js';
import { Button } from './Button.js';
import { IconButton } from './IconButton.js';
import { BottomSheet } from './BottomSheet.js';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';

/** Satu tombol aksi di kaki dialog */
export interface AksiDialog {
  label: string;
  icon?: string;
  onClick: () => void;
  disabled?: boolean;
  /** 'bahaya' menampilkan tombol merah untuk aksi yang menghapus data */
  nada?: 'bahaya';
}

interface DialogProps {
  open: boolean;
  onClose: () => void;
  headline: string;
  /** Kalimat pendek di bawah judul */
  subtitle?: string;
  icon?: string;
  children: ReactNode;
  /**
   * Tombol utama (mis. Simpan). Bila diisi, kaki dialog memakai susunan standar:
   * [hapus] [sekunder] [utama]. Enter di kolom teks juga menjalankan aksi ini.
   */
  primaryAction?: AksiDialog;
  /** Tombol sekunder; bawaan "Batal" yang menutup dialog. Isi `null` untuk menyembunyikan. */
  secondaryAction?: AksiDialog | null;
  /** Aksi hapus, ditampilkan sebagai ikon merah di kiri */
  dangerAction?: { label: string; onClick: () => void };
  /** Kaki dialog kustom (cara lama); diabaikan bila primaryAction diisi */
  actions?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function useIsMobile(maxWidth = 640) {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= maxWidth;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(`(max-width: ${maxWidth}px)`);
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [maxWidth]);

  return isMobile;
}

const GAYA_TOMBOL_BAHAYA = {
  '--md-filled-button-container-color': 'var(--md-sys-color-error)',
  '--md-filled-button-label-text-color': 'var(--md-sys-color-on-error)',
  '--md-filled-button-icon-color': 'var(--md-sys-color-on-error)',
  '--md-filled-button-hover-label-text-color': 'var(--md-sys-color-on-error)',
  '--md-filled-button-focus-label-text-color': 'var(--md-sys-color-on-error)',
  '--md-filled-button-pressed-label-text-color': 'var(--md-sys-color-on-error)',
  '--md-filled-button-hover-icon-color': 'var(--md-sys-color-on-error)',
  '--md-filled-button-focus-icon-color': 'var(--md-sys-color-on-error)',
  '--md-filled-button-pressed-icon-color': 'var(--md-sys-color-on-error)',
} as CSSProperties;

const GAYA_IKON_BAHAYA = {
  '--md-icon-button-icon-color': 'var(--md-sys-color-error)',
  '--md-icon-button-hover-icon-color': 'var(--md-sys-color-error)',
  '--md-icon-button-focus-icon-color': 'var(--md-sys-color-error)',
  '--md-icon-button-pressed-icon-color': 'var(--md-sys-color-error)',
} as CSSProperties;

function HeaderDialog({ headline, subtitle, icon }: { headline: string; subtitle?: string; icon?: string }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
      {icon && (
        <span
          aria-hidden="true"
          style={{
            width: '40px',
            height: '40px',
            flexShrink: 0,
            borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
            backgroundColor: 'var(--md-sys-color-secondary-container)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={icon} size="22px" color="var(--md-sys-color-on-secondary-container)" />
        </span>
      )}
      <span style={{ minWidth: 0, display: 'block' }}>
        <span
          style={{
            display: 'block',
            fontFamily: 'var(--md-ref-typeface-brand)',
            fontSize: 'var(--md-sys-typescale-title-large-size)',
            fontWeight: 700,
            lineHeight: 1.25,
            letterSpacing: '-0.01em',
          }}
        >
          {headline}
        </span>
        {subtitle && (
          <span
            style={{
              display: 'block',
              marginTop: '2px',
              fontFamily: 'var(--md-ref-typeface-plain)',
              fontSize: 'var(--md-sys-typescale-body-medium-size, 14px)',
              fontWeight: 400,
              lineHeight: 1.35,
              letterSpacing: 0,
              color: 'var(--md-sys-color-on-surface-variant)',
            }}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

export function Dialog({
  open,
  onClose,
  headline,
  subtitle,
  icon,
  children,
  primaryAction,
  secondaryAction,
  dangerAction,
  actions,
  className,
  style,
}: DialogProps) {
  const isMobile = useIsMobile();
  const ref = useRef<any>(null);

  useEffect(() => {
    if (isMobile) return;
    const el = ref.current;
    if (!el) return;
    const handler = () => {
      onClose();
    };
    el.addEventListener('closed', handler);
    return () => el.removeEventListener('closed', handler);
  }, [onClose, isMobile]);

  useEffect(() => {
    if (isMobile) return;
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.show();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open, isMobile]);

  const sekunder =
    secondaryAction === undefined ? { label: 'Batal', onClick: onClose } : secondaryAction;

  const kakiStandar = primaryAction ? (
    <div
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: '8px',
      }}
    >
      {dangerAction && (
        <IconButton
          icon="delete"
          ariaLabel={dangerAction.label}
          onClick={dangerAction.onClick}
          style={{ ...GAYA_IKON_BAHAYA, marginRight: isMobile ? 0 : 'auto' }}
        />
      )}
      {sekunder && (
        <Button
          variant="outlined"
          icon={sekunder.icon}
          disabled={sekunder.disabled}
          onClick={sekunder.onClick}
          style={{ flex: isMobile ? 1 : undefined, minWidth: 0 }}
        >
          {sekunder.label}
        </Button>
      )}
      <Button
        variant="filled"
        icon={primaryAction.icon}
        disabled={primaryAction.disabled}
        onClick={primaryAction.onClick}
        style={{
          flex: isMobile ? 1 : undefined,
          minWidth: 0,
          ...(primaryAction.nada === 'bahaya' ? GAYA_TOMBOL_BAHAYA : {}),
        }}
      >
        {primaryAction.label}
      </Button>
    </div>
  ) : (
    actions
  );

  // Enter di kolom teks satu baris menjalankan aksi utama
  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    if (!primaryAction || primaryAction.disabled) return;
    const el = e.target as HTMLElement & { type?: string };
    const tag = el.tagName;
    const kolomTeks =
      (tag === 'INPUT' && !['button', 'checkbox', 'radio', 'submit'].includes(el.type ?? '')) ||
      (tag === 'MD-OUTLINED-TEXT-FIELD' && el.type !== 'textarea');
    if (!kolomTeks) return;
    e.preventDefault();
    primaryAction.onClick();
  };

  const isi = (
    <div onKeyDown={handleKeyDown} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {children}
    </div>
  );

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(isOpen) => {
          if (!isOpen) onClose();
        }}
        title={<HeaderDialog headline={headline} subtitle={subtitle} icon={icon} />}
        footer={kakiStandar || undefined}
        style={style}
      >
        {isi}
      </BottomSheet>
    );
  }

  return (
    <md-dialog
      ref={ref}
      class={className}
      style={{
        minWidth: 'min(540px, calc(100vw - 48px))',
        maxWidth: '580px',
        ...style,
      }}
    >
      <div slot="headline">
        <HeaderDialog headline={headline} subtitle={subtitle} icon={icon} />
      </div>
      <form
        slot="content"
        method="dialog"
        onSubmit={(e) => e.preventDefault()}
        style={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {isi}
      </form>
      {kakiStandar && (
        <div
          slot="actions"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
          }}
        >
          {kakiStandar}
        </div>
      )}
    </md-dialog>
  );
}
