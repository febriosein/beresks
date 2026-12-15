import type { CSSProperties, ReactNode } from 'react';

interface FieldFrameProps {
  label: string;
  required?: boolean;
  /** Paksa tampilan fokus (mis. saat picker terbuka) */
  aktif?: boolean;
  error?: boolean;
  disabled?: boolean;
  /** Teks bantuan atau pesan error di bawah isian */
  supportingText?: string;
  htmlFor?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Bingkai isian bergaya Material 3 outlined (label mengambang di garis atas),
 * agar isian jam, tanggal, pilihan, dan stepper terlihat sama dengan kolom teks.
 */
export function FieldFrame({
  label,
  required,
  aktif,
  error,
  disabled,
  supportingText,
  htmlFor,
  leading,
  trailing,
  children,
  className = '',
  style,
}: FieldFrameProps) {
  const teksLabel = required ? `${label}*` : label;

  return (
    <div
      className={`bs-field ${className}`.trim()}
      data-aktif={aktif ? 'true' : undefined}
      data-error={error ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      style={style}
    >
      <div className="bs-field__box">
        <fieldset aria-hidden="true" className="bs-field__outline">
          <legend>
            <span>{teksLabel}</span>
          </legend>
        </fieldset>
        <label htmlFor={htmlFor} className="bs-field__label">
          {teksLabel}
        </label>
        {leading}
        {children}
        {trailing}
      </div>
      {supportingText && <div className="bs-field__support">{supportingText}</div>}
    </div>
  );
}
