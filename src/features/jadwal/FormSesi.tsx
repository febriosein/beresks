import {
  TextField,
  Select,
  SegmentedButton,
  Icon,
  LabelForm,
  TombolPilihan,
  TimeField,
} from '../../ui/index.js';
import type { MataKuliah, SesiKelas } from '../../data/db.js';
import {
  geserJam,
  selisihMenit,
  formatDurasi,
  formatDurasiSingkat,
  errorJamSesi,
  cariSesiBentrok,
  type Hari,
  type NilaiSesi,
} from './formSesiHelpers.js';

const HARI: { nilai: Hari; singkat: string; nama: string }[] = [
  { nilai: 1, singkat: 'Sen', nama: 'Senin' },
  { nilai: 2, singkat: 'Sel', nama: 'Selasa' },
  { nilai: 3, singkat: 'Rab', nama: 'Rabu' },
  { nilai: 4, singkat: 'Kam', nama: 'Kamis' },
  { nilai: 5, singkat: 'Jum', nama: 'Jumat' },
  { nilai: 6, singkat: 'Sab', nama: 'Sabtu' },
  { nilai: 7, singkat: 'Min', nama: 'Minggu' },
];

const PILIHAN_SKS = [1, 2, 3, 4];

interface FormSesiProps {
  nilai: NilaiSesi;
  /** Menerima updater fungsi (cocok langsung dengan setState) agar perubahan beruntun tidak saling menimpa */
  onChange: (ubah: (lama: NilaiSesi) => NilaiSesi) => void;
  /** Bila diisi, tampilkan pilihan mata kuliah (mis. dari layar Jadwal) */
  pilihanMatkul?: MataKuliah[];
  /** Semua sesi, untuk mendeteksi jadwal bentrok */
  semuaSesi: SesiKelas[];
  /** Sesi yang sedang diubah (tidak dihitung bentrok dengan dirinya sendiri) */
  abaikanSesiId?: number | null;
  namaMatkul: (matkulId: number) => string;
  /** Tampilkan error setelah pengguna mencoba menyimpan */
  tampilkanError?: boolean;
  /** Lama 1 SKS dalam menit (dari Pengaturan) */
  menitPerSks: number;
}

