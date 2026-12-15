import { useState, useEffect, useMemo, useRef } from 'react';
import { addDays, format } from 'date-fns';
import {
  Dialog,
  TextField,
  Select,
  DateField,
  Icon,
  LabelForm,
  TombolPilihan,
  showSnackbar,
} from '../../ui/index.js';
import { useQuickAddStore } from './useQuickAddStore.js';
import { parseQuickAdd } from './parseQuickAdd.js';
import {
  useDaftarMatkul,
  useSemesterAktif,
  useMatkul,
  useSesiSemester,
  tambahTugas,
  ubahTugas,
  hapusTugas,
  ambilTugasById,
} from '../../data/repo/index.js';
import { hapusTugasDenganUrungkan } from '../tugas/aksiTugas.js';
import { ringkasDosen } from '../../lib/dosen.js';
import { id as localeId } from 'date-fns/locale';
import {
  cariSesiSedangBerlangsungAtauBaruBerakhir,
  cariTenggatPertemuanBerikutnya,
} from '../jadwal/sesiHelpers.js';
import { setAkhirHari, formatTenggat } from '../../lib/tanggal.js';
import { haptic } from '../../lib/haptic.js';

export function QuickAddSheet() {
  const {
    isOpen,
    mode,
    editTugasId,
    preselectedMatkulId,
    draftJudul,
    draftCatatan,
    draftPrioritas,
    draftTenggat,
    closeQuickAdd,
    setDraft,
    resetDraft,
  } = useQuickAddStore();

  const isEditMode = mode === 'ubah';

  // Pilihan matkul & deteksi sesi hanya dari semester aktif; matkul tugas yang
  // sedang diubah tetap ikut walau dari semester lain
  const semesterAktif = useSemesterAktif();
  const matkulSemesterRaw = useDaftarMatkul(semesterAktif?.id);
  const matkulTerpilihAwal = useMatkul(preselectedMatkulId);
  const daftarMatkulRaw = useMemo(() => {
    if (!matkulSemesterRaw) return undefined;
    if (matkulTerpilihAwal && !matkulSemesterRaw.some((m) => m.id === matkulTerpilihAwal.id)) {
      return [...matkulSemesterRaw, matkulTerpilihAwal];
    }
    return matkulSemesterRaw;
  }, [matkulSemesterRaw, matkulTerpilihAwal]);
  const daftarMatkul = useMemo(() => daftarMatkulRaw || [], [daftarMatkulRaw]);
  const daftarSesiRaw = useSesiSemester();
  const daftarSesi = useMemo(() => daftarSesiRaw || [], [daftarSesiRaw]);

  const [judul, setJudul] = useState(draftJudul);
  const [matkulId, setMatkulId] = useState<string>('');
  const [tenggat, setTenggat] = useState<number | null>(draftTenggat);
  const [tenggatManualDipilih, setTenggatManualDipilih] = useState(false);
  const [catatan, setCatatan] = useState(draftCatatan);
  const [prioritas, setPrioritas] = useState(draftPrioritas);
  const [showCatatan, setShowCatatan] = useState(Boolean(draftCatatan));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [cobaSimpan, setCobaSimpan] = useState(false);
  const [catatanBaruDibuka, setCatatanBaruDibuka] = useState(false);

  // Sinkronisasi state lokal SEKALI setiap sheet dibuka (atau target ubah berganti).
  // Jangan diulang tiap draft berubah: ketikan akan mereset matkul, error, dan pemilih tanggal.
  const kunciSinkron = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      kunciSinkron.current = null;
      return;
    }
    const kunci = `${mode}:${editTugasId ?? 'baru'}`;
    if (kunciSinkron.current === kunci) return;
    kunciSinkron.current = kunci;

    setJudul(draftJudul);
    setCatatan(draftCatatan);
    setPrioritas(draftPrioritas);
    setTenggat(draftTenggat);
    setShowCatatan(Boolean(draftCatatan));
    setTenggatManualDipilih(isEditMode || Boolean(draftTenggat));
    setShowDatePicker(false);
    setCobaSimpan(false);
    setCatatanBaruDibuka(false);
    // Matkul awal dipilih oleh efek di bawah (menunggu daftar matkul termuat)
    setMatkulId('');
  }, [isOpen, mode, editTugasId, isEditMode, draftJudul, draftCatatan, draftPrioritas, draftTenggat]);

  // Pilih mata kuliah awal: yang dipilih pemanggil, sesi yang sedang berlangsung, atau yang pertama
  useEffect(() => {
    if (!isOpen || matkulId || daftarMatkul.length === 0) return;
    if (preselectedMatkulId) {
      setMatkulId(String(preselectedMatkulId));
      return;
    }
    const sesiAktif = cariSesiSedangBerlangsungAtauBaruBerakhir(daftarSesi);
    if (sesiAktif && daftarMatkul.some((m) => m.id === sesiAktif.matkulId)) {
      setMatkulId(String(sesiAktif.matkulId));
    } else {
      setMatkulId(String(daftarMatkul[0].id));
    }
  }, [isOpen, matkulId, preselectedMatkulId, daftarMatkul, daftarSesi]);

  // Simpan draft hanya di mode tambah
  useEffect(() => {
    if (isOpen && !isEditMode) {
      setDraft({
        draftJudul: judul,
        draftCatatan: catatan,
        draftPrioritas: prioritas,
        draftTenggat: tenggat,
      });
    }
  }, [judul, catatan, prioritas, tenggat, isOpen, isEditMode, setDraft]);

  // Parsing bahasa alami untuk judul
  const parsedNL = useMemo(() => {
    if (isEditMode || !judul.trim()) return null;
    return parseQuickAdd(judul);
  }, [judul, isEditMode]);

  const handleJudulChange = (teks: string) => {
    setJudul(teks);
    if (!tenggatManualDipilih && !isEditMode) {
      const parsed = parseQuickAdd(teks);
      if (parsed.tenggat !== undefined) {
        setTenggat(parsed.tenggat);
      }
    }
  };

  // Opsi Chip Tenggat
  const sekarang = useMemo(() => new Date(), [isOpen]);
  const hariIniMs = setAkhirHari(sekarang).getTime();
  const besokMs = setAkhirHari(addDays(sekarang, 1)).getTime();
  const tigaHariMs = setAkhirHari(addDays(sekarang, 3)).getTime();
  const mingguDepanMs = setAkhirHari(addDays(sekarang, 7)).getTime();

  // Pertemuan berikutnya
  const sesiMatkulTerpilih = daftarSesi.filter((s) => s.matkulId === Number(matkulId));
  const pertemuanBerikutnyaMs = cariTenggatPertemuanBerikutnya(sesiMatkulTerpilih, sekarang);

  const handlePilihTenggatChip = (ms: number | null) => {
    setTenggatManualDipilih(true);
    setTenggat((prev) => (prev === ms ? null : ms));
  };

  // Simpan / Tambah / Ubah
  const simpan = async (tambahLagi = false) => {
    let judulBersih = judul.trim();
    let finalTenggat = tenggat;

    if (!judulBersih) {
      haptic('error');
      setCobaSimpan(true);
      return;
    }

    if (!tenggatManualDipilih && !isEditMode) {
      const parsed = parseQuickAdd(judulBersih);
      if (parsed.tenggat !== undefined) {
        finalTenggat = parsed.tenggat;
        judulBersih = parsed.judul;
      }
    }

    const selectedMatkul = Number(matkulId) || (daftarMatkul[0]?.id ?? 0);
    if (!selectedMatkul) {
      showSnackbar({ message: 'Pilih mata kuliah terlebih dahulu' });
      return;
    }

    haptic('success');

    if (isEditMode && editTugasId) {
      await ubahTugas(editTugasId, {
        matkulId: selectedMatkul,
        judul: judulBersih,
        catatan: catatan.trim() || undefined,
        prioritas,
        tenggat: finalTenggat,
      });

      showSnackbar({ message: 'Perubahan tugas disimpan' });
      closeQuickAdd();
      resetDraft();
    } else {
      const createdId = await tambahTugas({
        matkulId: selectedMatkul,
        judul: judulBersih,
        catatan: catatan.trim() || undefined,
        prioritas,
        tenggat: finalTenggat,
        status: 'belum',
      });

      showSnackbar({
        message: 'Tugas dicatat 🎉',
        actionLabel: 'Urungkan',
        duration: 6000,
        onAction: async () => {
          await hapusTugas(createdId);
        },
      });

      if (tambahLagi) {
        setJudul('');
        setCatatan('');
        setPrioritas(false);
        setTenggat(null);
        setTenggatManualDipilih(false);
        setShowCatatan(false);
        setCobaSimpan(false);
        setDraft({
          draftJudul: '',
          draftCatatan: '',
          draftPrioritas: false,
          draftTenggat: null,
        });
      } else {
        closeQuickAdd();
        resetDraft();
      }
    }
  };

  // Hapus tugas saat di mode ubah (bisa diurungkan, dipulihkan persis)
  const handleHapus = async () => {
    if (!isEditMode || !editTugasId) return;

    haptic('warning');
    const existing = await ambilTugasById(editTugasId);
    closeQuickAdd();
    resetDraft();
    if (existing) await hapusTugasDenganUrungkan(existing);
  };

  const tutup = () => {
    closeQuickAdd();
    resetDraft();
  };

  const opsiTenggat = [
    { label: 'Hari ini', ms: hariIniMs },
    { label: 'Besok', ms: besokMs },
    { label: '3 hari', ms: tigaHariMs },
    ...(pertemuanBerikutnyaMs ? [{ label: 'Pertemuan berikutnya', ms: pertemuanBerikutnyaMs }] : []),
    { label: 'Minggu depan', ms: mingguDepanMs },
  ];
  const tenggatKustom = tenggat !== null && !opsiTenggat.some((o) => o.ms === tenggat);
  const errorJudul = cobaSimpan && !judul.trim() ? 'Judul tugas wajib diisi' : undefined;
  const tidakAdaMatkul = daftarMatkul.length === 0;

  return (
    <Dialog
      open={isOpen}
      onClose={tutup}
      headline={isEditMode ? 'Ubah Tugas' : 'Catat Tugas Baru'}
      subtitle={isEditMode ? undefined : 'Ketik "besok" atau "jumat" di judul, tenggat terisi otomatis.'}
      icon={isEditMode ? 'edit' : 'add_task'}
      dangerAction={isEditMode ? { label: 'Hapus tugas', onClick: handleHapus } : undefined}
      secondaryAction={
        isEditMode
          ? undefined
          : { label: 'Simpan & Tambah', onClick: () => simpan(true), disabled: tidakAdaMatkul }
      }
      primaryAction={{ label: 'Simpan', icon: 'check', onClick: () => simpan(false), disabled: tidakAdaMatkul }}
    >
      {/* Judul */}
      <div>
        <TextField
          label="Judul Tugas"
          value={judul}
          onChange={(v) => {
            handleJudulChange(v);
            if (v.trim()) setCobaSimpan(false);
          }}
          error={Boolean(errorJudul)}
          errorText={errorJudul}
          placeholder="Misal: Laporan praktikum jumat"
          autoFocus={isOpen}
          required
        />

        {/* Pratinjau deteksi tenggat dari judul */}
        {!tenggatManualDipilih && parsedNL && parsedNL.tenggat !== undefined && (
          <div
            role="status"
            style={{
              marginTop: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: 'var(--md-sys-shape-corner-small, 8px)',
              backgroundColor: 'var(--md-sys-color-secondary-container)',
              color: 'var(--md-sys-color-on-secondary-container)',
              fontSize: 'var(--md-sys-typescale-label-medium-size, 12px)',
              fontWeight: 700,
            }}
          >
            <Icon name="event_upcoming" size="16px" />
            <span>Tenggat terdeteksi: {formatTenggat(parsedNL.tenggat)}</span>
          </div>
        )}
      </div>

      {/* Mata kuliah */}
      {!tidakAdaMatkul ? (
        <Select
          label="Mata Kuliah"
          value={matkulId}
          onChange={(val) => setMatkulId(val)}
          options={daftarMatkul.map((m) => ({
            value: String(m.id),
            label: m.nama,
            supportingText: [m.kode, ringkasDosen(m.dosen)].filter(Boolean).join(' · ') || undefined,
            color: m.warna,
          }))}
        />
      ) : (
        <div
          role="alert"
          className="typescale-body-medium"
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
            backgroundColor: 'var(--md-sys-color-error-container)',
            color: 'var(--md-sys-color-on-error-container)',
          }}
        >
          Belum ada mata kuliah. Tambahkan dulu di tab Mata Kuliah.
        </div>
      )}

      {/* Tenggat */}
      <div>
        <LabelForm id="label-tenggat-tugas">Tenggat</LabelForm>
        <div role="radiogroup" aria-labelledby="label-tenggat-tugas" className="bs-baris-geser">
          {opsiTenggat.map((o) => (
            <TombolPilihan
              key={o.label}
              peran="radio"
              terpilih={tenggat === o.ms}
              onClick={() => {
                setShowDatePicker(false);
                handlePilihTenggatChip(o.ms);
              }}
            >
              {o.label}
            </TombolPilihan>
          ))}
          <TombolPilihan
            peran="radio"
            icon="calendar_today"
            terpilih={tenggatKustom || showDatePicker}
            onClick={() => setShowDatePicker((v) => !v)}
          >
            {tenggatKustom ? format(new Date(tenggat!), 'd MMM', { locale: localeId }) : 'Pilih tanggal'}
          </TombolPilihan>
        </div>

        {showDatePicker && (
          <div style={{ marginTop: '16px' }}>
            <DateField
              label="Tanggal Tenggat"
              value={tenggat ? format(new Date(tenggat), 'yyyy-MM-dd') : ''}
              onChange={(val) => {
                if (val) {
                  const [y, m, d] = val.split('-').map(Number);
                  setTenggatManualDipilih(true);
                  setTenggat(setAkhirHari(new Date(y, m - 1, d)).getTime());
                } else {
                  setTenggat(null);
                }
              }}
            />
          </div>
        )}

        {/* Ringkasan tenggat terpilih */}
        <div
          className="typescale-body-medium"
          style={{
            marginTop: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            minHeight: '32px',
            color: tenggat ? 'var(--md-sys-color-on-surface)' : 'var(--md-sys-color-on-surface-variant)',
          }}
        >
          <Icon name="event" size="18px" color="var(--md-sys-color-on-surface-variant)" />
          <span style={{ flex: 1 }}>
            {tenggat
              ? format(new Date(tenggat), "EEEE, d MMMM yyyy '·' HH:mm", { locale: localeId })
              : 'Tanpa tenggat'}
          </span>
          {tenggat && (
            <button
              type="button"
              onClick={() => {
                haptic('selection');
                setTenggatManualDipilih(true);
                setTenggat(null);
                setShowDatePicker(false);
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: '6px 8px',
                margin: '-6px -8px -6px 0',
                cursor: 'pointer',
                color: 'var(--md-sys-color-primary)',
                fontWeight: 700,
                fontSize: 'var(--md-sys-typescale-label-large-size, 14px)',
              }}
            >
              Hapus
            </button>
          )}
        </div>
      </div>

      {/* Opsi tambahan */}
      <div>
        <LabelForm>Lainnya</LabelForm>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <TombolPilihan
            icon="notes"
            terpilih={showCatatan}
            onClick={() => {
              if (!showCatatan) {
                setShowCatatan(true);
                setCatatanBaruDibuka(true);
              } else if (!catatan.trim()) {
                setShowCatatan(false);
              }
            }}
          >
            Catatan
          </TombolPilihan>
          <TombolPilihan icon="flag" terpilih={prioritas} onClick={() => setPrioritas((v) => !v)}>
            Penting
          </TombolPilihan>
        </div>
      </div>

      {showCatatan && (
        <TextField
          label="Catatan"
          value={catatan}
          onChange={setCatatan}
          placeholder="Format, link pengumpulan, instruksi dosen, dll."
          type="textarea"
          rows={3}
          autoFocus={catatanBaruDibuka}
        />
      )}
    </Dialog>
  );
}
