import { useState, useRef } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import {
  Button,
  TextField,
  Select,
  SegmentedButton,
  Icon,
  showSnackbar,
  useRegisterFab,
} from '../ui/index.js';
import { ImporJadwalAi } from '../features/impor-jadwal/ImporJadwalAi.js';
import { DateField, TimeField } from '../ui/layout/index.js';
import { tambahSemester, tambahMatkul, tambahSesi } from '../data/repo/index.js';
import { dapatkanWarnaMatkulDefault } from '../lib/warna.js';
import { haptic } from '../lib/haptic.js';

export function Onboarding() {
  const navigate = useNavigate();
  useRegisterFab({ hide: true, label: '', icon: '', onClick: () => {} });
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  // Data Semester (dikosongkan agar diisi sendiri oleh pengguna)
  const [namaSemester, setNamaSemester] = useState('');
  const [tglMulai, setTglMulai] = useState('');
  const [tglSelesai, setTglSelesai] = useState('');
  const [cobaLanjutSemester, setCobaLanjutSemester] = useState(false);

  const namaSemesterKosong = !namaSemester.trim();
  // Format yyyy-MM-dd bisa dibandingkan langsung sebagai string
  const urutanTanggalSalah = tglMulai !== '' && tglSelesai !== '' && tglSelesai <= tglMulai;
  const semesterValid = !namaSemesterKosong && tglMulai !== '' && tglSelesai !== '' && !urutanTanggalSalah;

  const errorNamaSemester =
    cobaLanjutSemester && namaSemesterKosong ? 'Nama semester wajib diisi' : undefined;
  const errorTglMulai = cobaLanjutSemester && !tglMulai ? 'Wajib diisi' : undefined;
  const errorTglSelesai = urutanTanggalSalah
    ? 'Harus setelah tanggal mulai'
    : cobaLanjutSemester && !tglSelesai
    ? 'Wajib diisi'
    : undefined;

  // Data Matkul
  const [namaMatkul, setNamaMatkul] = useState('');
  const [kodeMatkul, setKodeMatkul] = useState('');
  const [sksMatkul, setSksMatkul] = useState('3');
  const [dosenMatkul, setDosenMatkul] = useState('');
  const [ruangDefault, setRuangDefault] = useState('');

  // Data Sesi
  const [hariSesi, setHariSesi] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1);
  const [jamMulai, setJamMulai] = useState('08:00');
  const [jamSelesai, setJamSelesai] = useState('09:40');
  const [ruangSesi, setRuangSesi] = useState('');
  const [tipeSesi, setTipeSesi] = useState<'teori' | 'praktikum'>('teori');

  // Selesai Onboarding
  // Impor jadwal dari foto (AI) sebagai ganti isian manual di langkah 2
  const [modeAi, setModeAi] = useState(false);

  // Semester hanya dibuat sekali, walau dipanggil dari impor AI dan tombol selesai
  const semesterIdRef = useRef<number | null>(null);
  const buatSemester = async (): Promise<number> => {
    if (semesterIdRef.current !== null) return semesterIdRef.current;
    const id = await tambahSemester({
      nama: namaSemester.trim() || 'Semester Baru',
      tanggalMulai: new Date(tglMulai).getTime(),
      tanggalSelesai: new Date(tglSelesai).getTime(),
      aktif: true,
    });
    semesterIdRef.current = id;
    return id;
  };

  const handleSelesai = async () => {
    haptic('success');
    // 1. Simpan Semester
    const semId = await buatSemester();

    // 2. Jika nama matkul diisi, simpan Matkul & Sesi
    if (namaMatkul.trim()) {
      const matkulId = await tambahMatkul({
        semesterId: semId,
        nama: namaMatkul.trim(),
        kode: kodeMatkul.trim() || undefined,
        sks: Number(sksMatkul) || 3,
        dosen: dosenMatkul.trim() || undefined,
        warna: dapatkanWarnaMatkulDefault(0),
        ruangDefault: ruangDefault.trim() || undefined,
      });

      // 3. Simpan Sesi
      await tambahSesi({
        matkulId,
        hari: hariSesi,
        jamMulai,
        jamSelesai,
        ruang: ruangSesi.trim() || ruangDefault.trim() || undefined,
        tipe: tipeSesi,
      });
    }

    // Alihkan ke Hari Ini
    navigate('/');
  };

  const gantiStep = (next: 0 | 1 | 2 | 3) => {
    haptic('light');
    setStep(next);
  };

  const lanjutDariSemester = () => {
    if (!semesterValid) {
      haptic('error');
      setCobaLanjutSemester(true);
      return;
    }
    gantiStep(2);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100dvh',
        backgroundColor: 'var(--md-sys-color-surface)',
        color: 'var(--md-sys-color-on-surface)',
        width: '100%',
        maxWidth: '560px',
        margin: '0 auto',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
      }}
    >
      {/* Top Header & Progress */}
      <div
        style={{
          padding: 'calc(16px + env(safe-area-inset-top, 0px)) 20px 0 20px',
        }}
      >
        {step > 0 && (
          <div style={{ marginBottom: '24px' }}>
            {/* Progress langkah */}
            <div
              role="progressbar"
              aria-label="Langkah pengaturan awal"
              aria-valuemin={1}
              aria-valuemax={3}
              aria-valuenow={step}
              style={{ display: 'flex', gap: '6px', alignItems: 'center' }}
            >
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  style={{
                    flex: 1,
                    height: '4px',
                    borderRadius: '9999px',
                    backgroundColor:
                      step >= s
                        ? 'var(--md-sys-color-primary)'
                        : 'var(--md-sys-color-surface-container-highest)',
                    transition: 'background-color 200ms ease',
                  }}
                />
              ))}
            </div>
            {step >= 2 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={handleSelesai}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--md-sys-color-primary)',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: 'var(--md-sys-typescale-label-medium-size)',
                  }}
                >
                  Lewati langkah ini
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Body */}
      <div style={{ padding: '0 20px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Step 0: Sambutan */}
        {step === 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: '12px',
              margin: 'auto 0',
              padding: '32px 0',
            }}
          >
            <img
              src="/logo.png"
              alt="Logo BereSKS"
              width={88}
              height={88}
              style={{
                borderRadius: 'var(--md-sys-shape-corner-extra-large, 28px)',
                backgroundColor: '#ffffff',
                padding: '8px',
                boxSizing: 'border-box',
                objectFit: 'contain',
                marginBottom: '12px',
              }}
            />

            <h1
              className="typescale-headline-medium"
              style={{ margin: 0, fontWeight: 800, textWrap: 'balance' }}
            >
              Selamat datang di BereSKS
            </h1>

            <p
              className="typescale-body-large"
              style={{
                color: 'var(--md-sys-color-on-surface-variant)',
                maxWidth: '320px',
                margin: 0,
                textWrap: 'balance',
              }}
            >
              Jadwal kuliah dan tugasmu, rapi di satu tempat.
            </p>
          </div>
        )}

        {/* Step 1: Semester */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <h2 className="typescale-headline-small" style={{ margin: '0 0 6px 0', fontWeight: 800 }}>
                Semester aktif
              </h2>
              <p className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', margin: 0 }}>
                Isi nama dan periode semester yang sedang berjalan.
              </p>
            </div>

            <TextField
              label="Nama Semester"
              value={namaSemester}
              onChange={setNamaSemester}
              placeholder="Contoh: Semester 3 (2026/2027)"
              error={!!errorNamaSemester}
              errorText={errorNamaSemester}
              required
              autoFocus
            />

            {/* 2 kolom bila cukup lebar, otomatis bertumpuk di layar sempit */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
                gap: '16px 12px',
              }}
            >
              <DateField
                label="Tanggal Mulai"
                value={tglMulai}
                onChange={setTglMulai}
                icon=""
                error={errorTglMulai}
                required
              />
              <DateField
                label="Tanggal Selesai"
                value={tglSelesai}
                onChange={setTglSelesai}
                icon=""
                error={errorTglSelesai}
                required
              />
            </div>
          </div>
        )}

        {/* Step 2 (mode AI): Impor jadwal dari foto */}
        {step === 2 && modeAi && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '12px' }}>
            <div>
              <h2 className="typescale-headline-small" style={{ margin: '0 0 6px 0', fontWeight: 800 }}>
                Impor dari foto
              </h2>
              <p className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', margin: 0 }}>
                AI membaca foto jadwalmu dan menyiapkan semua mata kuliah serta sesinya.
              </p>
            </div>
            <ImporJadwalAi
              siapkanSemester={buatSemester}
              onBatal={() => setModeAi(false)}
              onSelesai={(r) => {
                showSnackbar({ message: `Jadwal siap! ${r.matkulBaru} mata kuliah, ${r.sesiBaru} sesi ditambahkan 🎉` });
                navigate('/');
              }}
            />
          </div>
        )}

        {/* Step 2: Mata Kuliah Pertama */}
        {step === 2 && !modeAi && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '12px' }}>
            <div>
              <h2 className="typescale-headline-small" style={{ margin: '0 0 6px 0', fontWeight: 800 }}>
                Tambah Mata Kuliah Pertama
              </h2>
              <p className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', margin: 0 }}>
                Cukup isi nama mata kuliah, kolom lainnya opsional.
              </p>
            </div>

            {/* Jalan pintas: isi otomatis dari foto */}
            <button
              type="button"
              className="bs-baris-pengaturan"
              onClick={() => {
                haptic('light');
                setModeAi(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                width: '100%',
                padding: '14px 16px',
                textAlign: 'left',
                cursor: 'pointer',
                color: 'inherit',
                fontFamily: 'var(--md-ref-typeface-plain)',
                borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
                border: '1px solid color-mix(in srgb, var(--md-sys-color-primary) 45%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--md-sys-color-primary) 8%, transparent)',
              }}
            >
              <span
                style={{
                  width: '40px',
                  height: '40px',
                  flexShrink: 0,
                  borderRadius: '50%',
                  backgroundColor: 'var(--md-sys-color-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="wand_stars" size="22px" color="var(--md-sys-color-on-primary)" />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="typescale-title-small" style={{ display: 'block', fontWeight: 700 }}>
                  Punya foto jadwal?
                </span>
                <span className="typescale-body-small" style={{ display: 'block', color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Biar AI mengisi semua mata kuliah dan jadwalmu sekaligus
                </span>
              </span>
              <Icon name="chevron_right" size="20px" color="var(--md-sys-color-outline)" />
            </button>

            <TextField
              label="Nama Mata Kuliah"
              value={namaMatkul}
              onChange={setNamaMatkul}
              placeholder="Contoh: Basis Data, Algoritma"
              required
              autoFocus
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <TextField
                label="Kode (Opsional)"
                value={kodeMatkul}
                onChange={setKodeMatkul}
                placeholder="IF2101"
              />
              <TextField
                label="SKS"
                value={sksMatkul}
                onChange={setSksMatkul}
                type="number"
              />
            </div>

            <TextField
              label="Dosen Pengampu (Opsional)"
              value={dosenMatkul}
              onChange={setDosenMatkul}
              placeholder="Nama dosen"
            />

            <TextField
              label="Ruang Default (Opsional)"
              value={ruangDefault}
              onChange={setRuangDefault}
              placeholder="Gedung B R.302"
            />
          </div>
        )}

        {/* Step 3: Sesi Jadwal */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '12px' }}>
            <div>
              <h2 className="typescale-headline-small" style={{ margin: '0 0 6px 0', fontWeight: 800 }}>
                Jadwal Kelas: {namaMatkul || 'Mata Kuliah'}
              </h2>
              <p className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)', margin: 0 }}>
                Kapan jadwal kelas ini berlangsung setiap minggunya?
              </p>
            </div>

            <Select
              label="Hari Pertemuan"
              value={String(hariSesi)}
              onChange={(val) => setHariSesi(Number(val) as any)}
              options={[
                { value: '1', label: 'Senin' },
                { value: '2', label: 'Selasa' },
                { value: '3', label: 'Rabu' },
                { value: '4', label: 'Kamis' },
                { value: '5', label: 'Jumat' },
                { value: '6', label: 'Sabtu' },
                { value: '7', label: 'Minggu' },
              ]}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <TimeField
                label="Jam Mulai"
                value={jamMulai}
                onChange={setJamMulai}
              />
              <TimeField
                label="Jam Selesai"
                value={jamSelesai}
                onChange={setJamSelesai}
              />
            </div>

            <TextField
              label="Ruangan (Opsional)"
              value={ruangSesi || ruangDefault}
              onChange={setRuangSesi}
              placeholder="R.302"
            />

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: 'var(--md-sys-typescale-label-medium-size)',
                  fontWeight: 700,
                  color: 'var(--md-sys-color-on-surface)',
                  marginBottom: '8px',
                }}
              >
                Tipe Sesi
              </label>
              <SegmentedButton
                selected={tipeSesi}
                onChange={(val) => setTipeSesi(val as any)}
                segments={[
                  { value: 'teori', label: 'Teori' },
                  { value: 'praktikum', label: 'Praktikum' },
                ]}
              />
            </div>
          </div>
        )}
      </div>

      {/* Navigasi Aksi Bawah Sticky */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          padding: '16px 20px calc(24px + env(safe-area-inset-bottom, 0px)) 20px',
          backgroundColor: 'var(--md-sys-color-surface)',
          marginTop: '24px',
        }}
      >
        {step > 0 && (
          <Button
            variant="text"
            icon="arrow_back"
            onClick={() => {
              setModeAi(false);
              gantiStep((step - 1) as any);
            }}
          >
            Kembali
          </Button>
        )}

        {step === 0 && (
          <Button
            variant="filled"
            onClick={() => gantiStep(1)}
            style={{ width: '100%', '--md-filled-button-container-height': '52px' } as CSSProperties}
          >
            Mulai
          </Button>
        )}

        {step === 1 && (
          <Button
            variant="filled"
            trailingIcon="arrow_forward"
            onClick={lanjutDariSemester}
            style={{ fontWeight: 700 }}
          >
            Lanjut
          </Button>
        )}

        {step === 2 && !modeAi && (
          <Button
            variant="filled"
            trailingIcon="arrow_forward"
            disabled={!namaMatkul.trim()}
            onClick={() => gantiStep(3)}
            style={{ fontWeight: 700 }}
          >
            Lanjut ke Jadwal
          </Button>
        )}

        {step === 3 && (
          <Button
            variant="filled"
            icon="check"
            onClick={handleSelesai}
            style={{ fontWeight: 700 }}
          >
            Selesai & Mulai
          </Button>
        )}
      </div>
    </div>
  );
}