/** Form sesi kuliah yang dipakai di layar Jadwal dan Detail Mata Kuliah. */
export function FormSesi({
  nilai,
  onChange,
  pilihanMatkul,
  semuaSesi,
  abaikanSesiId,
  namaMatkul,
  tampilkanError = false,
  menitPerSks,
}: FormSesiProps) {
  const ubah = (sebagian: Partial<NilaiSesi> | ((lama: NilaiSesi) => Partial<NilaiSesi>)) =>
    onChange((lama) => ({ ...lama, ...(typeof sebagian === 'function' ? sebagian(lama) : sebagian) }));

  const durasi = selisihMenit(nilai.jamMulai, nilai.jamSelesai);
  const errorJam = errorJamSesi(nilai);
  // Error urutan jam langsung terlihat; jam kosong baru ditandai setelah mencoba menyimpan
  const errorJamTampil = errorJam && (tampilkanError || durasi <= 0) ? errorJam : undefined;
  const bentrok = cariSesiBentrok(nilai, semuaSesi, abaikanSesiId);

  const gantiMatkul = (id: string) =>
    ubah((n) => {
      const lama = pilihanMatkul?.find((m) => String(m.id) === n.matkulId);
      const baru = pilihanMatkul?.find((m) => String(m.id) === id);
      // Ikutkan ruang bawaan matkul bila ruang belum diisi manual
      const ruangMasihBawaan = !n.ruang.trim() || n.ruang === (lama?.ruangDefault ?? '');
      return { matkulId: id, ruang: ruangMasihBawaan ? baru?.ruangDefault ?? '' : n.ruang };
    });

  // Pertahankan durasi saat jam mulai digeser
  const gantiJamMulai = (jam: string) =>
    ubah((n) => {
      const d = selisihMenit(n.jamMulai, n.jamSelesai);
      return { jamMulai: jam, jamSelesai: jam && d > 0 ? geserJam(jam, d) : n.jamSelesai };
    });

  return (
    <>
      {pilihanMatkul && (
        <Select
          label="Mata Kuliah"
          value={nilai.matkulId}
          onChange={gantiMatkul}
          options={pilihanMatkul.map((m) => ({
            value: String(m.id),
            label: m.nama,
            supportingText: [m.kode, m.sks ? `${m.sks} SKS` : ''].filter(Boolean).join(' · ') || undefined,
            color: m.warna,
          }))}
        />
      )}

      {/* Hari: sekali ketuk */}
      <div>
        <LabelForm id="label-hari-sesi">Hari</LabelForm>
        <div
          role="radiogroup"
          aria-labelledby="label-hari-sesi"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px' }}
        >
          {HARI.map((h) => (
            <TombolPilihan
              key={h.nilai}
              peran="radio"
              terpilih={nilai.hari === h.nilai}
              onClick={() => ubah({ hari: h.nilai })}
              ariaLabel={h.nama}
              ringkas
              style={{ padding: 0, minWidth: 0, minHeight: '44px' }}
            >
              {h.singkat}
            </TombolPilihan>
          ))}
        </div>
      </div>

      {/* Jam & durasi */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
          <TimeField label="Jam Mulai" value={nilai.jamMulai} onChange={gantiJamMulai} required />
          <TimeField
            label="Jam Selesai"
            value={nilai.jamSelesai}
            onChange={(jam) => ubah({ jamSelesai: jam })}
            error={errorJamTampil}
            supportingText={!errorJam ? formatDurasi(durasi) : undefined}
            required
          />
        </div>

        <div>
          <LabelForm id="label-durasi-sesi">Durasi Cepat</LabelForm>
          <div role="radiogroup" aria-labelledby="label-durasi-sesi" className="bs-baris-geser">
            {PILIHAN_SKS.map((sks) => sks * menitPerSks).map((menit) => (
              <TombolPilihan
                key={menit}
                peran="radio"
                terpilih={durasi === menit}
                onClick={() => ubah((n) => ({ jamSelesai: geserJam(n.jamMulai || '08:00', menit) }))}
                ariaLabel={`${menit / menitPerSks} SKS, ${formatDurasi(menit)}`}
              >
                {menit / menitPerSks} SKS · {formatDurasiSingkat(menit)}
              </TombolPilihan>
            ))}
          </div>
        </div>

        {bentrok.length > 0 && (
          <div
            role="status"
            style={{
              display: 'flex',
              gap: '10px',
              alignItems: 'flex-start',
              padding: '10px 12px',
              borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
              backgroundColor: 'var(--kk-status-mendesak-container)',
              color: 'var(--kk-status-on-mendesak-container)',
              fontSize: 'var(--md-sys-typescale-body-medium-size, 14px)',
              lineHeight: 1.4,
            }}
          >
            <Icon name="warning" size="20px" style={{ flexShrink: 0 }} />
            <span>
              Bentrok dengan{' '}
              {bentrok
                .map((s) => `${namaMatkul(s.matkulId)} (${s.jamMulai}–${s.jamSelesai})`)
                .join(', ')}
            </span>
          </div>
        )}
      </div>

      <TextField
        label="Ruang"
        value={nilai.ruang}
        onChange={(v) => ubah({ ruang: v })}
        placeholder="Misal: R.304"
      />

      <div>
        <LabelForm>Tipe Sesi</LabelForm>
        <SegmentedButton
          fullWidth
          selected={nilai.tipe}
          onChange={(v) => ubah({ tipe: v as NilaiSesi['tipe'] })}
          segments={[
            { value: 'teori', label: 'Teori' },
            { value: 'praktikum', label: 'Praktikum' },
          ]}
        />
      </div>
    </>
  );
}
