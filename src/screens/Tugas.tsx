import { useState, useMemo, useRef } from 'react';
import type { MouseEvent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { isToday, isThisWeek } from 'date-fns';
import {
  Screen,
  ScreenHeader,
  Section,
  EmptyState,
  SkeletonCard,
  StatusPill,
  SegmentedButton,
  ChipSet,
  FilterChip,
  Icon,
  showSnackbar,
  type StatusPillType,
} from '../ui/index.js';
import {
  useDaftarTugas,
  useDaftarMatkul,
  useSemesterAktif,
  ubahStatusTugas,
  hapusTugas,
  tambahTugas,
  type Tugas as TugasType,
  type MataKuliah as MataKuliahType,
} from '../data/repo/index.js';
import { useQuickAddStore } from '../features/quick-add/useQuickAddStore.js';
import { TugasDetailSheet } from '../features/tugas/TugasDetailSheet.js';
import { formatTenggat, apakahTerlambat, apakahMendesak } from '../lib/tanggal.js';
import { haptic } from '../lib/haptic.js';

/** Jarak geser (px) yang memicu aksi selesai/hapus */
const AMBANG_GESER = 80;

/** Tenggat terdekat dulu, tanpa tenggat paling akhir; bila sama, tugas penting didahulukan. */
function urutkanTugasAktif(a: TugasType, b: TugasType): number {
  if (a.tenggat !== b.tenggat) {
    if (a.tenggat === null) return 1;
    if (b.tenggat === null) return -1;
    return a.tenggat - b.tenggat;
  }
  if (a.prioritas !== b.prioritas) return a.prioritas ? -1 : 1;
  return b.dibuatPada - a.dibuatPada;
}

/** Yang terakhir diselesaikan tampil paling atas. */
function urutkanTugasSelesai(a: TugasType, b: TugasType): number {
  return (b.selesaiPada ?? b.dibuatPada) - (a.selesaiPada ?? a.dibuatPada);
}

function statusTenggat(tugas: TugasType): StatusPillType {
  if (tugas.status === 'selesai') return 'selesai';
  if (apakahTerlambat(tugas.tenggat, tugas.status)) return 'terlambat';
  if (apakahMendesak(tugas.tenggat, tugas.status)) return 'mendesak';
  return 'netral';
}

interface ItemTugasProps {
  tugas: TugasType;
  matkul?: MataKuliahType;
  onBuka: (tugas: TugasType) => void;
  onToggleSelesai: (tugas: TugasType) => void;
  onHapus: (tugas: TugasType) => void;
  reduceMotion: boolean;
}

function ItemTugas({ tugas, matkul, onBuka, onToggleSelesai, onHapus, reduceMotion }: ItemTugasProps) {
  const isSelesai = tugas.status === 'selesai';
  const [dragOffset, setDragOffset] = useState(0);
  const sedangDigeser = useRef(false);
  const lewatAmbang = useRef(false);

  const warnaMatkul = matkul?.warna || 'var(--md-sys-color-primary)';
  const ringkasanCatatan = tugas.catatan
    ?.split('\n')
    .map((baris) => baris.trim())
    .find(Boolean);
  const geserKanan = dragOffset > 0;
  const geserKiri = dragOffset < 0;

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={
        reduceMotion
          ? { opacity: 0, transition: { duration: 0.1 } }
          : { opacity: 0, height: 0, transition: { duration: 0.22, ease: [0.2, 0, 0, 1] } }
      }
      style={{ overflow: 'hidden' }}
    >
      <div style={{ paddingBottom: '8px' }}>
        <div
          style={{
            position: 'relative',
            borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
            overflow: 'hidden',
            backgroundColor: geserKanan
              ? 'var(--kk-status-selesai-container)'
              : geserKiri
              ? 'var(--kk-status-terlambat-container)'
              : 'transparent',
            transition: 'background-color var(--bs-dur-short, 150ms) ease',
          }}
        >
          {/* Label aksi di balik kartu saat digeser */}
          {dragOffset !== 0 && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: geserKanan ? 'flex-start' : 'flex-end',
                gap: '8px',
                padding: '0 20px',
                color: geserKanan
                  ? 'var(--kk-status-on-selesai-container)'
                  : 'var(--kk-status-on-terlambat-container)',
                opacity: Math.min(1, Math.abs(dragOffset) / 40),
                fontWeight: 700,
                fontSize: '13px',
                pointerEvents: 'none',
              }}
            >
              <Icon
                name={geserKanan ? (isSelesai ? 'restart_alt' : 'check_circle') : 'delete'}
                size="22px"
                color={geserKanan ? 'var(--kk-status-selesai)' : 'var(--kk-status-terlambat)'}
              />
              <span>{geserKanan ? (isSelesai ? 'Buka lagi' : 'Selesai') : 'Hapus'}</span>
            </div>
          )}

          {/* Kartu yang bisa digeser */}
          <motion.div
            drag={reduceMotion ? false : 'x'}
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.4}
            whileTap={reduceMotion ? undefined : { scale: 0.985 }}
            onDragStart={() => {
              sedangDigeser.current = true;
              lewatAmbang.current = false;
            }}
            onDrag={(_e, info) => {
              setDragOffset(info.offset.x);
              const lewat = Math.abs(info.offset.x) > AMBANG_GESER;
              if (lewat !== lewatAmbang.current) {
                lewatAmbang.current = lewat;
                if (lewat) haptic('medium');
              }
            }}
            onDragEnd={(_e, info) => {
              setDragOffset(0);
              // Cegah klik setelah geser ikut membuka pratinjau
              setTimeout(() => {
                sedangDigeser.current = false;
              }, 0);
              if (info.offset.x > AMBANG_GESER) {
                haptic('success');
                onToggleSelesai(tugas);
              } else if (info.offset.x < -AMBANG_GESER) {
                haptic('warning');
                onHapus(tugas);
              }
            }}
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-start',
              backgroundColor: isSelesai
                ? 'var(--md-sys-color-surface-container-low)'
                : 'var(--md-sys-color-surface-container)',
              borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
              touchAction: 'pan-y',
            }}
          >
            {/* Tombol centang (target sentuh 48px) */}
            <motion.button
              type="button"
              aria-label={isSelesai ? `Tandai "${tugas.judul}" belum selesai` : `Tandai "${tugas.judul}" selesai`}
              aria-pressed={isSelesai}
              whileTap={reduceMotion ? undefined : { scale: 0.8 }}
              onClick={(e) => {
                e.stopPropagation();
                haptic('success');
                onToggleSelesai(tugas);
              }}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '12px 4px 12px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '48px',
                minHeight: '48px',
                flexShrink: 0,
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Icon
                name={isSelesai ? 'check_circle' : 'radio_button_unchecked'}
                color={isSelesai ? 'var(--kk-status-selesai)' : 'var(--md-sys-color-outline)'}
                size="24px"
              />
            </motion.button>

            {/* Area ketuk: membuka pratinjau lengkap */}
            <button
              type="button"
              className="bs-tugas-buka"
              aria-haspopup="dialog"
              onClick={() => {
                if (!sedangDigeser.current) onBuka(tugas);
              }}
              style={{ padding: '12px 12px 12px 6px' }}
            >
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span
                  className="typescale-body-large"
                  style={{
                    fontWeight: 600,
                    lineHeight: '24px',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    overflowWrap: 'anywhere',
                    textDecoration: isSelesai ? 'line-through' : 'none',
                    color: isSelesai
                      ? 'var(--md-sys-color-on-surface-variant)'
                      : 'var(--md-sys-color-on-surface)',
                  }}
                >
                  {tugas.prioritas && (
                    <Icon
                      name="flag"
                      size="16px"
                      color="var(--md-sys-color-error)"
                      style={{ marginRight: '4px', verticalAlign: '-2px' }}
                    />
                  )}
                  {tugas.judul}
                </span>

                {ringkasanCatatan && (
                  <span
                    className="typescale-body-medium"
                    style={{
                      color: 'var(--md-sys-color-on-surface-variant)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {ringkasanCatatan}
                  </span>
                )}

                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '6px 10px',
                    marginTop: '2px',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      minWidth: 0,
                      maxWidth: '100%',
                      fontSize: 'var(--md-sys-typescale-label-medium-size, 12px)',
                      fontWeight: 700,
                      color: 'var(--md-sys-color-on-surface-variant)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: warnaMatkul,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {matkul?.nama || 'Mata Kuliah'}
                    </span>
                  </span>

                  {tugas.tenggat !== null && (
                    <StatusPill status={statusTenggat(tugas)} label={formatTenggat(tugas.tenggat)} />
                  )}
                </span>
              </span>

              <Icon
                name="chevron_right"
                size="20px"
                color="var(--md-sys-color-outline)"
                style={{ alignSelf: 'center', flexShrink: 0 }}
              />
            </button>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

export function Tugas() {
  const semesterAktif = useSemesterAktif();
  const daftarMatkulRaw = useDaftarMatkul(semesterAktif?.id);
  const daftarMatkul = useMemo(() => daftarMatkulRaw || [], [daftarMatkulRaw]);
  const daftarTugas = useDaftarTugas();
  const { openEditTugas, openQuickAdd } = useQuickAddStore();
  const reduceMotion = !!useReducedMotion();

  const [tabStatus, setTabStatus] = useState<'aktif' | 'selesai'>('aktif');
  const [filterMatkulId, setFilterMatkulId] = useState<number | null>(null);

  // Pratinjau detail tugas
  const [idDipilih, setIdDipilih] = useState<number | null>(null);
  const [detailTerbuka, setDetailTerbuka] = useState(false);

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

  // Handler Status
  const handleToggleSelesai = async (tugas: TugasType) => {
    const statusBaru = tugas.status === 'selesai' ? 'belum' : 'selesai';
    await ubahStatusTugas(tugas.id!, statusBaru);

    showSnackbar({
      message: statusBaru === 'selesai' ? 'Tugas diselesaikan 🎉' : 'Tugas dikembalikan ke aktif',
      actionLabel: 'Urungkan',
      duration: 5000,
      onAction: async () => {
        await ubahStatusTugas(tugas.id!, tugas.status);
      },
    });
  };

  // Handler Hapus
  const handleHapus = async (tugas: TugasType) => {
    await hapusTugas(tugas.id!);

    showSnackbar({
      message: 'Tugas dihapus',
      actionLabel: 'Urungkan',
      duration: 6000,
      onAction: async () => {
        await tambahTugas({
          matkulId: tugas.matkulId,
          judul: tugas.judul,
          catatan: tugas.catatan,
          prioritas: tugas.prioritas,
          tenggat: tugas.tenggat,
          status: tugas.status,
        });
      },
    });
  };

  const bukaDetail = (tugas: TugasType) => {
    haptic('light');
    setIdDipilih(tugas.id!);
    setDetailTerbuka(true);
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
          <ItemTugas
            key={t.id}
            tugas={t}
            matkul={matkulById.get(t.matkulId)}
            onBuka={bukaDetail}
            onToggleSelesai={handleToggleSelesai}
            onHapus={handleHapus}
            reduceMotion={reduceMotion}
          />
        ))}
      </AnimatePresence>
    </div>
  );

  const tugasDipilih = idDipilih !== null ? semuaTugas.find((t) => t.id === idDipilih) : undefined;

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

      <TugasDetailSheet
        open={detailTerbuka && !!tugasDipilih}
        onOpenChange={setDetailTerbuka}
        tugas={tugasDipilih}
        matkul={tugasDipilih ? matkulById.get(tugasDipilih.matkulId) : undefined}
        onToggleSelesai={(t) => {
          haptic('success');
          setDetailTerbuka(false);
          handleToggleSelesai(t);
        }}
        onUbah={(t) => {
          setDetailTerbuka(false);
          // Tunggu lembar detail selesai menutup sebelum membuka form ubah
          window.setTimeout(() => openEditTugas(t), 300);
        }}
        onHapus={(t) => {
          haptic('warning');
          setDetailTerbuka(false);
          handleHapus(t);
        }}
      />
    </Screen>
  );
}

export default Tugas;
