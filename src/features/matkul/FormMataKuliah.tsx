import { useState } from 'react';
import type { ReactNode } from 'react';
import { TextField, Icon, IconButton, Button, LabelForm, StepperAngka } from '../../ui/index.js';
import { DAFTAR_WARNA_MATKUL, NAMA_WARNA_MATKUL } from '../../lib/warna.js';
import { haptic } from '../../lib/haptic.js';
import { inisialMatkul, type NilaiMatkul } from './nilaiMatkul.js';

/** Kartu kecil yang memperlihatkan hasil akhir mata kuliah saat form diisi. */
function PratinjauMatkul({ nilai }: { nilai: NilaiMatkul }) {
  const nama = nilai.nama.trim();
  const info = [nilai.kode.trim(), `${nilai.sks} SKS`, nilai.ruangDefault.trim()].filter(Boolean).join(' · ');

  return (
    <div
      aria-hidden="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: '12px 14px',
        borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
        backgroundColor: `color-mix(in srgb, ${nilai.warna} 12%, var(--md-sys-color-surface-container))`,
        border: `1px solid color-mix(in srgb, ${nilai.warna} 35%, transparent)`,
        transition: 'background-color 200ms ease, border-color 200ms ease',
      }}
    >
      <span
        style={{
          width: '44px',
          height: '44px',
          flexShrink: 0,
          borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
          backgroundColor: nilai.warna,
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--md-ref-typeface-brand)',
          fontWeight: 800,
          fontSize: '16px',
          transition: 'background-color 200ms ease',
        }}
      >
        {inisialMatkul(nama)}
      </span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span
          className="typescale-title-medium"
          style={{
            display: 'block',
            fontWeight: 700,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: nama ? 'var(--md-sys-color-on-surface)' : 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          {nama || 'Nama mata kuliah'}
        </span>
        <span
          className="typescale-body-small"
          style={{
            display: 'block',
            color: 'var(--md-sys-color-on-surface-variant)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {info}
        </span>
      </span>
    </div>
  );
}

const MAKS_DOSEN = 5;

/** Satu kolom per dosen, dengan tombol tambah dan hapus kolom. */
function DaftarDosenInput({
  dosen,
  onChange,
}: {
  dosen: string[];
  onChange: (ubah: (lama: string[]) => string[]) => void;
}) {
  // Indeks kolom yang baru ditambahkan, agar langsung difokuskan
  const [kolomBaru, setKolomBaru] = useState<number | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {dosen.map((nama, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <TextField
            label={dosen.length > 1 ? `Dosen Pengampu ${i + 1}` : 'Dosen Pengampu'}
            value={nama}
            onChange={(v) => onChange((lama) => lama.map((x, j) => (j === i ? v : x)))}
            placeholder="Nama dan gelar dosen"
            autoFocus={kolomBaru === i}
            style={{ flex: 1 }}
          />
          {dosen.length > 1 && (
            <IconButton
              icon="close"
              ariaLabel={`Hapus dosen ${i + 1}`}
              onClick={() => {
                haptic('light');
                setKolomBaru(null);
                onChange((lama) => lama.filter((_, j) => j !== i));
              }}
            />
          )}
        </div>
      ))}
      {dosen.length < MAKS_DOSEN && (
        <Button
          variant="text"
          icon="add"
          onClick={() => {
            haptic('light');
            setKolomBaru(dosen.length);
            onChange((lama) => [...lama, '']);
          }}
          style={{ alignSelf: 'flex-start' }}
        >
          Tambah dosen
        </Button>
      )}
    </div>
  );
}

function PilihWarna({ value, onChange }: { value: string; onChange: (warna: string) => void }) {
  return (
    <div>
      <LabelForm id="label-warna-matkul">Warna</LabelForm>
      <div
        role="radiogroup"
        aria-labelledby="label-warna-matkul"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 40px)',
          justifyContent: 'space-between',
          rowGap: '12px',
          maxWidth: '320px',
        }}
      >
        {DAFTAR_WARNA_MATKUL.map((warna, i) => {
          const terpilih = value === warna;
          return (
            <button
              key={warna}
              type="button"
              role="radio"
              aria-checked={terpilih}
              aria-label={NAMA_WARNA_MATKUL[i] ?? `Warna ${i + 1}`}
              onClick={() => {
                haptic('selection');
                onChange(warna);
              }}
              style={{
                width: '40px',
                height: '40px',
                padding: 0,
                borderRadius: '50%',
                border: 'none',
                backgroundColor: warna,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: terpilih
                  ? '0 0 0 3px var(--md-sys-color-surface-container-low), 0 0 0 5px var(--md-sys-color-on-surface)'
                  : 'none',
                transform: terpilih ? 'scale(0.9)' : 'scale(1)',
                transition: 'transform 150ms ease, box-shadow 150ms ease',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {terpilih && <Icon name="check" size="20px" color="#ffffff" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface FormMataKuliahProps {
  nilai: NilaiMatkul;
  /** Menerima updater fungsi (cocok langsung dengan setState) agar perubahan beruntun tidak saling menimpa */
  onChange: (ubah: (lama: NilaiMatkul) => NilaiMatkul) => void;
  /** Pesan error untuk nama (muncul setelah pengguna mencoba menyimpan) */
  errorNama?: string;
  /** Tampilkan kolom catatan (mode ubah) */
  denganCatatan?: boolean;
  autoFocus?: boolean;
  /** Isian tambahan di akhir form, mis. pilihan semester */
  tambahan?: ReactNode;
}

/** Form mata kuliah yang dipakai untuk tambah dan ubah, agar tampilannya selalu sama. */
export function FormMataKuliah({
  nilai,
  onChange,
  errorNama,
  denganCatatan = false,
  autoFocus = true,
  tambahan,
}: FormMataKuliahProps) {
  const ubah = <K extends keyof NilaiMatkul>(kunci: K, isi: NilaiMatkul[K]) =>
    onChange((lama) => ({ ...lama, [kunci]: isi }));

  return (
    <>
      <PratinjauMatkul nilai={nilai} />

      <TextField
        label="Nama Mata Kuliah"
        value={nilai.nama}
        onChange={(v) => ubah('nama', v)}
        error={Boolean(errorNama)}
        errorText={errorNama}
        placeholder="Misal: Basis Data"
        required
        autoFocus={autoFocus}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
        <TextField label="Kode" value={nilai.kode} onChange={(v) => ubah('kode', v)} placeholder="IF202" />
        <StepperAngka label="SKS" value={nilai.sks} min={1} max={8} onChange={(v) => ubah('sks', v)} />
      </div>

      <DaftarDosenInput
        dosen={nilai.dosen.length > 0 ? nilai.dosen : ['']}
        onChange={(f) => onChange((lama) => ({ ...lama, dosen: f(lama.dosen.length > 0 ? lama.dosen : ['']) }))}
      />

      <TextField
        label="Ruang Kelas"
        value={nilai.ruangDefault}
        onChange={(v) => ubah('ruangDefault', v)}
        placeholder="Misal: Gedung C R.101"
        supportingText="Otomatis dipakai saat menambah sesi"
      />

      {denganCatatan && (
        <TextField
          label="Catatan"
          value={nilai.catatan}
          onChange={(v) => ubah('catatan', v)}
          placeholder="Kontrak kuliah, link materi, dll."
          type="textarea"
          rows={3}
        />
      )}

      {tambahan}

      <PilihWarna value={nilai.warna} onChange={(w) => ubah('warna', w)} />
    </>
  );
}
