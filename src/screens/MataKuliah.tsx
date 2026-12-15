import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
  Dialog,
  Icon,
  Select,
  TombolPilihan,
  showSnackbar,
  useRegisterFab,
} from '../ui/index.js';
import {
  Screen,
  ScreenHeader,
  EmptyState,
  SkeletonCard,
  StatusPill,
} from '../ui/layout/index.js';
import {
  useDaftarSemester,
  useSemesterAktif,
  aktifkanSemester,
  tambahSemester,
  useDaftarMatkul,
  useSemuaSesi,
  useDaftarTugas,
  tambahMatkul,
  type MataKuliah as MataKuliahType,
} from '../data/repo/index.js';
import { DAFTAR_WARNA_MATKUL, dapatkanWarnaMatkulDefault } from '../lib/warna.js';
import { FormMataKuliah } from '../features/matkul/FormMataKuliah.js';
import { DaftarDosen } from '../features/matkul/DaftarDosen.js';
import { gabungDosen } from '../lib/dosen.js';
import { nilaiMatkulBaru, type NilaiMatkul } from '../features/matkul/nilaiMatkul.js';
import { apakahTerlambat } from '../lib/tanggal.js';
import { haptic } from '../lib/haptic.js';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function MataKuliah() {
  const navigate = useNavigate();
  const daftarSemesterRaw = useDaftarSemester();
  const daftarSemester = daftarSemesterRaw || [];
  const semesterAktif = useSemesterAktif();
  const [semesterTerpilihId, setSemesterTerpilihId] = useState<number | null>(null);

  // Jika ada semester di database tapi tidak ada yang aktif, otomatis aktifkan yang pertama
  useEffect(() => {
    if (daftarSemester.length > 0 && !semesterAktif) {
      const adaAktif = daftarSemester.some((s) => s.aktif);
      if (!adaAktif && daftarSemester[0]?.id) {
        aktifkanSemester(daftarSemester[0].id);
      }
    }
  }, [daftarSemester, semesterAktif]);

  // Semester yang aktif atau dipilih
  const targetSemester =
    daftarSemester.find((s) => s.id === semesterTerpilihId) ||
    semesterAktif ||
    daftarSemester[0];

  const daftarMatkulRaw = useDaftarMatkul(targetSemester?.id);
  const daftarMatkul = daftarMatkulRaw || [];
  const semuaSesiRaw = useSemuaSesi();
  const semuaSesi = semuaSesiRaw || [];
  const semuaTugasRaw = useDaftarTugas();
  const semuaTugas = semuaTugasRaw || [];

  const [dialogOpen, setDialogOpen] = useState(false);
  const [pilihanSemesterId, setPilihanSemesterId] = useState<number | null>(null);
  const [nilaiMatkul, setNilaiMatkul] = useState<NilaiMatkul>(() => nilaiMatkulBaru(DAFTAR_WARNA_MATKUL[0]));
  const [cobaSimpan, setCobaSimpan] = useState(false);
  const errorNama = cobaSimpan && !nilaiMatkul.nama.trim() ? 'Nama mata kuliah wajib diisi' : undefined;

  // Hitung total SKS semester terpilih
  const totalSks = useMemo(
    () => daftarMatkul.reduce((acc, m) => acc + (m.sks || 0), 0),
    [daftarMatkul]
  );

  const bukaDialogTambah = () => {
    haptic('light');
    const defaultColor = dapatkanWarnaMatkulDefault(daftarMatkul.length);
    setNilaiMatkul(nilaiMatkulBaru(defaultColor));
    setCobaSimpan(false);
    setPilihanSemesterId(targetSemester?.id || null);
    setDialogOpen(true);
  };

  useRegisterFab({
    label: 'Matkul',
    icon: 'add',
    ariaLabel: 'Tambah Mata Kuliah Baru',
    onClick: bukaDialogTambah,
  });

  useEffect(() => {
    const handler = () => bukaDialogTambah();
    window.addEventListener('beresks:buka-tambah-matkul', handler);
    return () => window.removeEventListener('beresks:buka-tambah-matkul', handler);
  }, []);

  const simpanMatkul = async () => {
    const namaBersih = nilaiMatkul.nama.trim();
    if (!namaBersih) {
      setCobaSimpan(true);
      haptic('error');
      return;
    }

    try {
      let semId = pilihanSemesterId || targetSemester?.id;

      // Fallback: pastikan semesterId selalu tersedia
      if (!semId) {
        if (daftarSemester.length > 0 && daftarSemester[0]?.id) {
          semId = daftarSemester[0].id;
          await aktifkanSemester(semId);
        } else {
          // Buat semester default otomatis jika belum ada semester sama sekali
          semId = await tambahSemester({
            nama: 'Semester 1',
            tanggalMulai: Date.now(),
            tanggalSelesai: Date.now() + 180 * 24 * 60 * 60 * 1000,
            aktif: true,
          });
        }
      }

      await tambahMatkul({
        semesterId: semId,
        nama: namaBersih,
        kode: nilaiMatkul.kode.trim() || undefined,
        sks: nilaiMatkul.sks,
        dosen: gabungDosen(nilaiMatkul.dosen),
        ruangDefault: nilaiMatkul.ruangDefault.trim() || undefined,
        warna: nilaiMatkul.warna,
      });

      haptic('success');
      setDialogOpen(false);
      showSnackbar({ message: `Mata kuliah "${namaBersih}" berhasil ditambahkan 🎉` });
    } catch (err) {
      console.error('Gagal menambahkan mata kuliah:', err);
      haptic('error');
      showSnackbar({ message: 'Gagal menambahkan mata kuliah. Coba lagi.' });
    }
  };

  const isLoading = daftarSemesterRaw === undefined || daftarMatkulRaw === undefined;

  return (
    <Screen size="normal">
      {/* Header Halaman */}
      <ScreenHeader
        title="Mata Kuliah"
        subtitle={
          targetSemester
            ? `${targetSemester.nama} · ${daftarMatkul.length} mata kuliah · ${totalSks} SKS`
            : `${daftarMatkul.length} mata kuliah · ${totalSks} SKS`
        }
      />

      {/* Pilihan semester: satu baris, geser horizontal */}
      {daftarSemester.length > 1 && (
        <div
          role="radiogroup"
          aria-label="Pilih semester"
          className="bs-chip-scroll"
          style={{ display: 'flex', gap: '8px', overflowX: 'auto', margin: '0 -16px 16px', padding: '2px 16px' }}
        >
          {daftarSemester.map((sem) => (
            <TombolPilihan
              key={sem.id}
              peran="radio"
              terpilih={sem.id === targetSemester?.id}
              onClick={() => setSemesterTerpilihId(sem.id!)}
            >
              {sem.nama}
              {sem.aktif && <span style={{ fontWeight: 400, opacity: 0.8 }}> · aktif</span>}
            </TombolPilihan>
          ))}
        </div>
      )}

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : daftarMatkul.length === 0 ? (
        <EmptyState
          icon="menu_book"
          title="Belum ada mata kuliah"
          description="Tambahkan satu per satu, atau impor sekaligus dari foto jadwal di Pengaturan."
          action={{ label: 'Tambah Mata Kuliah', icon: 'add', onClick: bukaDialogTambah }}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {daftarMatkul.map((matkul: MataKuliahType) => {
            const jumlahSesi = semuaSesi.filter((s) => s.matkulId === matkul.id).length;
            const tugasAktif = semuaTugas.filter((t) => t.matkulId === matkul.id && t.status !== 'selesai');
            const tugasTerlambat = tugasAktif.filter((t) => apakahTerlambat(t.tenggat, t.status));
            const info = [
              matkul.kode,
              `${matkul.sks || 0} SKS`,
              jumlahSesi > 0 ? `${jumlahSesi}× seminggu` : 'belum ada jadwal',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <button
                key={matkul.id}
                type="button"
                className="m3-card m3-card--interactive"
                onClick={() => {
                  haptic('light');
                  navigate(`/matkul/${matkul.id}`);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '14px',
                  width: '100%',
                  padding: '14px 12px 14px 14px',
                  textAlign: 'left',
                  border: 'none',
                  borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
                  backgroundColor: 'var(--md-sys-color-surface-container-low)',
                  color: 'var(--md-sys-color-on-surface)',
                  fontFamily: 'var(--md-ref-typeface-plain)',
                  cursor: 'pointer',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '44px',
                    height: '44px',
                    flexShrink: 0,
                    borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
                    backgroundColor: matkul.warna,
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--md-ref-typeface-brand)',
                    fontWeight: 800,
                    fontSize: '15px',
                  }}
                >
                  {getInitials(matkul.nama)}
                </span>

                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                    <span className="typescale-title-medium" style={{ fontWeight: 700, lineHeight: 1.3, overflowWrap: 'anywhere' }}>
                      {matkul.nama}
                    </span>
                    {tugasTerlambat.length > 0 ? (
                      <StatusPill status="terlambat" label={`${tugasTerlambat.length} terlambat`} />
                    ) : tugasAktif.length > 0 ? (
                      <StatusPill status="info" icon="assignment" label={`${tugasAktif.length} tugas`} />
                    ) : null}
                  </span>
                  <span className="typescale-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                    {info}
                  </span>
                  <DaftarDosen dosen={matkul.dosen} style={{ marginTop: '2px' }} />
                </span>

                <Icon name="chevron_right" size="20px" color="var(--md-sys-color-outline)" style={{ alignSelf: 'center', flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      )}

      {/* Dialog Tambah Mata Kuliah */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        headline="Tambah Mata Kuliah"
        subtitle="Cukup isi namanya, sisanya bisa menyusul."
        icon="school"
        primaryAction={{ label: 'Simpan', icon: 'check', onClick: simpanMatkul }}
      >
        <FormMataKuliah
          nilai={nilaiMatkul}
          onChange={setNilaiMatkul}
          errorNama={errorNama}
          tambahan={
            daftarSemester.length > 1 ? (
              <Select
                label="Semester"
                value={String(pilihanSemesterId || targetSemester?.id || '')}
                onChange={(val) => setPilihanSemesterId(Number(val))}
                options={daftarSemester.map((s) => ({
                  value: String(s.id),
                  label: s.aktif ? `${s.nama} (Aktif)` : s.nama,
                }))}
              />
            ) : undefined
          }
        />
      </Dialog>
    </Screen>
  );
}
