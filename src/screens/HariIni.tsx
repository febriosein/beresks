import { useState, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { getISODay, format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { Screen, Section, SkeletonCard, Button, IconButton, Icon } from '../ui/index.js';
import {
  useDaftarMatkul,
  useSemesterAktif,
  useSesiSemester,
  useTugasMendesak,
  type MataKuliah,
} from '../data/repo/index.js';
import { parseWaktuKeMenit, cariSesiAktifHariIni, cariSesiBerikutnya } from '../features/jadwal/sesiHelpers.js';
import { BarisSesi, type StatusSesi } from '../features/jadwal/BarisSesi.js';
import { KartuTugas } from '../features/tugas/KartuTugas.js';
import { DaftarDosen } from '../features/matkul/DaftarDosen.js';
import { useQuickAddStore } from '../features/quick-add/useQuickAddStore.js';
import { useTugasDetailStore } from '../features/tugas/useTugasDetailStore.js';
import { toggleSelesaiTugas, hapusTugasDenganUrungkan } from '../features/tugas/aksiTugas.js';
import { formatHitungMundur, getNamaHari, apakahTerlambat } from '../lib/tanggal.js';
import { haptic } from '../lib/haptic.js';

function sapaan(jam: number): string {
  if (jam >= 4 && jam < 11) return 'Selamat pagi';
  if (jam >= 11 && jam < 15) return 'Selamat siang';
  if (jam >= 15 && jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Kotak ringkasan angka yang bisa diketuk. */
function TileRingkasan({
  icon,
  angka,
  label,
  keterangan,
  bahaya,
  onClick,
}: {
  icon: string;
  angka: number;
  label: string;
  keterangan: string;
  bahaya?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="m3-card m3-card--interactive"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        padding: '14px',
        textAlign: 'left',
        border: 'none',
        borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
        backgroundColor: 'var(--md-sys-color-surface-container-low)',
        color: 'var(--md-sys-color-on-surface)',
        fontFamily: 'var(--md-ref-typeface-plain)',
        cursor: 'pointer',
        minWidth: 0,
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Icon name={icon} size="20px" color="var(--md-sys-color-primary)" />
        <span className="typescale-headline-small tabular" style={{ fontWeight: 800, lineHeight: 1 }}>
          {angka}
        </span>
      </span>
      <span className="typescale-label-large" style={{ fontWeight: 600, marginTop: '6px' }}>
        {label}
      </span>
      <span
        className="typescale-body-small"
        style={{
          color: bahaya ? 'var(--md-sys-color-error)' : 'var(--md-sys-color-on-surface-variant)',
          fontWeight: bahaya ? 700 : 400,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {keterangan}
      </span>
    </button>
  );
}

/** Baris kosong yang ringkas (pengganti kartu kosong besar). */
function BarisKosong({ icon, children }: { icon: string; children: ReactNode }) {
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
      <Icon name={icon} size="22px" color="var(--md-sys-color-primary)" />
      <span>{children}</span>
    </div>
  );
}

export function HariIni() {
  const navigate = useNavigate();
  const reduceMotion = !!useReducedMotion();
  const semesterAktif = useSemesterAktif();
  const daftarMatkulRaw = useDaftarMatkul(semesterAktif?.id);
  const daftarMatkul = useMemo(() => daftarMatkulRaw || [], [daftarMatkulRaw]);
  // Hanya sesi & tugas semester aktif
  const sesiRaw = useSesiSemester();
  const semuaSesi = useMemo(() => sesiRaw || [], [sesiRaw]);
  const tugasAktifRaw = useTugasMendesak(99);
  const tugasAktif = useMemo(() => tugasAktifRaw || [], [tugasAktifRaw]);

  const openQuickAdd = useQuickAddStore((s) => s.openQuickAdd);
  const bukaDetailTugas = useTugasDetailStore((s) => s.bukaDetail);

  // Jam berjalan (per 30 dtk + saat aplikasi dibuka kembali)
  const [sekarang, setSekarang] = useState(() => new Date());
  useEffect(() => {
    const sinkron = () => setSekarang(new Date());
    const timer = setInterval(sinkron, 30000);
    const saatTerlihat = () => document.visibilityState === 'visible' && sinkron();
    document.addEventListener('visibilitychange', saatTerlihat);
    window.addEventListener('focus', sinkron);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', saatTerlihat);
      window.removeEventListener('focus', sinkron);
    };
  }, []);

  const matkulById = useMemo(() => new Map(daftarMatkul.map((m) => [m.id!, m] as const)), [daftarMatkul]);
  const hariIniIso = getISODay(sekarang);
  const menitSekarang = sekarang.getHours() * 60 + sekarang.getMinutes();

  const sesiHariIni = useMemo(
    () =>
      semuaSesi
        .filter((s) => s.hari === hariIniIso)
        .sort((a, b) => parseWaktuKeMenit(a.jamMulai) - parseWaktuKeMenit(b.jamMulai)),
    [semuaSesi, hariIniIso]
  );

  const statusSesi = (jamMulai: string, jamSelesai: string): { status: StatusSesi; progres?: number } => {
    const mulai = parseWaktuKeMenit(jamMulai);
    const selesai = parseWaktuKeMenit(jamSelesai);
    if (menitSekarang >= selesai) return { status: 'selesai' };
    if (menitSekarang >= mulai) return { status: 'berlangsung', progres: ((menitSekarang - mulai) / Math.max(1, selesai - mulai)) * 100 };
    return { status: 'mendatang' };
  };

  const infoAktif = cariSesiAktifHariIni(semuaSesi, sekarang);
  const matkulAktif = infoAktif ? matkulById.get(infoAktif.sesi.matkulId) : undefined;
  const infoBerikutnya = cariSesiBerikutnya(semuaSesi, sekarang);
  const matkulBerikutnya = infoBerikutnya ? matkulById.get(infoBerikutnya.sesi.matkulId) : undefined;

  const sisaKelas = sesiHariIni.filter((s) => parseWaktuKeMenit(s.jamMulai) > menitSekarang).length;
  const jumlahTerlambat = tugasAktif.filter((t) => apakahTerlambat(t.tenggat, t.status)).length;
  const tugasTerdekat = tugasAktif.slice(0, 5);
  const isLoading = sesiRaw === undefined || daftarMatkulRaw === undefined || tugasAktifRaw === undefined;

  const pergi = (jalur: string) => {
    haptic('light');
    navigate(jalur);
  };

  /* --------------------------- Kartu fokus --------------------------- */
  let fokus: ReactNode = null;
  if (infoAktif && matkulAktif) {
    const { sesi } = infoAktif;
    const baruSelesai = infoAktif.status === 'baru_selesai';
    const { progres } = statusSesi(sesi.jamMulai, sesi.jamSelesai);
    const sisaMenit = Math.max(0, parseWaktuKeMenit(sesi.jamSelesai) - menitSekarang);

    fokus = (
      <section
        aria-label={baruSelesai ? 'Kelas yang baru selesai' : 'Kelas yang sedang berlangsung'}
        style={{
          padding: '16px',
          borderRadius: 'var(--md-sys-shape-corner-extra-large, 28px)',
          backgroundColor: baruSelesai ? 'var(--md-sys-color-surface-container-high)' : 'var(--md-sys-color-primary-container)',
          color: baruSelesai ? 'var(--md-sys-color-on-surface)' : 'var(--md-sys-color-on-primary-container)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span className="typescale-label-medium" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
            {!baruSelesai && (
              <span
                aria-hidden="true"
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'currentColor',
                  animation: 'bs-skeleton-pulse 1.2s infinite',
                }}
              />
            )}
            {baruSelesai ? 'Baru selesai' : 'Sedang berlangsung'}
          </span>
          <span className="typescale-label-medium tabular" style={{ fontWeight: 700 }}>
            {baruSelesai ? `${sesi.jamMulai}–${sesi.jamSelesai}` : `Sisa ${sisaMenit} menit`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => pergi(`/matkul/${matkulAktif.id}`)}
          style={{ all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '6px' }}
        >
          <span className="typescale-title-large" style={{ fontWeight: 800, lineHeight: 1.25 }}>
            {matkulAktif.nama}
          </span>
          <span className="typescale-body-medium" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', opacity: 0.9 }}>
            <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Icon name="schedule" size="16px" />
              {sesi.jamMulai}–{sesi.jamSelesai}
            </span>
            {sesi.ruang && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Icon name="meeting_room" size="16px" />
                {sesi.ruang}
              </span>
            )}
          </span>
          <DaftarDosen dosen={matkulAktif.dosen} warna="inherit" style={{ opacity: 0.9 }} />
        </button>

        {!baruSelesai && progres !== undefined && (
          <div
            role="progressbar"
            aria-label="Progres kelas"
            aria-valuenow={Math.round(progres)}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{ height: '6px', borderRadius: '9999px', backgroundColor: 'color-mix(in srgb, currentColor 15%, transparent)', overflow: 'hidden' }}
          >
            <div style={{ width: `${progres}%`, height: '100%', borderRadius: 'inherit', backgroundColor: 'var(--md-sys-color-primary)', transition: 'width 300ms ease' }} />
          </div>
        )}

        <Button
          variant={baruSelesai ? 'outlined' : 'filled'}
          icon="add_task"
          onClick={() => {
            haptic('light');
            openQuickAdd(matkulAktif.id);
          }}
          style={{ width: '100%' }}
        >
          Catat tugas dari kelas ini
        </Button>
      </section>
    );
  } else if (infoBerikutnya && matkulBerikutnya) {
    const { sesi } = infoBerikutnya;
    fokus = (
      <button
        type="button"
        onClick={() => pergi(`/matkul/${matkulBerikutnya.id}`)}
        className="m3-card m3-card--interactive"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          width: '100%',
          padding: '14px 16px',
          textAlign: 'left',
          border: '1px solid var(--md-sys-color-outline-variant)',
          borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
          backgroundColor: 'transparent',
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
            backgroundColor: matkulBerikutnya.warna,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="event_upcoming" size="22px" color="#ffffff" />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="typescale-label-medium" style={{ display: 'block', color: 'var(--md-sys-color-primary)', fontWeight: 700 }}>
            Berikutnya · {formatHitungMundur(infoBerikutnya.tanggalMs)}
          </span>
          <span className="typescale-body-large" style={{ display: 'block', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {matkulBerikutnya.nama}
          </span>
          <span className="typescale-body-small tabular" style={{ display: 'block', color: 'var(--md-sys-color-on-surface-variant)' }}>
            {infoBerikutnya.hariSama ? 'Hari ini' : getNamaHari(sesi.hari)}, {sesi.jamMulai}–{sesi.jamSelesai}
            {sesi.ruang ? ` · ${sesi.ruang}` : ''}
          </span>
        </span>
        <Icon name="chevron_right" size="20px" color="var(--md-sys-color-outline)" />
      </button>
    );
  }

  return (
    <Screen size="normal">
      {/* Kepala */}
      <header style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '20px' }}>
        <div>
          <div className="typescale-label-large" style={{ color: 'var(--md-sys-color-primary)', fontWeight: 700 }}>
            {format(sekarang, 'EEEE, d MMMM', { locale: localeId })}
          </div>
          <h1 className="typescale-headline-small" style={{ margin: '2px 0 0', fontWeight: 800 }}>
            {sapaan(sekarang.getHours())}
          </h1>
        </div>
        <IconButton icon="settings" ariaLabel="Pengaturan" onClick={() => pergi('/pengaturan')} />
      </header>

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Ringkasan */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <TileRingkasan
              icon="event"
              angka={sesiHariIni.length}
              label="kelas hari ini"
              keterangan={
                sesiHariIni.length === 0 ? 'bebas kelas' : sisaKelas > 0 ? `${sisaKelas} belum dimulai` : 'semua sudah selesai'
              }
              onClick={() => pergi('/jadwal')}
            />
            <TileRingkasan
              icon="assignment"
              angka={tugasAktif.length}
              label="tugas aktif"
              keterangan={jumlahTerlambat > 0 ? `${jumlahTerlambat} terlambat` : 'tidak ada yang terlambat'}
              bahaya={jumlahTerlambat > 0}
              onClick={() => pergi('/tugas')}
            />
          </div>

          {fokus}

          {/* Jadwal hari ini */}
          <Section
            title="Jadwal hari ini"
            style={{ marginBottom: 0 }}
            trailing={
              <Button variant="text" onClick={() => pergi('/jadwal')}>
                Semua jadwal
              </Button>
            }
          >
            {sesiHariIni.length === 0 ? (
              <BarisKosong icon="free_cancellation">Tidak ada kelas hari ini. Waktunya mencicil tugas.</BarisKosong>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {sesiHariIni.map((sesi) => {
                  const { status, progres } = statusSesi(sesi.jamMulai, sesi.jamSelesai);
                  const matkul: MataKuliah | undefined = matkulById.get(sesi.matkulId);
                  return (
                    <BarisSesi
                      key={sesi.id}
                      sesi={sesi}
                      matkul={matkul}
                      status={status}
                      progres={progres}
                      onClick={() => pergi(`/matkul/${sesi.matkulId}`)}
                    />
                  );
                })}
              </div>
            )}
          </Section>

          {/* Tugas terdekat */}
          <Section
            title="Tugas terdekat"
            style={{ marginBottom: 0 }}
            trailing={
              <Button variant="text" onClick={() => pergi('/tugas')}>
                Lihat semua
              </Button>
            }
          >
            {tugasTerdekat.length === 0 ? (
              <BarisKosong icon="task_alt">Semua tugas beres. Mantap!</BarisKosong>
            ) : (
              <div>
                <AnimatePresence initial={false}>
                  {tugasTerdekat.map((t) => (
                    <KartuTugas
                      key={t.id}
                      tugas={t}
                      matkul={matkulById.get(t.matkulId)}
                      onBuka={(tugas) => {
                        haptic('light');
                        bukaDetailTugas(tugas.id!);
                      }}
                      onToggleSelesai={toggleSelesaiTugas}
                      onHapus={hapusTugasDenganUrungkan}
                      reduceMotion={reduceMotion}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </Section>
        </div>
      )}
    </Screen>
  );
}

export default HariIni;
