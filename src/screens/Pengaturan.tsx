import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import {
  Button,
  IconButton,
  Dialog,
  TextField,
  Icon,
  SegmentedButton,
  StepperAngka,
  TombolPilihan,
  LabelForm,
  showSnackbar,
  useRegisterFab,
} from '../ui/index.js';
import { Screen, DateField } from '../ui/layout/index.js';
import {
  useDaftarSemester,
  useSemesterAktif,
  useDaftarMatkul,
  useSemuaSesi,
  useDaftarTugas,
  tambahSemester,
  aktifkanSemester,
  hapusSemester,
  usePengaturan,
  simpanPengaturan,
  MENIT_PER_SKS_MIN,
  MENIT_PER_SKS_MAX,
  type Semester,
} from '../data/repo/index.js';
import {
  buatBackupData,
  unduhFileBackup,
  validasiBackupData,
  pulihkanBackupData,
  type BackupPayload,
} from '../features/backup/backupRestore.js';
import { hasilkanIcs, unduhFileIcs } from '../features/ics/exportIcs.js';
import { ImporJadwalAi } from '../features/impor-jadwal/ImporJadwalAi.js';
import { formatDurasi } from '../features/jadwal/formSesiHelpers.js';
import { format, addMonths } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { haptic } from '../lib/haptic.js';

/* -------------------------------------------------------------------------- */
/*  Blok tampilan daftar pengaturan                                            */
/* -------------------------------------------------------------------------- */

