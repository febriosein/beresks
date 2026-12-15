import { useState, useEffect, useMemo } from 'react';
import { getISODay, startOfWeek, addDays, format } from 'date-fns';
import {
  Screen,
  ScreenHeader,
  EmptyState,
  SkeletonCard,
  SegmentedButton,
  Dialog,
  useRegisterFab,
  showSnackbar,
} from '../ui/index.js';
import {
  useSemesterAktif,
  useDaftarMatkul,
  useSesiSemester,
  tambahSesi,
  ubahSesi,
  hapusSesi,
  type SesiKelas,
  usePengaturan,
} from '../data/repo/index.js';
import { parseWaktuKeMenit, apakahSesiBentrok } from '../features/jadwal/sesiHelpers.js';
import { FormSesi } from '../features/jadwal/FormSesi.js';
import { BarisSesi } from '../features/jadwal/BarisSesi.js';
import { id as localeId } from 'date-fns/locale';
import {
  geserJam,
  errorJamSesi,
  type NilaiSesi,
} from '../features/jadwal/formSesiHelpers.js';
import { getNamaHari } from '../lib/tanggal.js';
import { haptic } from '../lib/haptic.js';

export function Jadwal() {
  const semesterAktif = useSemesterAktif();
  const daftarMatkulRaw = useDaftarMatkul(semesterAktif?.id);
  const daftarMatkul = useMemo(() => daftarMatkulRaw || [], [daftarMatkulRaw]);
  // Hanya sesi milik mata kuliah semester aktif
  const semuaSesiRaw = useSesiSemester();
  const daftarSesi = useMemo(() => semuaSesiRaw || [], [semuaSesiRaw]);
  const { menitPerSks } = usePengaturan();

  // Mode Tampilan: 'hari' | 'minggu'
  const [modeTampilan, setModeTampilan] = useState<'hari' | 'minggu'>('hari');

  // Hari yang sedang dipilih untuk tampilan harian (default: hari ini)
  const hariIniIso = useMemo(() => getISODay(new Date()) as 1 | 2 | 3 | 4 | 5 | 6 | 7, []);
  const [hariTerpilih, setHariTerpilih] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(hariIniIso);

  // State Dialog Tambah / Edit Sesi
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editSesiId, setEditSesiId] = useState<number | null>(null);
  const [nilaiSesi, setNilaiSesi] = useState<NilaiSesi>({
    matkulId: '',
    hari: hariIniIso,
    jamMulai: '08:00',
    jamSelesai: '09:40',
    ruang: '',
    tipe: 'teori',
  });
  const [cobaSimpanSesi, setCobaSimpanSesi] = useState(false);

  const bukaDialog = (sesi?: SesiKelas) => {
    if (daftarMatkul.length === 0) return;
    haptic('light');
    setCobaSimpanSesi(false);

    if (sesi) {
      setEditSesiId(sesi.id ?? null);
      setNilaiSesi({
        matkulId: String(sesi.matkulId),
        hari: sesi.hari,
        jamMulai: sesi.jamMulai,
        jamSelesai: sesi.jamSelesai,
        ruang: sesi.ruang || '',
        tipe: sesi.tipe,
      });
    } else {
      setEditSesiId(null);
      const matkulAwal = daftarMatkul[0];
      setNilaiSesi({
        matkulId: String(matkulAwal.id),
        hari: hariTerpilih,
        jamMulai: '08:00',
        // Durasi bawaan mengikuti SKS mata kuliah (1 SKS = 50 menit)
        jamSelesai: geserJam('08:00', (matkulAwal.sks || 2) * menitPerSks),
        ruang: matkulAwal.ruangDefault || '',
        tipe: 'teori',
      });
    }
    setDialogOpen(true);
  };

  useRegisterFab({
    label: 'Sesi',
    icon: 'add',
    ariaLabel: 'Tambah Sesi Kuliah',
    onClick: () => {
      if (daftarMatkul.length === 0) {
        showSnackbar({ message: 'Tambahkan mata kuliah terlebih dahulu sebelum menambah sesi' });
        return;
      }
      bukaDialog();
    },
  });

  useEffect(() => {
    const handler = () => {
      if (daftarMatkul.length > 0) {
        bukaDialog();
      } else {
        showSnackbar({ message: 'Tambahkan mata kuliah terlebih dahulu sebelum menambah sesi' });
      }
    };
    window.addEventListener('beresks:buka-tambah-sesi', handler);
    return () => window.removeEventListener('beresks:buka-tambah-sesi', handler);
  }, [daftarMatkul]);

  const simpanSesi = async () => {
    const matkulIdNum = Number(nilaiSesi.matkulId);
    if (!matkulIdNum || errorJamSesi(nilaiSesi)) {
      haptic('error');
      setCobaSimpanSesi(true);
      return;
    }

    haptic('success');
    const data = {
      matkulId: matkulIdNum,
      hari: nilaiSesi.hari,
      jamMulai: nilaiSesi.jamMulai,
      jamSelesai: nilaiSesi.jamSelesai,
      ruang: nilaiSesi.ruang.trim() || undefined,
      tipe: nilaiSesi.tipe,
    };

    if (editSesiId) {
      await ubahSesi(editSesiId, data);
      showSnackbar({ message: 'Perubahan sesi disimpan' });
    } else {
      await tambahSesi(data);
      showSnackbar({ message: 'Sesi kuliah ditambahkan' });
    }
    setDialogOpen(false);
  };

  const handleHapusSesi = async () => {
    if (editSesiId) {
      haptic('warning');
      await hapusSesi(editSesiId);
      setDialogOpen(false);
      showSnackbar({ message: 'Sesi kuliah dihapus' });
    }
  };

  // Filter dan urutkan sesi untuk hari yang dipilih
  const sesiHariTerpilih = useMemo(() => {
    return daftarSesi
      .filter((s) => s.hari === hariTerpilih)
      .sort((a, b) => parseWaktuKeMenit(a.jamMulai) - parseWaktuKeMenit(b.jamMulai));
  }, [daftarSesi, hariTerpilih]);

  // Cek bentrok untuk setiap sesi di hari itu
  const periksaBentrok = (sesi: SesiKelas, listSesi: SesiKelas[]): boolean => {
    return listSesi.some((other) => other.id !== sesi.id && apakahSesiBentrok(sesi, other));
  };

  // Tanggal untuk masing-masing hari dalam minggu ini (Kalender strip)
  const tanggalHariIni = useMemo(() => {
    const startWeek = startOfWeek(new Date(), { weekStartsOn: 1 });
    return ([1, 2, 3, 4, 5, 6, 7] as const).map((hIdx) => {
      const dt = addDays(startWeek, hIdx - 1);
      return {
        hariIdx: hIdx,
        tgl: dt.getDate(),
        tanggal: dt,
      };
    });
  }, []);

  const isLoading = semuaSesiRaw === undefined || daftarMatkulRaw === undefined;

  return (
    <Screen size="normal">
      {/* Header Halaman */}
      <ScreenHeader
        title="Jadwal"
        subtitle={semesterAktif ? semesterAktif.nama : 'Semester Aktif'}
      />

      {/* Harian / Mingguan */}
      <div style={{ marginBottom: '16px' }}>
        <SegmentedButton
          fullWidth
          selected={modeTampilan}
          onChange={(val) => {
            haptic('selection');
            setModeTampilan(val as 'hari' | 'minggu');
          }}
          segments={[
            { value: 'hari', label: 'Harian', icon: 'view_day' },
            { value: 'minggu', label: 'Mingguan', icon: 'calendar_view_week' },
          ]}
        />
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : daftarMatkul.length === 0 ? (
        <EmptyState
          icon="school"
          title="Belum ada mata kuliah"
          description="Tambahkan mata kuliah dulu, atau impor jadwal dari foto di Pengaturan."
        />
      ) : modeTampilan === 'hari' ? (
        <div>
          {/* Pemilih hari: 7 kolom, tanpa geser */}
          <div
            role="radiogroup"
            aria-label="Pilih hari"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px', marginBottom: '20px' }}
          >
            {tanggalHariIni.map(({ hariIdx, tgl, tanggal }) => {
              const terpilih = hariIdx === hariTerpilih;
              const hariIni = hariIdx === hariIniIso;
              const jumlahKelas = daftarSesi.filter((s) => s.hari === hariIdx).length;
              return (
                <button
                  key={hariIdx}
                  type="button"
                  role="radio"
                  aria-checked={terpilih}
                  aria-label={`${format(tanggal, 'EEEE, d MMMM', { locale: localeId })}, ${jumlahKelas} kelas`}
                  onClick={() => {
                    haptic('selection');
                    setHariTerpilih(hariIdx);
                  }}
                  className="m3-card--interactive"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                    padding: '8px 0 6px',
                    minWidth: 0,
                    border: 'none',
                    borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
                    backgroundColor: terpilih ? 'var(--md-sys-color-primary)' : 'transparent',
                    color: terpilih
                      ? 'var(--md-sys-color-on-primary)'
                      : hariIni
                      ? 'var(--md-sys-color-primary)'
                      : 'var(--md-sys-color-on-surface)',
                    fontFamily: 'var(--md-ref-typeface-plain)',
                    cursor: 'pointer',
                  }}
                >
                  <span className="typescale-label-small" style={{ fontWeight: 600, opacity: terpilih ? 0.9 : 0.75 }}>
                    {getNamaHari(hariIdx).substring(0, 3)}
                  </span>
                  <span className="typescale-title-medium tabular" style={{ fontWeight: hariIni || terpilih ? 800 : 600 }}>
                    {tgl}
                  </span>
                  {/* Titik jumlah kelas (maks 3) */}
                  <span aria-hidden="true" style={{ display: 'flex', gap: '2px', height: '5px' }}>
                    {Array.from({ length: Math.min(3, jumlahKelas) }).map((_, i) => (
                      <span
                        key={i}
                        style={{
                          width: '5px',
                          height: '5px',
                          borderRadius: '50%',
                          backgroundColor: terpilih ? 'var(--md-sys-color-on-primary)' : 'var(--md-sys-color-primary)',
                          opacity: terpilih ? 0.9 : 0.7,
                        }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px', marginBottom: '12px' }}>
            <h2 className="typescale-title-medium" style={{ margin: 0, fontWeight: 700 }}>
              {hariTerpilih === hariIniIso ? 'Hari ini' : getNamaHari(hariTerpilih)}
              <span style={{ fontWeight: 400, color: 'var(--md-sys-color-on-surface-variant)' }}>
                {' · '}
                {format(tanggalHariIni[hariTerpilih - 1].tanggal, 'd MMMM', { locale: localeId })}
              </span>
            </h2>
            <span className="typescale-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', whiteSpace: 'nowrap' }}>
              {sesiHariTerpilih.length} kelas
            </span>
          </div>

          {sesiHariTerpilih.length === 0 ? (
            <EmptyState
              icon="event_available"
              title={`Tidak ada kelas hari ${getNamaHari(hariTerpilih)}`}
              description="Hari bebas. Tambahkan sesi bila ada kelas di hari ini."
              action={{ label: 'Tambah sesi', icon: 'add', onClick: () => bukaDialog() }}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {sesiHariTerpilih.map((sesi) => (
                <BarisSesi
                  key={sesi.id}
                  sesi={sesi}
                  matkul={daftarMatkul.find((m) => m.id === sesi.matkulId)}
                  bentrok={periksaBentrok(sesi, sesiHariTerpilih)}
                  onClick={() => bukaDialog(sesi)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Mingguan: ringkas per hari */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {([1, 2, 3, 4, 5, 6, 7] as const).map((hIdx) => {
            const listPerHari = daftarSesi
              .filter((s) => s.hari === hIdx)
              .sort((a, b) => parseWaktuKeMenit(a.jamMulai) - parseWaktuKeMenit(b.jamMulai));
            if (listPerHari.length === 0) return null;

            return (
              <section key={hIdx}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <h3
                    className="typescale-title-small"
                    style={{ margin: 0, fontWeight: 700, color: hIdx === hariIniIso ? 'var(--md-sys-color-primary)' : undefined }}
                  >
                    {getNamaHari(hIdx)}
                  </h3>
                  {hIdx === hariIniIso && (
                    <span
                      className="typescale-label-small"
                      style={{
                        padding: '1px 8px',
                        borderRadius: '9999px',
                        backgroundColor: 'var(--md-sys-color-primary-container)',
                        color: 'var(--md-sys-color-on-primary-container)',
                        fontWeight: 700,
                      }}
                    >
                      Hari ini
                    </span>
                  )}
                  <span className="typescale-label-medium" style={{ marginLeft: 'auto', color: 'var(--md-sys-color-on-surface-variant)' }}>
                    {listPerHari.length} kelas
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {listPerHari.map((sesi) => (
                    <BarisSesi
                      key={sesi.id}
                      sesi={sesi}
                      matkul={daftarMatkul.find((m) => m.id === sesi.matkulId)}
                      bentrok={periksaBentrok(sesi, listPerHari)}
                      denganDosen={false}
                      onClick={() => bukaDialog(sesi)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Dialog Sesi Kuliah (Tambah / Edit) */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        headline={editSesiId ? 'Ubah Sesi Kuliah' : 'Tambah Sesi Kuliah'}
        subtitle={editSesiId ? 'Perbarui hari, jam, atau ruangnya.' : 'Sesi ini berulang setiap minggu.'}
        icon="schedule"
        dangerAction={editSesiId ? { label: 'Hapus sesi', onClick: handleHapusSesi } : undefined}
        primaryAction={{ label: 'Simpan', icon: 'check', onClick: simpanSesi }}
      >
        <FormSesi
          nilai={nilaiSesi}
          onChange={setNilaiSesi}
          pilihanMatkul={daftarMatkul}
          semuaSesi={daftarSesi}
          abaikanSesiId={editSesiId}
          namaMatkul={(id) => daftarMatkul.find((m) => m.id === id)?.nama ?? 'mata kuliah lain'}
          tampilkanError={cobaSimpanSesi}
          menitPerSks={menitPerSks}
        />
      </Dialog>
    </Screen>
  );
}

export default Jadwal;
