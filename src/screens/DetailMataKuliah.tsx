import { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  Button,
  IconButton,
  Dialog,
  Icon,
  BarisKosong,
  showSnackbar,
  useRegisterFab,
} from '../ui/index.js';
import { Screen, Section, EmptyState } from '../ui/layout/index.js';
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
  type SesiKelas,
  type Tugas,
  usePengaturan,
} from '../data/repo/index.js';
import { useQuickAddStore } from '../features/quick-add/useQuickAddStore.js';
import { useTugasDetailStore } from '../features/tugas/useTugasDetailStore.js';
import { KartuTugas } from '../features/tugas/KartuTugas.js';
import { urutkanTugasAktif, urutkanTugasSelesai } from '../features/tugas/urutanTugas.js';
import { BarisSesi } from '../features/jadwal/BarisSesi.js';
import { parseWaktuKeMenit } from '../features/jadwal/sesiHelpers.js';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { hapusTugasDenganUrungkan, toggleSelesaiTugas } from '../features/tugas/aksiTugas.js';
import { FormMataKuliah } from '../features/matkul/FormMataKuliah.js';
import { gabungDosen, pisahDosen } from '../lib/dosen.js';
import { nilaiMatkulBaru, type NilaiMatkul } from '../features/matkul/nilaiMatkul.js';
import { FormSesi } from '../features/jadwal/FormSesi.js';
import {
  geserJam,
  errorJamSesi,
  type NilaiSesi,
} from '../features/jadwal/formSesiHelpers.js';
import { apakahTerlambat, getNamaHari } from '../lib/tanggal.js';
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

  const [tampilkanSelesai, setTampilkanSelesai] = useState(false);
  const reduceMotion = !!useReducedMotion();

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

  // Tugas: aktif (terdekat dulu) & selesai (terbaru dulu)
  const tugasBelum = daftarTugas.filter((t) => t.status !== 'selesai').sort(urutkanTugasAktif);
  const tugasSelesai = daftarTugas.filter((t) => t.status === 'selesai').sort(urutkanTugasSelesai);
  const jumlahTerlambat = tugasBelum.filter((t) => apakahTerlambat(t.tenggat, t.status)).length;
  const sesiUrut = [...daftarSesi].sort(
    (a, b) => a.hari - b.hari || parseWaktuKeMenit(a.jamMulai) - parseWaktuKeMenit(b.jamMulai)
  );
  const daftarNamaDosen = pisahDosen(matkul.dosen);

  const kembali = () => {
    haptic('light');
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/matkul');
  };

  const kartuTugas = (t: Tugas) => (
    <KartuTugas
      key={t.id}
      tugas={t}
      matkul={matkul}
      onBuka={(tugas) => {
        haptic('light');
        bukaDetailTugas(tugas.id!);
      }}
      onToggleSelesai={toggleSelesaiTugas}
      onHapus={hapusTugasDenganUrungkan}
      reduceMotion={reduceMotion}
    />
  );

  return (
    <Screen size="normal">
      {/* Bar atas */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 -8px 8px' }}>
        <IconButton icon="arrow_back" ariaLabel="Kembali" onClick={kembali} />
        <div style={{ display: 'flex', gap: '4px' }}>
          <IconButton icon="edit" ariaLabel="Ubah Data Mata Kuliah" onClick={bukaDialogEditMatkul} />
          <IconButton
            icon="delete"
            ariaLabel="Hapus mata kuliah"
            onClick={() => {
              haptic('warning');
              setDialogHapusOpen(true);
            }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Ringkasan mata kuliah */}
        <section
          aria-label="Ringkasan mata kuliah"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            padding: '18px',
            borderRadius: 'var(--md-sys-shape-corner-extra-large, 28px)',
            backgroundColor: `color-mix(in srgb, ${matkul.warna} 9%, var(--md-sys-color-surface-container-low))`,
            border: `1px solid color-mix(in srgb, ${matkul.warna} 22%, transparent)`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span
              aria-hidden="true"
              style={{
                width: '52px',
                height: '52px',
                flexShrink: 0,
                borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
                backgroundColor: matkul.warna,
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--md-ref-typeface-brand)',
                fontWeight: 800,
                fontSize: '18px',
              }}
            >
              {getInitials(matkul.nama)}
            </span>
            <div style={{ minWidth: 0 }}>
              <h1 className="typescale-headline-small" style={{ margin: 0, fontWeight: 800, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                {matkul.nama}
              </h1>
              {matkul.kode && (
                <div className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', marginTop: '2px' }}>
                  {matkul.kode}
                </div>
              )}
            </div>
          </div>

          {/* Angka penting */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
            {[
              { nilai: matkul.sks || 0, label: 'SKS' },
              { nilai: `${daftarSesi.length}×`, label: 'per minggu' },
              { nilai: tugasBelum.length, label: jumlahTerlambat > 0 ? `tugas · ${jumlahTerlambat} terlambat` : 'tugas aktif', bahaya: jumlahTerlambat > 0 },
            ].map((a) => (
              <div
                key={a.label}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
                  backgroundColor: 'var(--md-sys-color-surface)',
                  minWidth: 0,
                }}
              >
                <div className="typescale-title-large tabular" style={{ fontWeight: 800, lineHeight: 1.1 }}>
                  {a.nilai}
                </div>
                <div
                  className="typescale-body-small"
                  style={{
                    color: a.bahaya ? 'var(--md-sys-color-error)' : 'var(--md-sys-color-on-surface-variant)',
                    fontWeight: a.bahaya ? 700 : 400,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {a.label}
                </div>
              </div>
            ))}
          </div>

          {/* Ruang, dosen, catatan */}
          <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              { icon: 'meeting_room', label: 'Ruang', isi: matkul.ruangDefault || null },
              {
                icon: 'person',
                label: daftarNamaDosen.length > 1 ? 'Dosen pengampu' : 'Dosen',
                isi: daftarNamaDosen.length > 0 ? daftarNamaDosen.map((nama) => <span key={nama} style={{ display: 'block' }}>{nama}</span>) : null,
              },
              ...(matkul.catatan ? [{ icon: 'notes', label: 'Catatan', isi: <span style={{ whiteSpace: 'pre-wrap' }}>{matkul.catatan}</span> }] : []),
            ].map((baris) => (
              <div key={baris.label} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <Icon name={baris.icon} size="20px" color="var(--md-sys-color-on-surface-variant)" style={{ flexShrink: 0, marginTop: '1px' }} />
                <div style={{ minWidth: 0 }}>
                  <dt className="typescale-label-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                    {baris.label}
                  </dt>
                  <dd className="typescale-body-medium" style={{ margin: '1px 0 0', overflowWrap: 'anywhere', color: baris.isi ? undefined : 'var(--md-sys-color-on-surface-variant)' }}>
                    {baris.isi ?? (
                      <button
                        type="button"
                        onClick={bukaDialogEditMatkul}
                        style={{ all: 'unset', cursor: 'pointer', color: 'var(--md-sys-color-primary)', fontWeight: 600 }}
                      >
                        Tambahkan
                      </button>
                    )}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        {/* Jadwal mingguan */}
        <Section
          title="Jadwal mingguan"
          style={{ marginBottom: 0 }}
          trailing={
            <Button variant="text" icon="add" onClick={() => bukaDialogSesi()}>
              Sesi
            </Button>
          }
        >
          {sesiUrut.length === 0 ? (
            <BarisKosong icon="event_busy">Belum ada jadwal. Tambahkan sesi pertemuan mingguannya.</BarisKosong>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {sesiUrut.map((sesi) => (
                <BarisSesi
                  key={sesi.id}
                  sesi={sesi}
                  matkul={matkul}
                  labelHari={getNamaHari(sesi.hari).substring(0, 3)}
                  denganDosen={false}
                  onClick={() => bukaDialogSesi(sesi)}
                />
              ))}
            </div>
          )}
        </Section>

        {/* Tugas */}
        <Section
          title="Tugas"
          style={{ marginBottom: 0 }}
          trailing={
            <Button
              variant="text"
              icon="add_task"
              onClick={() => {
                haptic('light');
                openQuickAdd(matkulId);
              }}
            >
              Catat
            </Button>
          }
        >
          {tugasBelum.length === 0 ? (
            <BarisKosong icon="task_alt">Tidak ada tugas aktif untuk mata kuliah ini.</BarisKosong>
          ) : (
            <div>
              <AnimatePresence initial={false}>{tugasBelum.map(kartuTugas)}</AnimatePresence>
            </div>
          )}

          {tugasSelesai.length > 0 && (
            <div style={{ marginTop: '8px' }}>
              <Button
                variant="text"
                icon={tampilkanSelesai ? 'arrow_drop_up' : 'arrow_drop_down'}
                onClick={() => {
                  haptic('selection');
                  setTampilkanSelesai((v) => !v);
                }}
              >
                {tampilkanSelesai ? 'Sembunyikan' : 'Tampilkan'} {tugasSelesai.length} tugas selesai
              </Button>
              {tampilkanSelesai && (
                <div style={{ marginTop: '8px' }}>
                  <AnimatePresence initial={false}>{tugasSelesai.map(kartuTugas)}</AnimatePresence>
                </div>
              )}
            </div>
          )}
        </Section>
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