function Grup({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section>
      <h2
        className="typescale-label-large"
        style={{
          margin: '0 0 8px 4px',
          fontWeight: 700,
          color: 'var(--md-sys-color-primary)',
        }}
      >
        {judul}
      </h2>
      <div
        style={{
          borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
          backgroundColor: 'var(--md-sys-color-surface-container-low)',
          border: '1px solid var(--md-sys-color-outline-variant)',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </section>
  );
}

interface BarisProps {
  icon: string;
  judul: ReactNode;
  keterangan?: ReactNode;
  /** Nilai ringkas di kanan, mis. "50 menit" */
  nilai?: ReactNode;
  /** Kontrol kustom di kanan (menggantikan nilai + panah) */
  trailing?: ReactNode;
  onClick?: () => void;
  pertama?: boolean;
}

function Baris({ icon, judul, keterangan, nilai, trailing, onClick, pertama }: BarisProps) {
  const isi = (
    <>
      <Icon name={icon} size="24px" color="var(--md-sys-color-on-surface-variant)" style={{ flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="typescale-body-large" style={{ display: 'block', fontWeight: 600, color: 'var(--md-sys-color-on-surface)' }}>
          {judul}
        </span>
        {keterangan && (
          <span className="typescale-body-small" style={{ display: 'block', color: 'var(--md-sys-color-on-surface-variant)', marginTop: '1px' }}>
            {keterangan}
          </span>
        )}
      </span>
      {trailing ?? (
        <>
          {nilai && (
            <span className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', whiteSpace: 'nowrap' }}>
              {nilai}
            </span>
          )}
          {onClick && <Icon name="chevron_right" size="20px" color="var(--md-sys-color-outline)" style={{ flexShrink: 0 }} />}
        </>
      )}
    </>
  );

  const gaya = {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    width: '100%',
    minHeight: '64px',
    padding: '10px 16px',
    boxSizing: 'border-box' as const,
    background: 'none',
    borderStyle: 'solid',
    borderColor: 'var(--md-sys-color-outline-variant)',
    borderWidth: pertama ? 0 : '1px 0 0 0',
    textAlign: 'left' as const,
    fontFamily: 'var(--md-ref-typeface-plain)',
    color: 'inherit',
  };

  return onClick ? (
    <button type="button" className="bs-baris-pengaturan" onClick={onClick} style={{ ...gaya, cursor: 'pointer' }}>
      {isi}
    </button>
  ) : (
    <div style={gaya}>{isi}</div>
  );
}

const PRESET_MENIT_SKS = [45, 50, 60];

/* -------------------------------------------------------------------------- */
/*  Layar Pengaturan                                                           */
/* -------------------------------------------------------------------------- */

export function Pengaturan() {
  const navigate = useNavigate();
  const daftarSemester = useDaftarSemester() || [];
  const semesterAktif = useSemesterAktif();
  const daftarMatkul = useDaftarMatkul(semesterAktif?.id) || [];
  const daftarSesi = useSemuaSesi() || [];
  const daftarTugas = useDaftarTugas() || [];
  const pengaturan = usePengaturan();

  useRegisterFab({ hide: true, label: '', icon: '', onClick: () => {} });

  // Dialog: tambah semester
  const [dialogSemesterOpen, setDialogSemesterOpen] = useState(false);
  const [namaSemester, setNamaSemester] = useState('');
  const [tglMulai, setTglMulai] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [tglSelesai, setTglSelesai] = useState(() => format(addMonths(new Date(), 6), 'yyyy-MM-dd'));

  // Dialog: hapus semester
  const [semesterDihapus, setSemesterDihapus] = useState<Semester | null>(null);

  // Dialog: durasi SKS
  const [dialogSksOpen, setDialogSksOpen] = useState(false);
  const [menitSks, setMenitSks] = useState(pengaturan.menitPerSks);

  // Dialog: impor jadwal AI
  const [dialogImporOpen, setDialogImporOpen] = useState(false);
  const [kunciImpor, setKunciImpor] = useState(0);

  // Dialog: konfirmasi pulihkan
  const [dialogRestoreOpen, setDialogRestoreOpen] = useState(false);
  const [payloadRestore, setPayloadRestore] = useState<BackupPayload | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pasang aplikasi (PWA)
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isIos] = useState(() => typeof window !== 'undefined' && /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));
  const [isStandalone] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches || Boolean((window.navigator as any).standalone))
  );

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    haptic('light');
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  };

  const handleSimpanSemester = async () => {
    if (!namaSemester.trim()) return;
    haptic('success');
    const sId = await tambahSemester({
      nama: namaSemester.trim(),
      tanggalMulai: new Date(tglMulai).getTime(),
      tanggalSelesai: new Date(tglSelesai).getTime(),
      aktif: true,
    });
    setDialogSemesterOpen(false);
    await aktifkanSemester(sId);
    showSnackbar({ message: 'Semester baru dibuat dan diaktifkan' });
  };

  const handleHapusSemester = async () => {
    if (!semesterDihapus?.id) return;
    haptic('warning');
    await hapusSemester(semesterDihapus.id);
    setSemesterDihapus(null);
    showSnackbar({ message: `Semester "${semesterDihapus.nama}" dihapus` });
  };

  const handleSimpanSks = async () => {
    haptic('success');
    await simpanPengaturan({ menitPerSks: menitSks });
    setDialogSksOpen(false);
    showSnackbar({ message: `1 SKS sekarang ${formatDurasi(menitSks)}` });
  };

  const siapkanSemesterImpor = async (): Promise<number> => {
    if (semesterAktif?.id) return semesterAktif.id;
    const sekarang = Date.now();
    return tambahSemester({ nama: 'Semester 1', tanggalMulai: sekarang, tanggalSelesai: sekarang + 180 * 86_400_000, aktif: true });
  };

  const handleEksporIcs = () => {
    if (!semesterAktif) {
      haptic('warning');
      showSnackbar({ message: 'Tidak ada semester aktif untuk diekspor' });
      return;
    }
    haptic('light');
    const icsText = hasilkanIcs({ semester: semesterAktif, daftarMatkul, daftarSesi, daftarTugas });
    unduhFileIcs(icsText, `jadwal_${semesterAktif.nama.toLowerCase().replace(/\s+/g, '_')}.ics`);
    showSnackbar({ message: 'Kalender .ics berhasil diunduh' });
  };

  const handleEksporBackup = async () => {
    haptic('light');
    unduhFileBackup(await buatBackupData());
    showSnackbar({ message: 'Cadangan data berhasil diunduh' });
  };

  const handlePilihFileRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const hasilValidasi = validasiBackupData(JSON.parse(event.target?.result as string));
        if (!hasilValidasi.valid || !hasilValidasi.data) {
          haptic('error');
          showSnackbar({ message: `Gagal: ${hasilValidasi.pesan || 'Format file salah'}` });
          return;
        }
        haptic('light');
        setPayloadRestore(hasilValidasi.data);
        setDialogRestoreOpen(true);
      } catch {
        haptic('error');
        showSnackbar({ message: 'File bukan JSON yang valid' });
      }
    };
    reader.readAsText(file);
  };

  const handleKonfirmasiRestore = async () => {
    if (!payloadRestore) return;
    haptic('success');
    await pulihkanBackupData(payloadRestore);
    setDialogRestoreOpen(false);
    setPayloadRestore(null);
    showSnackbar({ message: 'Data berhasil dipulihkan!' });
    navigate('/');
  };

  const tampilkanPasang = !isStandalone && (installPrompt || isIos);
  const rentangSemester = (s: Semester) =>
    `${format(new Date(s.tanggalMulai), 'd MMM yyyy', { locale: localeId })} – ${format(new Date(s.tanggalSelesai), 'd MMM yyyy', { locale: localeId })}`;

  return (
    <Screen size="normal">
      {/* Kepala */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', margin: '0 0 20px -8px' }}>
        <IconButton
          icon="arrow_back"
          ariaLabel="Kembali"
          onClick={() => {
            haptic('light');
            // Kembali ke layar sebelumnya; bila dibuka langsung, ke beranda
            if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
            else navigate('/');
          }}
        />
        <h1 className="typescale-headline-small" style={{ margin: 0, fontWeight: 800 }}>
          Pengaturan
        </h1>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Ajakan pasang aplikasi */}
        {tampilkanPasang && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '14px 16px',
              borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
              backgroundColor: 'var(--md-sys-color-primary-container)',
              color: 'var(--md-sys-color-on-primary-container)',
            }}
          >
            <Icon name="install_mobile" size="24px" style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="typescale-title-small" style={{ fontWeight: 700 }}>
                Pasang di layar utama
              </div>
              <div className="typescale-body-small" style={{ opacity: 0.9 }}>
                {installPrompt
                  ? 'Buka lebih cepat dan tetap jalan tanpa internet.'
                  : 'Di Safari: ketuk Bagikan, lalu "Tambah ke Layar Utama".'}
              </div>
            </div>
            {installPrompt && (
              <Button variant="filled" onClick={handleInstallClick}>
                Pasang
              </Button>
            )}
          </div>
        )}

        {/* Jadwal kuliah */}
        <Grup judul="Jadwal Kuliah">
          <Baris
            pertama
            icon="wand_stars"
            judul="Impor dari foto"
            keterangan="AI mengisi mata kuliah dan jadwal dari foto KRS"
            onClick={() => {
              haptic('light');
              setKunciImpor((k) => k + 1);
              setDialogImporOpen(true);
            }}
          />
          <Baris
            icon="timer"
            judul="Durasi 1 SKS"
            keterangan="Dipakai untuk durasi sesi dan perkiraan jam selesai"
            nilai={`${pengaturan.menitPerSks} menit`}
            onClick={() => {
              haptic('light');
              setMenitSks(pengaturan.menitPerSks);
              setDialogSksOpen(true);
            }}
          />
        </Grup>

        {/* Semester */}
        <Grup judul="Semester">
          {daftarSemester.map((sem, i) => (
            <Baris
              key={sem.id}
              pertama={i === 0}
              icon={sem.aktif ? 'check_circle' : 'school'}
              judul={sem.nama}
              keterangan={rentangSemester(sem)}
              trailing={
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  {sem.aktif ? (
                    <span
                      className="typescale-label-medium"
                      style={{
                        padding: '4px 10px',
                        borderRadius: 'var(--md-sys-shape-corner-full, 9999px)',
                        backgroundColor: 'var(--md-sys-color-secondary-container)',
                        color: 'var(--md-sys-color-on-secondary-container)',
                        fontWeight: 700,
                      }}
                    >
                      Aktif
                    </span>
                  ) : (
                    <Button
                      variant="text"
                      onClick={async () => {
                        haptic('selection');
                        await aktifkanSemester(sem.id!);
                        showSnackbar({ message: `Semester aktif: ${sem.nama}` });
                      }}
                    >
                      Aktifkan
                    </Button>
                  )}
                  {daftarSemester.length > 1 && (
                    <IconButton icon="delete" ariaLabel={`Hapus ${sem.nama}`} onClick={() => setSemesterDihapus(sem)} />
                  )}
                </span>
              }
            />
          ))}
          <Baris
            pertama={daftarSemester.length === 0}
            icon="add"
            judul="Tambah semester"
            onClick={() => {
              haptic('light');
              setNamaSemester('');
              setDialogSemesterOpen(true);
            }}
          />
        </Grup>

        {/* Tampilan */}
        <Grup judul="Tampilan">
          <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <Icon name="palette" size="24px" color="var(--md-sys-color-on-surface-variant)" />
              <span className="typescale-body-large" style={{ fontWeight: 600 }}>
                Tema
              </span>
            </div>
            <SegmentedButton
              fullWidth
              segments={[
                { value: 'sistem', label: 'Otomatis', icon: 'devices' },
                { value: 'terang', label: 'Terang', icon: 'light_mode' },
                { value: 'gelap', label: 'Gelap', icon: 'dark_mode' },
              ]}
              selected={pengaturan.tema || 'sistem'}
              onChange={(val) => {
                haptic('selection');
                simpanPengaturan({ tema: val as 'sistem' | 'terang' | 'gelap' });
              }}
            />
          </div>
        </Grup>

        {/* Data */}
        <Grup judul="Data & Cadangan">
          <Baris pertama icon="calendar_month" judul="Ekspor ke kalender" keterangan="File .ics untuk Google atau Apple Calendar" onClick={handleEksporIcs} />
          <Baris icon="file_download" judul="Cadangkan data" keterangan="Simpan semua data ke file JSON" onClick={handleEksporBackup} />
          <Baris
            icon="file_upload"
            judul="Pulihkan cadangan"
            keterangan="Ganti data dengan isi file cadangan"
            onClick={() => {
              haptic('light');
              fileInputRef.current?.click();
            }}
          />
          <input type="file" ref={fileInputRef} accept=".json" style={{ display: 'none' }} onChange={handlePilihFileRestore} />
        </Grup>

        {/* Tentang */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '4px 0 8px' }}>
          <img
            src="/logo.png"
            alt=""
            width={28}
            height={28}
            style={{ borderRadius: '8px', backgroundColor: '#ffffff', padding: '2px', boxSizing: 'border-box' }}
          />
          <span className="typescale-body-small" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
            BereSKS v{__APP_VERSION__} · Data tersimpan di perangkat ini
          </span>
        </div>
      </div>

      {/* Dialog: impor jadwal dari foto */}
      <Dialog
        open={dialogImporOpen}
        onClose={() => setDialogImporOpen(false)}
        headline="Impor dari Foto"
        subtitle="AI membaca foto jadwalmu lalu mengisinya otomatis."
        icon="wand_stars"
      >
        <ImporJadwalAi
          key={kunciImpor}
          siapkanSemester={siapkanSemesterImpor}
          onSelesai={(r) => {
            setDialogImporOpen(false);
            showSnackbar({
              message: `${r.matkulBaru} mata kuliah baru, ${r.sesiBaru} sesi ditambahkan`,
              actionLabel: 'Lihat',
              duration: 6000,
              onAction: () => navigate('/jadwal'),
            });
          }}
        />
      </Dialog>

      {/* Dialog: durasi 1 SKS */}
      <Dialog
        open={dialogSksOpen}
        onClose={() => setDialogSksOpen(false)}
        headline="Durasi 1 SKS"
        subtitle="Sesuaikan dengan aturan kampusmu."
        icon="timer"
        primaryAction={{ label: 'Simpan', icon: 'check', onClick: handleSimpanSks }}
      >
        <div>
          <LabelForm id="label-preset-sks">Pilihan umum</LabelForm>
          <div role="radiogroup" aria-labelledby="label-preset-sks" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {PRESET_MENIT_SKS.map((m) => (
              <TombolPilihan key={m} peran="radio" terpilih={menitSks === m} onClick={() => setMenitSks(m)}>
                {m} menit
              </TombolPilihan>
            ))}
          </div>
        </div>
        <StepperAngka
          label="Menit per SKS"
          value={menitSks}
          min={MENIT_PER_SKS_MIN}
          max={MENIT_PER_SKS_MAX}
          langkah={5}
          satuan="menit"
          onChange={setMenitSks}
        />
        <div
          className="typescale-body-medium"
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
            backgroundColor: 'var(--md-sys-color-surface-container-highest)',
            display: 'grid',
            gridTemplateColumns: 'auto 1fr',
            gap: '4px 12px',
          }}
        >
          {[1, 2, 3, 4].map((sks) => (
            <span key={sks} style={{ display: 'contents' }}>
              <strong>{sks} SKS</strong>
              <span className="tabular">{formatDurasi(sks * menitSks)}</span>
            </span>
          ))}
        </div>
      </Dialog>

      {/* Dialog: tambah semester */}
      <Dialog
        open={dialogSemesterOpen}
        onClose={() => setDialogSemesterOpen(false)}
        headline="Tambah Semester"
        subtitle="Semester baru langsung dijadikan aktif."
        icon="school"
        primaryAction={{ label: 'Simpan', icon: 'check', onClick: handleSimpanSemester, disabled: !namaSemester.trim() }}
      >
        <TextField
          label="Nama Semester"
          value={namaSemester}
          onChange={setNamaSemester}
          placeholder="Contoh: Semester 4 Genap"
          required
          autoFocus
        />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
            gap: '16px 12px',
          }}
        >
          <DateField label="Tanggal Mulai" value={tglMulai} onChange={setTglMulai} />
          <DateField label="Tanggal Selesai" value={tglSelesai} onChange={setTglSelesai} />
        </div>
      </Dialog>

      {/* Dialog: hapus semester */}
      <Dialog
        open={semesterDihapus !== null}
        onClose={() => setSemesterDihapus(null)}
        headline="Hapus Semester?"
        icon="warning"
        primaryAction={{ label: 'Hapus', icon: 'delete', onClick: handleHapusSemester, nada: 'bahaya' }}
      >
        <p className="typescale-body-medium" style={{ margin: 0 }}>
          Semester <strong>{semesterDihapus?.nama}</strong> beserta semua mata kuliah, jadwal, dan tugas di dalamnya akan
          dihapus permanen.
        </p>
      </Dialog>

      {/* Dialog: konfirmasi pulihkan */}
      <Dialog
        open={dialogRestoreOpen}
        onClose={() => setDialogRestoreOpen(false)}
        headline="Pulihkan Cadangan?"
        icon="warning"
        primaryAction={{ label: 'Pulihkan', icon: 'restart_alt', onClick: handleKonfirmasiRestore, nada: 'bahaya' }}
      >
        <p className="typescale-body-medium" style={{ margin: 0 }}>
          Semua data saat ini akan diganti dengan isi file cadangan ({payloadRestore?.data.mataKuliah.length} mata kuliah,{' '}
          {payloadRestore?.data.tugas.length} tugas).
        </p>
      </Dialog>
    </Screen>
  );
}
