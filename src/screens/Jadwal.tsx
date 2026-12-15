import { useState, useEffect, useMemo } from 'react';
import { getISODay, startOfWeek, addDays } from 'date-fns';
import {
  Screen,
  ScreenHeader,
  EmptyState,
  SkeletonCard,
  StatusPill,
  MetaRow,
  MetaItem,
  Card,
  SegmentedButton,
  Dialog,
  useRegisterFab,
  showSnackbar,
} from '../ui/index.js';
import {
  useSemesterAktif,
  useDaftarMatkul,
  useSemuaSesi,
  tambahSesi,
  ubahSesi,
  hapusSesi,
  type SesiKelas,
  usePengaturan,
} from '../data/repo/index.js';
import { parseWaktuKeMenit, apakahSesiBentrok } from '../features/jadwal/sesiHelpers.js';
import { FormSesi } from '../features/jadwal/FormSesi.js';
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
  const semuaSesiRaw = useSemuaSesi();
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
      };
    });
  }, []);

  const isLoading = semuaSesiRaw === undefined || daftarMatkulRaw === undefined;

  return (
    <Screen size="normal">
      {/* Header Halaman */}
      <ScreenHeader
        title="Jadwal Kuliah"
        subtitle={semesterAktif ? semesterAktif.nama : 'Semester Aktif'}
      />

      {/* Switcher Tampilan Harian / Mingguan */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
        <SegmentedButton
          selected={modeTampilan}
          onChange={(val) => {
            haptic('selection');
            setModeTampilan(val as any);
          }}
          segments={[
            { value: 'hari', label: 'Harian', icon: 'view_day' },
            { value: 'minggu', label: 'Mingguan', icon: 'calendar_view_week' },
          ]}
          style={{ width: '100%', maxWidth: '360px' }}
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
          description="Tambahkan mata kuliah terlebih dahulu sebelum mengatur jadwal sesi perkuliahan."
        />
      ) : modeTampilan === 'hari' ? (
        /* MODE TAMPILAN HARIAN */
        <div>
          {/* Strip Pemilih Hari Kalender (Sen 6, Sel 7...) */}
          <div
            style={{
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              paddingBottom: '12px',
              marginBottom: '16px',
              scrollbarWidth: 'none',
            }}
          >
            {tanggalHariIni.map(({ hariIdx, tgl }) => {
              const isSelected = hariIdx === hariTerpilih;
              const isToday = hariIdx === hariIniIso;
              const jumlahKelas = daftarSesi.filter((s) => s.hari === hariIdx).length;

              return (
                <button
                  key={hariIdx}
                  type="button"
                  onClick={() => {
                    haptic('selection');
                    setHariTerpilih(hariIdx);
                  }}
                  className="m3-card--interactive"
                  style={{
                    flex: '1 0 calc(14.28% - 7px)',
                    minWidth: '46px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '8px 4px',
                    borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
                    border: isToday && !isSelected
                      ? '2px solid var(--md-sys-color-primary)'
                      : '1px solid transparent',
                    backgroundColor: isSelected
                      ? 'var(--md-sys-color-primary-container)'
                      : 'var(--md-sys-color-surface-container)',
                    color: isSelected
                      ? 'var(--md-sys-color-on-primary-container)'
                      : 'var(--md-sys-color-on-surface)',
                    cursor: 'pointer',
                    transition: 'all var(--bs-dur-short, 150ms) ease',
                    position: 'relative',
                    boxSizing: 'border-box',
                  }}
                >
                  <span
                    className="typescale-label-small"
                    style={{
                      fontWeight: isSelected || isToday ? 700 : 500,
                      opacity: isSelected ? 1 : 0.8,
                    }}
                  >
                    {getNamaHari(hariIdx).substring(0, 3)}
                  </span>

                  <span
                    className="typescale-title-small tabular"
                    style={{
                      fontWeight: 800,
                      marginTop: '2px',
                      fontSize: '14px',
                    }}
                  >
                    {tgl}
                  </span>

                  {/* Dot Indikator Kelas */}
                  {jumlahKelas > 0 && (
                    <span
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: 'var(--md-sys-shape-corner-full, 9999px)',
                        backgroundColor: isSelected
                          ? 'var(--md-sys-color-on-primary-container)'
                          : 'var(--md-sys-color-primary)',
                        marginTop: '4px',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Header Info Hari Terpilih */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}
          >
            <h2 className="typescale-title-medium" style={{ margin: 0 }}>
              Jadwal {getNamaHari(hariTerpilih)}
            </h2>
            <span
              className="typescale-label-small"
              style={{
                backgroundColor: 'var(--md-sys-color-surface-container-high)',
                padding: '2px 8px',
                borderRadius: 'var(--md-sys-shape-corner-full, 9999px)',
                fontWeight: 700,
              }}
            >
              {sesiHariTerpilih.length} kelas
            </span>
          </div>

          {sesiHariTerpilih.length === 0 ? (
            <EmptyState
              icon="event_available"
              title={`Tidak ada kelas hari ${getNamaHari(hariTerpilih)}`}
              description="Hari ini bebas perkuliahan. Nikmati waktu santai atau manfaatkan untuk mengerjakan tugas."
              action={{
                label: 'Tambah Sesi Hari Ini',
                icon: 'add',
                onClick: () => bukaDialog(),
              }}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {sesiHariTerpilih.map((sesi) => {
                const matkul = daftarMatkul.find((m) => m.id === sesi.matkulId);
                const adaBentrok = periksaBentrok(sesi, sesiHariTerpilih);

                return (
                  <Card
                    key={sesi.id}
                    variant="filled"
                    onClick={() => bukaDialog(sesi)}
                    className="m3-card--interactive"
                    style={{
                      borderLeft: `6px solid ${matkul?.warna || 'var(--md-sys-color-primary)'}`,
                      padding: '16px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="typescale-title-medium tabular" style={{ fontWeight: 700 }}>
                          {sesi.jamMulai} – {sesi.jamSelesai}
                        </span>
                        <span
                          className="typescale-label-small"
                          style={{
                            backgroundColor: 'var(--md-sys-color-surface-container-high)',
                            padding: '2px 8px',
                            borderRadius: 'var(--md-sys-shape-corner-small, 8px)',
                            textTransform: 'capitalize',
                            fontWeight: 600,
                          }}
                        >
                          {sesi.tipe}
                        </span>
                      </div>

                      {adaBentrok && (
                        <StatusPill
                          status="mendesak"
                          icon="warning"
                          label="Bentrok Jadwal"
                        />
                      )}
                    </div>

                    <h3 className="typescale-title-large" style={{ margin: '8px 0 6px 0' }}>
                      {matkul?.nama || 'Mata Kuliah'}
                    </h3>

                    <MetaRow divider>
                      {sesi.ruang && <MetaItem icon="meeting_room" text={`Ruang ${sesi.ruang}`} />}
                      {matkul?.dosen && <MetaItem icon="person" text={matkul.dosen} />}
                      {matkul?.sks && <MetaItem icon="school" text={`${matkul.sks} SKS`} />}
                    </MetaRow>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* MODE TAMPILAN MINGGUAN */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {([1, 2, 3, 4, 5, 6, 7] as const).map((hIdx) => {
            const listPerHari = daftarSesi
              .filter((s) => s.hari === hIdx)
              .sort((a, b) => parseWaktuKeMenit(a.jamMulai) - parseWaktuKeMenit(b.jamMulai));

            if (listPerHari.length === 0) return null;

            return (
              <div key={hIdx}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '8px',
                  }}
                >
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: 'var(--md-sys-shape-corner-full, 9999px)',
                      backgroundColor: hIdx === hariIniIso ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-outline)',
                    }}
                  />
                  <h3 className="typescale-title-medium" style={{ margin: 0 }}>
                    {getNamaHari(hIdx)}
                  </h3>
                  {hIdx === hariIniIso && (
                    <span
                      className="typescale-label-small"
                      style={{
                        backgroundColor: 'var(--md-sys-color-primary-container)',
                        color: 'var(--md-sys-color-on-primary-container)',
                        padding: '2px 6px',
                        borderRadius: 'var(--md-sys-shape-corner-small, 8px)',
                        fontWeight: 700,
                      }}
                    >
                      Hari Ini
                    </span>
                  )}
                  <span
                    className="typescale-label-small"
                    style={{
                      marginLeft: 'auto',
                      color: 'var(--md-sys-color-on-surface-variant)',
                    }}
                  >
                    {listPerHari.length} kelas
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {listPerHari.map((sesi) => {
                    const matkul = daftarMatkul.find((m) => m.id === sesi.matkulId);
                    const adaBentrok = periksaBentrok(sesi, listPerHari);

                    return (
                      <Card
                        key={sesi.id}
                        variant="filled"
                        onClick={() => bukaDialog(sesi)}
                        className="m3-card--interactive"
                        style={{
                          borderLeft: `5px solid ${matkul?.warna || 'var(--md-sys-color-primary)'}`,
                          padding: '12px 14px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <span className="typescale-label-medium tabular" style={{ fontWeight: 700 }}>
                              {sesi.jamMulai} – {sesi.jamSelesai}
                            </span>
                            <h4 className="typescale-title-medium" style={{ margin: '2px 0 0 0' }}>
                              {matkul?.nama || 'Mata Kuliah'}
                            </h4>
                          </div>

                          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                            {sesi.ruang && (
                              <span className="typescale-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                                R.{sesi.ruang}
                              </span>
                            )}
                            {adaBentrok && (
                              <StatusPill status="mendesak" icon="warning" label="Bentrok" />
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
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
