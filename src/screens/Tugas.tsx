import { useState, useMemo } from 'react';
import type { MouseEvent } from 'react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { isToday, isThisWeek } from 'date-fns';
import {
  Screen,
  ScreenHeader,
  Section,
  EmptyState,
  SkeletonCard,
  SegmentedButton,
  ChipSet,
  FilterChip,
  Icon,
} from '../ui/index.js';
import {
  useTugasSemester,
  useDaftarMatkul,
  useSemesterAktif,
  type Tugas as TugasType,
} from '../data/repo/index.js';
import { useQuickAddStore } from '../features/quick-add/useQuickAddStore.js';
import { useTugasDetailStore } from '../features/tugas/useTugasDetailStore.js';
import { toggleSelesaiTugas, hapusTugasDenganUrungkan } from '../features/tugas/aksiTugas.js';
import { apakahTerlambat } from '../lib/tanggal.js';
import { haptic } from '../lib/haptic.js';
import { KartuTugas } from '../features/tugas/KartuTugas.js';
import { urutkanTugasAktif, urutkanTugasSelesai } from '../features/tugas/urutanTugas.js';

export function Tugas() {
  const semesterAktif = useSemesterAktif();
  const daftarMatkulRaw = useDaftarMatkul(semesterAktif?.id);
  const daftarMatkul = useMemo(() => daftarMatkulRaw || [], [daftarMatkulRaw]);
  // Hanya tugas milik mata kuliah semester aktif
  const daftarTugas = useTugasSemester();
  const openQuickAdd = useQuickAddStore((s) => s.openQuickAdd);
  const bukaDetailTugas = useTugasDetailStore((s) => s.bukaDetail);
  const reduceMotion = !!useReducedMotion();

  const [tabStatus, setTabStatus] = useState<'aktif' | 'selesai'>('aktif');
  const [filterMatkulId, setFilterMatkulId] = useState<number | null>(null);

  // Coachmark petunjuk gestur
  const [showSwipeHint, setShowSwipeHint] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !localStorage.getItem('beresks_swipe_hint_dismissed');
  });

  const dismissSwipeHint = () => {
    setShowSwipeHint(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('beresks_swipe_hint_dismissed', 'true');
    }
  };

  const matkulById = useMemo(
    () => new Map(daftarMatkul.map((m) => [m.id!, m] as const)),
    [daftarMatkul]
  );

  const bukaDetail = (tugas: TugasType) => {
    haptic('light');
    bukaDetailTugas(tugas.id!);
  };

  const pilihFilter = (matkulId: number | null, e: MouseEvent<HTMLElement>) => {
    // Cegah chip mengubah status pilihannya sendiri; status dikendalikan oleh React
    e.preventDefault();
    haptic('selection');
    setFilterMatkulId(matkulId);
    e.currentTarget.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  };

  // Data
  const semuaTugas = daftarTugas || [];
  const cocokTab = (t: TugasType) => (tabStatus === 'aktif' ? t.status !== 'selesai' : t.status === 'selesai');

  // Chip hanya untuk mata kuliah yang punya tugas di tab ini (plus yang sedang dipilih)
  const matkulPunyaTugas = new Set(semuaTugas.filter(cocokTab).map((t) => t.matkulId));
  const matkulFilter = daftarMatkul.filter((m) => matkulPunyaTugas.has(m.id!) || m.id === filterMatkulId);

  const totalAktif = semuaTugas.filter((t) => t.status !== 'selesai').length;
  const tugasTerfilterMatkul = filterMatkulId
    ? semuaTugas.filter((t) => t.matkulId === filterMatkulId)
    : semuaTugas;
  const tugasAktif = tugasTerfilterMatkul.filter((t) => t.status !== 'selesai').sort(urutkanTugasAktif);
  const tugasSelesai = tugasTerfilterMatkul.filter((t) => t.status === 'selesai').sort(urutkanTugasSelesai);

  // Pengelompokan tugas aktif: Terlambat, Hari Ini, Minggu Ini, Nanti
  const kelompok = { terlambat: [] as TugasType[], hariIni: [] as TugasType[], mingguIni: [] as TugasType[], nanti: [] as TugasType[] };
  for (const t of tugasAktif) {
    if (apakahTerlambat(t.tenggat, t.status)) {
      kelompok.terlambat.push(t);
    } else if (t.tenggat && isToday(new Date(t.tenggat))) {
      kelompok.hariIni.push(t);
    } else if (t.tenggat && isThisWeek(new Date(t.tenggat), { weekStartsOn: 1 })) {
      kelompok.mingguIni.push(t);
    } else {
      kelompok.nanti.push(t);
    }
  }

  const grupAktif = [
    { kunci: 'terlambat', judul: 'Terlambat', daftar: kelompok.terlambat, warna: 'var(--kk-status-terlambat)' },
    { kunci: 'hari-ini', judul: 'Hari Ini', daftar: kelompok.hariIni, warna: 'var(--md-sys-color-primary)' },
    { kunci: 'minggu-ini', judul: 'Minggu Ini', daftar: kelompok.mingguIni, warna: 'var(--md-sys-color-on-surface-variant)' },
    { kunci: 'nanti', judul: 'Mendatang & Lainnya', daftar: kelompok.nanti, warna: 'var(--md-sys-color-on-surface-variant)' },
  ].filter((g) => g.daftar.length > 0);

  const renderDaftar = (daftar: TugasType[]) => (
    <div>
      <AnimatePresence initial={false}>
        {daftar.map((t) => (
          <KartuTugas
            key={t.id}
            tugas={t}
            matkul={matkulById.get(t.matkulId)}
            onBuka={bukaDetail}
            onToggleSelesai={toggleSelesaiTugas}
            onHapus={hapusTugasDenganUrungkan}
            reduceMotion={reduceMotion}
          />
        ))}
      </AnimatePresence>
    </div>
  );

  return (
    <Screen size="normal">
      <ScreenHeader
        title="Daftar Tugas"
        subtitle={totalAktif > 0 ? `${totalAktif} tugas perlu diselesaikan` : 'Semua tugas telah beres 🎉'}
      />

      {/* Tab status: Aktif vs Selesai */}
      <div style={{ marginBottom: '12px' }}>
        <SegmentedButton
          fullWidth
          segments={[
            { value: 'aktif', label: `Aktif (${tugasAktif.length})`, icon: 'pending_actions' },
            { value: 'selesai', label: `Selesai (${tugasSelesai.length})`, icon: 'task_alt' },
          ]}
          selected={tabStatus}
          onChange={(val) => {
            haptic('selection');
            setTabStatus(val as 'aktif' | 'selesai');
          }}
        />
      </div>

      {/* Filter mata kuliah: satu baris, geser horizontal */}
      {(matkulFilter.length > 1 || filterMatkulId !== null) && (
        <div
          className="bs-chip-scroll"
          style={{
            margin: '0 -16px 16px',
            padding: '4px 16px',
            overflowX: 'auto',
            maskImage: 'linear-gradient(to right, transparent, #000 16px, #000 calc(100% - 16px), transparent)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent, #000 16px, #000 calc(100% - 16px), transparent)',
          }}
        >
          <ChipSet style={{ flexWrap: 'nowrap', width: 'max-content' }}>
            <FilterChip
              label="Semua"
              selected={filterMatkulId === null}
              onClick={(e) => pilihFilter(null, e)}
            />
            {matkulFilter.map((m) => (
              <FilterChip
                key={m.id}
                label={m.nama}
                selected={filterMatkulId === m.id}
                onClick={(e) => pilihFilter(filterMatkulId === m.id ? null : m.id!, e)}
              />
            ))}
          </ChipSet>
        </div>
      )}

      {/* Petunjuk gestur (sekali tampil) */}
      {showSwipeHint && semuaTugas.length > 0 && (
        <div
          role="note"
          style={{
            marginBottom: '16px',
            padding: '10px 8px 10px 14px',
            backgroundColor: 'var(--md-sys-color-secondary-container)',
            color: 'var(--md-sys-color-on-secondary-container)',
            borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            fontSize: 'var(--md-sys-typescale-body-small-size)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Icon name="swipe" size="20px" />
            <span>Ketuk tugas untuk melihat detail. Geser kanan untuk selesai, geser kiri untuk hapus.</span>
          </div>
          <button
            type="button"
            aria-label="Tutup petunjuk"
            onClick={dismissSwipeHint}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'inherit',
              padding: '8px',
              display: 'flex',
              alignItems: 'center',
              flexShrink: 0,
            }}
          >
            <Icon name="close" size="18px" />
          </button>
        </div>
      )}

      {daftarTugas === undefined ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : tabStatus === 'aktif' ? (
        tugasAktif.length === 0 ? (
          <EmptyState
            icon="task_alt"
            title="Semua tugas beres!"
            description={
              filterMatkulId
                ? 'Tidak ada tugas aktif untuk mata kuliah ini.'
                : 'Tidak ada tugas tertunda saat ini. Nikmati waktu luangmu atau catat tugas baru.'
            }
            action={
              filterMatkulId
                ? { label: 'Tampilkan Semua Matkul', onClick: () => setFilterMatkulId(null), variant: 'outlined' }
                : { label: 'Catat Tugas Baru', icon: 'add_task', onClick: () => openQuickAdd() }
            }
          />
        ) : (
          grupAktif.map((grup) => (
            <Section
              key={grup.kunci}
              title={grup.judul}
              trailing={
                <span className="typescale-label-medium" style={{ color: grup.warna, fontWeight: 700 }}>
                  {grup.daftar.length} tugas
                </span>
              }
            >
              {renderDaftar(grup.daftar)}
            </Section>
          ))
        )
      ) : tugasSelesai.length === 0 ? (
        <EmptyState
          icon="checklist"
          title="Belum ada tugas selesai"
          description="Tugas yang telah kamu selesaikan akan tersimpan rapi di sini."
        />
      ) : (
        renderDaftar(tugasSelesai)
      )}
    </Screen>
  );
}

export default Tugas;
