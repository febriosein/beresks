import { useId } from 'react';
import type { CSSProperties, ChangeEvent } from 'react';
import { Icon } from '../Icon.js';
import { FieldFrame } from '../FieldFrame.js';

interface InputFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  /** Ikon di kiri (opsional). Picker bawaan browser sudah menampilkan ikonnya sendiri. */
  icon?: string;
  /** Pesan error; bila diisi, isian ditandai merah */
  error?: string;
  /** Teks bantuan di bawah isian (ditampilkan bila tidak ada error) */
  supportingText?: string;
  min?: string;
  max?: string;
  className?: string;
  style?: CSSProperties;
  id?: string;
}

function NativeField({
  type,
  label,
  value,
  onChange,
  required,
  disabled,
  icon,
  error,
  supportingText,
  min,
  max,
  className,
  style,
  id,
}: InputFieldProps & { type: 'time' | 'date' }) {
  const autoId = useId();
  const inputId = id || `${type}-${autoId}`;

  return (
    <FieldFrame
      label={label}
      required={required}
      error={Boolean(error)}
      disabled={disabled}
      supportingText={error || supportingText}
      htmlFor={inputId}
      className={className}
      style={style}
      leading={
        icon ? (
          <Icon
            name={icon}
            size="20px"
            color={error ? 'var(--md-sys-color-error)' : 'var(--md-sys-color-on-surface-variant)'}
            style={{ flexShrink: 0 }}
          />
        ) : undefined
      }
    >
      <input
        id={inputId}
        type={type}
        value={value}
        min={min}
        max={max}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        className="bs-field__input"
      />
    </FieldFrame>
  );
}

export function TimeField(props: InputFieldProps) {
  return <NativeField type="time" {...props} />;
}

export function DateField(props: InputFieldProps) {
  return <NativeField type="date" {...props} />;
}
