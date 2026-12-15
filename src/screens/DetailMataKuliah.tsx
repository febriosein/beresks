import { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  Tabs,
  Card,
  Button,
  IconButton,
  Dialog,
  Icon,
  showSnackbar,
  useRegisterFab,
} from '../ui/index.js';
import {
  Screen,
  EmptyState,
  StatusPill,
} from '../ui/layout/index.js';
import {
  useMatkul,
  useDaftarSesi,
  useDaftarTugas,
  useSemuaSesi,
  useDaftarMatkul,
  ubahMatkul,
  hapusMatkul,
  tambahSesi,
  ubahSesi,
  hapusSesi,
  ubahStatusTugas,
  type SesiKelas,
  type Tugas,
  usePengaturan,
} from '../data/repo/index.js';
import { useQuickAddStore } from '../features/quick-add/useQuickAddStore.js';
import { useTugasDetailStore } from '../features/tugas/useTugasDetailStore.js';
import { hapusTugasDenganUrungkan } from '../features/tugas/aksiTugas.js';
import { FormMataKuliah } from '../features/matkul/FormMataKuliah.js';
import { gabungDosen, pisahDosen } from '../lib/dosen.js';
import { DaftarDosen } from '../features/matkul/DaftarDosen.js';
import { nilaiMatkulBaru, type NilaiMatkul } from '../features/matkul/nilaiMatkul.js';
import { FormSesi } from '../features/jadwal/FormSesi.js';
import {
  geserJam,
  errorJamSesi,
  type NilaiSesi,
} from '../features/jadwal/formSesiHelpers.js';
import { formatTenggat, apakahTerlambat, getNamaHari } from '../lib/tanggal.js';
import { haptic } from '../lib/haptic.js';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function DetailMataKuliah() {
  const { id } = useParams<{ id: string }>();
  const matkulId = Number(id);
  const navigate = useNavigate();

  const matkul = useMatkul(matkulId);
  const daftarSesi = useDaftarSesi(matkulId) || [];
  const daftarTugas = useDaftarTugas(matkulId) || [];
  const semuaSesi = useSemuaSesi() || [];
  const semuaMatkul = useDaftarMatkul() || [];
  const { menitPerSks } = usePengaturan();

  const openQuickAdd = useQuickAddStore((s) => s.openQuickAdd);
  const bukaDetailTugas = useTugasDetailStore((s) => s.bukaDetail);

  useRegisterFab({
    label: 'Tugas',
    icon: 'add_task',
    ariaLabel: 'Catat Tugas untuk Mata Kuliah Ini',
    onClick: () => {
      haptic('light');
      openQuickAdd(matkulId);
    },
  });

  const [activeTab, setActiveTab] = useState(0);

  // State Dialog Sesi
  const [dialogSesiOpen, setDialogSesiOpen] = useState(false);
  const [editSesiId, setEditSesiId] = useState<number | null>(null);
  const [nilaiSesi, setNilaiSesi] = useState<NilaiSesi>({
    matkulId: String(matkulId),
    hari: 1,
    jamMulai: '08:00',
    jamSelesai: '09:40',
    ruang: '',
    tipe: 'teori',
  });
  const [cobaSimpanSesi, setCobaSimpanSesi] = useState(false);

  // State Dialog Edit Matkul
  const [dialogEditMatkulOpen, setDialogEditMatkulOpen] = useState(false);
  const [nilaiMatkul, setNilaiMatkul] = useState<NilaiMatkul>(() => nilaiMatkulBaru(''));
  const [cobaSimpanMatkul, setCobaSimpanMatkul] = useState(false);

  // State Dialog Hapus Matkul
  const [dialogHapusOpen, setDialogHapusOpen] = useState(false);

  if (!matkul) {
    return (
      <Screen size="normal">
        <EmptyState
          icon="search_off"
          title="Mata kuliah tidak ditemukan"
          description="Mata kuliah ini mungkin telah dihapus atau tidak tersedia di database."
          action={{
            label: 'Kembali ke Daftar',
            icon: 'arrow_back',
            onClick: () => navigate('/matkul'),
          }}
        />
      </Screen>
    );
  }

  // Buka Dialog Tambah/Edit Sesi
  const bukaDialogSesi = (sesi?: SesiKelas) => {
    haptic('light');
    setCobaSimpanSesi(false);
    if (sesi) {
      setEditSesiId(sesi.id ?? null);
      setNilaiSesi({
        matkulId: String(matkulId),
        hari: sesi.hari,
        jamMulai: sesi.jamMulai,
        jamSelesai: sesi.jamSelesai,
        ruang: sesi.ruang || '',
        tipe: sesi.tipe,
      });
    } else {
      setEditSesiId(null);
      setNilaiSesi({
        matkulId: String(matkulId),
        hari: 1,
        jamMulai: '08:00',
        // Durasi bawaan mengikuti SKS (1 SKS = 50 menit)
        jamSelesai: geserJam('08:00', (matkul.sks || 2) * menitPerSks),
        ruang: matkul.ruangDefault || '',
        tipe: 'teori',
      });
    }
    setDialogSesiOpen(true);
  };

  const simpanSesi = async () => {
    if (errorJamSesi(nilaiSesi)) {
      haptic('error');
      setCobaSimpanSesi(true);
      return;
    }
    const data = {
      hari: nilaiSesi.hari,
      jamMulai: nilaiSesi.jamMulai,
      jamSelesai: nilaiSesi.jamSelesai,
      ruang: nilaiSesi.ruang.trim() || undefined,
      tipe: nilaiSesi.tipe,
    };
    try {
      if (editSesiId) {
        await ubahSesi(editSesiId, data);
        showSnackbar({ message: 'Sesi perkuliahan diperbarui' });
      } else {
        await tambahSesi({ matkulId, ...data });
        showSnackbar({ message: 'Sesi perkuliahan ditambahkan' });
      }
      haptic('success');
      setDialogSesiOpen(false);
    } catch (err) {
      console.error('Gagal menyimpan sesi:', err);
      haptic('error');
      showSnackbar({ message: 'Gagal menyimpan sesi perkuliahan' });
    }
  };

  const handleHapusSesi = async (sId: number) => {
    haptic('warning');
    await hapusSesi(sId);
    showSnackbar({ message: 'Sesi perkuliahan dihapus' });
  };

  // Buka Dialog Edit Matkul
  const bukaDialogEditMatkul = () => {
    haptic('light');
    setNilaiMatkul({
      nama: matkul.nama,
      kode: matkul.kode || '',
      sks: matkul.sks || 3,
      dosen: pisahDosen(matkul.dosen).length > 0 ? pisahDosen(matkul.dosen) : [''],
      ruangDefault: matkul.ruangDefault || '',
      catatan: matkul.catatan || '',
      warna: matkul.warna,
    });
    setCobaSimpanMatkul(false);
    setDialogEditMatkulOpen(true);
  };

  const simpanEditMatkul = async () => {
    if (!nilaiMatkul.nama.trim()) {
      haptic('error');
      setCobaSimpanMatkul(true);
      return;
    }
    try {
      await ubahMatkul(matkulId, {
        nama: nilaiMatkul.nama.trim(),
        kode: nilaiMatkul.kode.trim() || undefined,
        sks: nilaiMatkul.sks,
        dosen: gabungDosen(nilaiMatkul.dosen),
        ruangDefault: nilaiMatkul.ruangDefault.trim() || undefined,
        catatan: nilaiMatkul.catatan.trim() || undefined,
        warna: nilaiMatkul.warna,
      });
      haptic('success');
      setDialogEditMatkulOpen(false);
      showSnackbar({ message: 'Data mata kuliah berhasil diperbarui' });
    } catch (err) {
      console.error('Gagal mengedit matkul:', err);
      haptic('error');
      showSnackbar({ message: 'Gagal memperbarui mata kuliah' });
    }
  };

  const konfirmasiHapusMatkul = async () => {
    haptic('warning');
    await hapusMatkul(matkulId);
    showSnackbar({ message: 'Mata kuliah dihapus' });
    navigate('/matkul');
  };

  // Pengelompokan Tugas: Terlambat, Aktif, Selesai
  const tugasTerlambat = daftarTugas.filter((t) => apakahTerlambat(t.tenggat, t.status));
  const tugasAktif = daftarTugas.filter(
    (t) => t.status !== 'selesai' && !apakahTerlambat(t.tenggat, t.status)
  );
  const tugasSelesai = daftarTugas.filter((t) => t.status === 'selesai');

  const renderItemTugas = (tugas: Tugas) => {
    const isSelesai = tugas.status === 'selesai';
    const terlambat = apakahTerlambat(tugas.tenggat, tugas.status);

    return (
      <Card
        key={tugas.id}
        variant="outlined"
        interactive
        onClick={() => {
          haptic('light');
          bukaDetailTugas(tugas.id!);
        }}
        aria-label={`Lihat detail tugas: ${tugas.judul}`}
        style={{
          padding: '12px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          opacity: isSelesai ? 0.65 : 1,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
          {/* Target Sentuh 48px untuk Tombol Selesai */}
          <button
            type="button"
            aria-label={isSelesai ? 'Tandai belum selesai' : 'Tandai selesai'}
            onClick={async (e) => {
              e.stopPropagation();
              haptic(isSelesai ? 'medium' : 'success');
              const statusBaru = isSelesai ? 'belum' : 'selesai';
              await ubahStatusTugas(tugas.id!, statusBaru);
              showSnackbar({
                message: isSelesai ? 'Tugas ditandai belum selesai' : 'Tugas selesai 🎉',
                actionLabel: 'Urungkan',
                onAction: async () => {
                  await ubahStatusTugas(tugas.id!, tugas.status);
                },
              });
            }}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 0,
              width: '44px',
              height: '44px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              borderRadius: 'var(--md-sys-shape-corner-full, 9999px)',
            }}
          >
            <Icon
              name={isSelesai ? 'check_circle' : 'radio_button_unchecked'}
              color={isSelesai ? 'var(--kk-status-selesai)' : 'var(--md-sys-color-outline)'}
              size="24px"
            />
          </button>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              className="typescale-body-large"
              style={{
                textDecoration: isSelesai ? 'line-through' : 'none',
                fontWeight: tugas.prioritas ? 700 : 500,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                wordBreak: 'break-word',
              }}
            >
              {tugas.prioritas && (
                <span
                  style={{
                    color: 'var(--kk-status-mendesak)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    fontSize: '16px',
                  }}
                >
                  ★
                </span>
              )}
              <span>{tugas.judul}</span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginTop: '4px',
                flexWrap: 'wrap',
              }}
            >
              {tugas.tenggat && (
                <StatusPill
                  status={terlambat ? 'terlambat' : isSelesai ? 'selesai' : 'info'}
                  icon={terlambat ? 'warning' : 'schedule'}
                  size="small"
                  label={formatTenggat(tugas.tenggat)}
                />
              )}
              {tugas.catatan && (
                <span
                  className="typescale-body-small"
                  style={{
                    color: 'var(--md-sys-color-on-surface-variant)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '180px',
                  }}
                >
                  {tugas.catatan}
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}
          onClick={(e) => e.stopPropagation()}
        >
          <IconButton
            icon="delete"
            ariaLabel="Hapus Tugas"
            onClick={() => {
              haptic('warning');
              hapusTugasDenganUrungkan(tugas);
            }}
          />
        </div>
      </Card>
    );
  };

  return (
    <Screen size="normal">
      {/* Hero Header Card dengan Tint Warna Mata Kuliah */}
      <div
        style={{
          backgroundColor: `color-mix(in srgb, ${matkul.warna} 12%, var(--md-sys-color-surface-container))`,
          border: `1px solid color-mix(in srgb, ${matkul.warna} 30%, var(--md-sys-color-outline-variant))`,
          borderRadius: 'var(--md-sys-shape-corner-large, 24px)',
          padding: '16px 20px',
          marginBottom: '16px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Aksen strip atas */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '4px',
            backgroundColor: matkul.warna,
          }}
        />

        {/* Top Navigation Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '12px',
          }}
        >
          <IconButton
            icon="arrow_back"
            ariaLabel="Kembali ke Daftar Mata Kuliah"
            onClick={() => {
              haptic('light');
              navigate('/matkul');
            }}
          />

          <div style={{ display: 'flex', gap: '4px' }}>
            <IconButton
              icon="edit"
              ariaLabel="Ubah Data Mata Kuliah"
              onClick={bukaDialogEditMatkul}
            />
            <IconButton
              icon="delete"
              ariaLabel="Hapus Mata Kuliah"
              onClick={() => {
                haptic('warning');
                setDialogHapusOpen(true);
              }}
            />
          </div>
        </div>

        {/* Course Identity */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: 'var(--md-sys-shape-corner-medium, 16px)',
              backgroundColor: matkul.warna,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '18px',
              letterSpacing: '0.5px',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.18)',
            }}
          >
            {getInitials(matkul.nama)}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <h1
              className="typescale-headline-small"
              style={{
                margin: 0,
                fontWeight: 800,
                lineHeight: 1.25,
                wordBreak: 'break-word',
              }}
            >
              {matkul.nama}
            </h1>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                marginTop: '8px',
                alignItems: 'center',
              }}
            >
              {matkul.kode && (
                <span
                  className="typescale-label-small"
                  style={{
                    backgroundColor: 'var(--md-sys-color-surface-container-high)',
                    padding: '2px 8px',
                    borderRadius: 'var(--md-sys-shape-corner-small, 6px)',
                    fontWeight: 700,
                    color: 'var(--md-sys-color-on-surface-variant)',
                  }}
                >
                  {matkul.kode}
                </span>
              )}
              <span
                className="typescale-label-small"
                style={{
                  backgroundColor: 'var(--md-sys-color-surface-container-high)',
                  padding: '2px 8px',
                  borderRadius: 'var(--md-sys-shape-corner-small, 6px)',
                  fontWeight: 700,
                  color: 'var(--md-sys-color-on-surface-variant)',
                }}
              >
                {matkul.sks || 0} SKS
              </span>
              {matkul.ruangDefault && (
                <span
                  className="typescale-body-small"
                  style={{ color: 'var(--md-sys-color-on-surface-variant)', fontWeight: 500 }}
                >
                  Ruang {matkul.ruangDefault}
                </span>
              )}
            </div>

            <DaftarDosen dosen={matkul.dosen} style={{ marginTop: '6px' }} />
          </div>
        </div>
      </div>

      {/* Tabs Navigasi: Tugas · Jadwal · Info */}
      <div style={{ marginBottom: '16px' }}>
        <Tabs
          activeTabIndex={activeTab}
          onTabChange={(idx) => {
            haptic('selection');
            setActiveTab(idx);
          }}
          tabs={[
            {
              label: `Tugas (${daftarTugas.filter((t) => t.status !== 'selesai').length})`,
              icon: 'assignment',
            },
            { label: `Jadwal (${daftarSesi.length})`, icon: 'calendar_month' },
            { label: 'Info', icon: 'info' },
          ]}
        />
      </div>

      <div>
        {/* TAB 0: TUGAS */}
        {activeTab === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Button
              variant="filled"
              icon="add"
              onClick={() => {
                haptic('light');
                openQuickAdd(matkulId);
              }}
              style={{
                width: '100%',
                padding: '12px 20px',
                fontWeight: 700,
                borderRadius: 'var(--md-sys-shape-corner-medium, 16px)',
              }}
            >
              Tambah Tugas Mata Kuliah Ini
            </Button>

            {daftarTugas.length === 0 ? (
              <EmptyState
                icon="assignment_turned_in"
                title="Tidak ada tugas"
                description="Semua tugas untuk mata kuliah ini sudah selesai atau belum dicatat."
                action={{
                  label: 'Catat Tugas Baru',
                  icon: 'add',
                  onClick: () => openQuickAdd(matkulId),
                }}
              />
            ) : (
              <>
                {/* Kelompok Terlambat */}
                {tugasTerlambat.length > 0 && (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--kk-status-terlambat)',
                        marginBottom: '8px',
                      }}
                    >
                      <Icon name="warning" size="18px" />
                      <span className="typescale-title-small">
                        Terlambat ({tugasTerlambat.length})
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {tugasTerlambat.map((t) => renderItemTugas(t))}
                    </div>
                  </div>
                )}

                {/* Kelompok Aktif */}
                {tugasAktif.length > 0 && (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--md-sys-color-on-surface-variant)',
                        marginBottom: '8px',
                      }}
                    >
                      <Icon name="pending_actions" size="18px" />
                      <span className="typescale-title-small">
                        Perlu Dikerjakan ({tugasAktif.length})
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {tugasAktif.map((t) => renderItemTugas(t))}
                    </div>
                  </div>
                )}

                {/* Kelompok Selesai */}
                {tugasSelesai.length > 0 && (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--kk-status-selesai)',
                        marginBottom: '8px',
                      }}
                    >
                      <Icon name="check_circle" size="18px" />
                      <span className="typescale-title-small">
                        Selesai ({tugasSelesai.length})
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {tugasSelesai.map((t) => renderItemTugas(t))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 1: JADWAL */}
        {activeTab === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Button
              variant="filled"
              icon="add"
              onClick={() => bukaDialogSesi()}
              style={{
                width: '100%',
                padding: '12px 22px',
                fontSize: 'var(--md-sys-typescale-label-large-size, 15px)',
                fontWeight: 700,
                borderRadius: 'var(--md-sys-shape-corner-medium, 16px)',
              }}
            >
              Tambah Sesi Kelas
            </Button>

            {daftarSesi.length === 0 ? (
              <EmptyState
                icon="event_busy"
                title="Belum ada sesi kelas"
                description="Tambahkan jadwal pertemuan mingguan untuk mata kuliah ini."
                action={{
                  label: 'Tambah Sesi Baru',
                  icon: 'add',
                  onClick: () => bukaDialogSesi(),
                }}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {daftarSesi.map((sesi) => (
                  <Card
                    key={sesi.id}
                    variant="filled"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
                          backgroundColor: 'var(--md-sys-color-primary-container)',
                          color: 'var(--md-sys-color-on-primary-container)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '14px',
                        }}
                      >
                        {getNamaHari(sesi.hari).substring(0, 3)}
                      </div>
                      <div>
                        <div className="typescale-title-medium" style={{ fontWeight: 700 }}>
                          {getNamaHari(sesi.hari)}, {sesi.jamMulai} – {sesi.jamSelesai}
                        </div>
                        <div
                          className="typescale-body-small"
                          style={{
                            color: 'var(--md-sys-color-on-surface-variant)',
                            display: 'flex',
                            gap: '6px',
                            marginTop: '2px',
                          }}
                        >
                          <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                            {sesi.tipe}
                          </span>
                          {sesi.ruang && ` · Ruang ${sesi.ruang}`}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '4px' }}>
                      <IconButton
                        icon="edit"
                        ariaLabel="Edit Sesi"
                        onClick={() => bukaDialogSesi(sesi)}
                      />
                      <IconButton
                        icon="delete"
                        ariaLabel="Hapus Sesi"
                        onClick={() => handleHapusSesi(sesi.id!)}
                      />
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INFO */}
        {activeTab === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Card variant="filled" style={{ padding: '18px' }}>
              <h2 className="typescale-title-medium" style={{ margin: '0 0 16px 0', fontWeight: 700 }}>
                Detail Informasi Mata Kuliah
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <span
                    className="typescale-label-small"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    Nama Mata Kuliah
                  </span>
                  <p className="typescale-body-large" style={{ margin: '2px 0 0 0', fontWeight: 600 }}>
                    {matkul.nama}
                  </p>
                </div>
                <div>
                  <span
                    className="typescale-label-small"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    Kode & Bobot SKS
                  </span>
                  <p className="typescale-body-large" style={{ margin: '2px 0 0 0' }}>
                    {matkul.kode || '—'} · {matkul.sks || 0} SKS
                  </p>
                </div>
                <div>
                  <span
                    className="typescale-label-small"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    Dosen Pengampu
                  </span>
                  <div className="typescale-body-large" style={{ margin: '2px 0 0 0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {pisahDosen(matkul.dosen).length > 0
                      ? pisahDosen(matkul.dosen).map((nama) => <span key={nama}>{nama}</span>)
                      : '—'}
                  </div>
                </div>
                <div>
                  <span
                    className="typescale-label-small"
                    style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                  >
                    Ruang Bawaan
                  </span>
                  <p className="typescale-body-large" style={{ margin: '2px 0 0 0' }}>
                    {matkul.ruangDefault || '—'}
                  </p>
                </div>
                {matkul.catatan && (
                  <div>
                    <span
                      className="typescale-label-small"
                      style={{ color: 'var(--md-sys-color-on-surface-variant)' }}
                    >
                      Catatan
                    </span>
                    <p
                      className="typescale-body-large"
                      style={{ margin: '2px 0 0 0', whiteSpace: 'pre-wrap' }}
                    >
                      {matkul.catatan}
                    </p>
                  </div>
                )}
              </div>
            </Card>

            <Button
              variant="outlined"
              icon="edit"
              onClick={bukaDialogEditMatkul}
              style={{ fontWeight: 600 }}
            >
              Ubah Data Mata Kuliah
            </Button>

            <Button
              variant="text"
              icon="delete"
              onClick={() => {
                haptic('warning');
                setDialogHapusOpen(true);
              }}
              style={{ color: 'var(--md-sys-color-error)', fontWeight: 600 }}
            >
              Hapus Mata Kuliah Ini
            </Button>
          </div>
        )}
      </div>

      {/* Dialog Sesi */}
      <Dialog
        open={dialogSesiOpen}
        onClose={() => setDialogSesiOpen(false)}
        headline={editSesiId ? 'Ubah Sesi Kuliah' : 'Tambah Sesi Kuliah'}
        subtitle={`${matkul.nama} · berulang setiap minggu`}
        icon="schedule"
        dangerAction={
          editSesiId
            ? {
                label: 'Hapus sesi',
                onClick: () => {
                  setDialogSesiOpen(false);
                  handleHapusSesi(editSesiId);
                },
              }
            : undefined
        }
        primaryAction={{ label: 'Simpan', icon: 'check', onClick: simpanSesi }}
      >
        <FormSesi
          nilai={nilaiSesi}
          onChange={setNilaiSesi}
          semuaSesi={semuaSesi}
          abaikanSesiId={editSesiId}
          namaMatkul={(id) => semuaMatkul.find((m) => m.id === id)?.nama ?? 'mata kuliah lain'}
          tampilkanError={cobaSimpanSesi}
          menitPerSks={menitPerSks}
        />
      </Dialog>

      {/* Dialog Edit Matkul */}
      <Dialog
        open={dialogEditMatkulOpen}
        onClose={() => setDialogEditMatkulOpen(false)}
        headline="Ubah Mata Kuliah"
        subtitle="Perubahan langsung terlihat di jadwal dan tugas."
        icon="edit"
        primaryAction={{ label: 'Simpan', icon: 'check', onClick: simpanEditMatkul }}
      >
        <FormMataKuliah
          nilai={nilaiMatkul}
          onChange={setNilaiMatkul}
          errorNama={cobaSimpanMatkul && !nilaiMatkul.nama.trim() ? 'Nama mata kuliah wajib diisi' : undefined}
          denganCatatan
          autoFocus={false}
        />
      </Dialog>

      {/* Dialog Konfirmasi Hapus Matkul */}
      <Dialog
        open={dialogHapusOpen}
        onClose={() => setDialogHapusOpen(false)}
        headline="Hapus Mata Kuliah?"
        icon="warning"
        primaryAction={{ label: 'Hapus', icon: 'delete', onClick: konfirmasiHapusMatkul, nada: 'bahaya' }}
      >
        <p className="typescale-body-medium" style={{ margin: 0 }}>
          Mata kuliah <strong>{matkul.nama}</strong> beserta seluruh sesi jadwal dan tugas terkaitnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
        </p>
      </Dialog>
    </Screen>
  );
}
