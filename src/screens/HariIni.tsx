import { useState, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { getISODay, format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { Screen, Section, SkeletonCard, Button, IconButton, Icon, BarisKosong } from '../ui/index.js';
import {
  useDaftarMatkul,
  useSemesterAktif,
  useSesiSemester,
  useTugasMendesak,
  type MataKuliah,
} from '../data/repo/index.js';
import { parseWaktuKeMenit, cariSesiAktifHariIni, cariSesiBerikutnya } from '../features/jadwal/sesiHelpers.js';
import { BarisSesi, type StatusSesi } from '../features/jadwal/BarisSesi.js';
import { KartuFokusKelas } from '../features/jadwal/KartuFokusKelas.js';
import { KartuTugas } from '../features/tugas/KartuTugas.js';
import { useQuickAddStore } from '../features/quick-add/useQuickAddStore.js';
import { useTugasDetailStore } from '../features/tugas/useTugasDetailStore.js';
import { toggleSelesaiTugas, hapusTugasDenganUrungkan } from '../features/tugas/aksiTugas.js';
import { apakahTerlambat } from '../lib/tanggal.js';
import { haptic } from '../lib/haptic.js';

function sapaan(jam: number): string {
  if (jam >= 4 && jam < 11) return 'Selamat pagi';
  if (jam >= 11 && jam < 15) return 'Selamat siang';
  if (jam >= 15 && jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Satu bagian bilah ringkasan (kelas / tugas) yang bisa diketuk. */
function BagianRingkasan({
  icon,
  label,
  onClick,
  children,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="m3-card--interactive"
      style={{
        flex: 1,
        minWidth: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        minHeight: '48px',
        padding: '10px 12px',
        border: 'none',
        background: 'transparent',
        color: 'var(--md-sys-color-on-surface)',
        fontFamily: 'var(--md-ref-typeface-plain)',
        cursor: 'pointer',
      }}
    >
      <Icon name={icon} size="18px" color="var(--md-sys-color-primary)" style={{ flexShrink: 0 }} />
      <span className="typescale-body-medium" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {children}
      </span>
    </button>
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
  const catatTugas = (matkulId?: number) => {
    haptic('light');
    openQuickAdd(matkulId);
  };

  /* ----------------------- Kartu kelas (fokus) ----------------------- */
  let fokus: ReactNode = null;
  if (infoAktif && matkulAktif) {
    // Kelas berikutnya hari ini setelah kelas yang sedang berjalan
    const berikutHariIni = sesiHariIni.find(
      (s) => s.id !== infoAktif.sesi.id && parseWaktuKeMenit(s.jamMulai) >= parseWaktuKeMenit(infoAktif.sesi.jamMulai) && parseWaktuKeMenit(s.jamMulai) > menitSekarang
    );
    fokus = (
      <KartuFokusKelas
        mode={infoAktif.status === 'baru_selesai' ? 'baru_selesai' : 'berlangsung'}
        sesi={infoAktif.sesi}
        matkul={matkulAktif}
        sekarang={sekarang}
        tugasMatkul={tugasAktif.filter((t) => t.matkulId === matkulAktif.id)}
        setelahIni={berikutHariIni ? { sesi: berikutHariIni, matkul: matkulById.get(berikutHariIni.matkulId) } : undefined}
        onBuka={() => pergi(`/matkul/${matkulAktif.id}`)}
        onCatatTugas={() => catatTugas(matkulAktif.id)}
      />
    );
  } else if (infoBerikutnya && matkulBerikutnya) {
    fokus = (
      <KartuFokusKelas
        mode="berikutnya"
        sesi={infoBerikutnya.sesi}
        matkul={matkulBerikutnya}
        sekarang={sekarang}
        mulaiMs={infoBerikutnya.tanggalMs}
        hariSama={infoBerikutnya.hariSama}
        tugasMatkul={tugasAktif.filter((t) => t.matkulId === matkulBerikutnya.id)}
        onBuka={() => pergi(`/matkul/${matkulBerikutnya.id}`)}
        onCatatTugas={() => catatTugas(matkulBerikutnya.id)}
      />
    );
  }

  return (
    <Screen size="normal">
      {/* Kepala */}
      <header style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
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
          {/* Kelas berjalan / berikutnya + ringkasan kecil di bawahnya */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {fokus}
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
                backgroundColor: 'var(--md-sys-color-surface-container-low)',
                overflow: 'hidden',
              }}
            >
              <BagianRingkasan
                icon="event"
                label={`${sesiHariIni.length} kelas hari ini, ${sisaKelas} belum dimulai. Buka jadwal.`}
                onClick={() => pergi('/jadwal')}
              >
                {sesiHariIni.length === 0 ? (
                  'Tidak ada kelas'
                ) : sisaKelas > 0 ? (
                  <>
                    <strong className="tabular">{sisaKelas}</strong> kelas lagi
                  </>
                ) : (
                  'Kelas selesai'
                )}
              </BagianRingkasan>
              <span aria-hidden="true" style={{ width: '1px', margin: '12px 0', backgroundColor: 'var(--md-sys-color-outline-variant)' }} />
              <BagianRingkasan
                icon="assignment"
                label={`${tugasAktif.length} tugas aktif, ${jumlahTerlambat} terlambat. Buka daftar tugas.`}
                onClick={() => pergi('/tugas')}
              >
                {tugasAktif.length === 0 ? (
                  'Tidak ada tugas'
                ) : jumlahTerlambat > 0 ? (
                  <>
                    <strong className="tabular">{tugasAktif.length}</strong> tugas
                    <span style={{ color: 'var(--md-sys-color-error)', fontWeight: 700 }}> · {jumlahTerlambat} telat</span>
                  </>
                ) : (
                  <>
                    <strong className="tabular">{tugasAktif.length}</strong> tugas aktif
                  </>
                )}
              </BagianRingkasan>
            </div>
          </div>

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
