import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import {
  BottomSheet,
  Button,
  IconButton,
  Icon,
  StatusPill,
  showSnackbar,
} from '../../ui/index.js';
import type { MataKuliah, Tugas } from '../../data/db.js';
import { useTugas, useMatkul } from '../../data/repo/index.js';
import { apakahMendesak, apakahTerlambat } from '../../lib/tanggal.js';
import { haptic } from '../../lib/haptic.js';
import { useQuickAddStore } from '../quick-add/useQuickAddStore.js';
import { pisahkanTautan } from './teksTautan.js';
import { pisahDosen } from '../../lib/dosen.js';
import { useTugasDetailStore } from './useTugasDetailStore.js';
import { toggleSelesaiTugas, hapusTugasDenganUrungkan } from './aksiTugas.js';

interface TugasDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tugas?: Tugas;
  matkul?: MataKuliah;
  onToggleSelesai: (tugas: Tugas) => void;
  onUbah: (tugas: Tugas) => void;
  onHapus: (tugas: Tugas) => void;
}

const formatTanggalJam = (ms: number) => format(new Date(ms), "EEEE, d MMMM yyyy '·' HH:mm", { locale: localeId });

const LABEL_STATUS: Record<Tugas['status'], string> = {
  belum: 'Belum selesai',
  dikerjakan: 'Sedang dikerjakan',
  selesai: 'Selesai',
};

function BarisInfo({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
      <span
        style={{
          width: '36px',
          height: '36px',
          flexShrink: 0,
          borderRadius: 'var(--md-sys-shape-corner-medium, 12px)',
          backgroundColor: 'var(--md-sys-color-surface-container-highest)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size="20px" color="var(--md-sys-color-on-surface-variant)" />
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          className="typescale-label-medium"
          style={{ color: 'var(--md-sys-color-on-surface-variant)', marginBottom: '2px' }}
        >
          {label}
        </div>
        <div className="typescale-body-large" style={{ overflowWrap: 'anywhere' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function TeksCatatan({ teks }: { teks: string }) {
  return (
    <>
      {pisahkanTautan(teks).map((potongan, i) =>
        potongan.jenis === 'tautan' ? (
          <a
            key={i}
            href={potongan.href}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--md-sys-color-primary)', textDecoration: 'underline' }}
          >
            {potongan.isi}
          </a>
        ) : (
          <span key={i}>{potongan.isi}</span>
        )
      )}
    </>
  );
}

/**
 * Pratinjau lengkap satu tugas: judul penuh, tenggat, mata kuliah, status, dan catatan utuh.
 */
export function TugasDetailSheet({
  open,
  onOpenChange,
  tugas,
  matkul,
  onToggleSelesai,
  onUbah,
  onHapus,
}: TugasDetailSheetProps) {
  // Simpan data terakhir agar isi lembar tidak hilang saat animasi menutup (mis. setelah dihapus)
  const [tugasTerakhir, setTugasTerakhir] = useState(tugas);
  const [matkulTerakhir, setMatkulTerakhir] = useState(matkul);
  if (tugas && tugas !== tugasTerakhir) setTugasTerakhir(tugas);
  if (tugas && matkul !== matkulTerakhir) setMatkulTerakhir(matkul);

  const data = tugas ?? tugasTerakhir;
  const dataMatkul = tugas ? matkul : matkulTerakhir;

  if (!data) return null;

  const isSelesai = data.status === 'selesai';
  const terlambat = apakahTerlambat(data.tenggat, data.status);
  const mendesak = apakahMendesak(data.tenggat, data.status);
  const catatan = data.catatan?.trim();
  const warnaMatkul = dataMatkul?.warna || 'var(--md-sys-color-primary)';

  const salinCatatan = async () => {
    if (!catatan) return;
    try {
      await navigator.clipboard.writeText(catatan);
      haptic('light');
      showSnackbar({ message: 'Catatan disalin' });
    } catch {
      showSnackbar({ message: 'Gagal menyalin catatan' });
    }
  };

  const warnaHapus = {
    '--md-icon-button-icon-color': 'var(--md-sys-color-error)',
    '--md-icon-button-hover-icon-color': 'var(--md-sys-color-error)',
    '--md-icon-button-focus-icon-color': 'var(--md-sys-color-error)',
    '--md-icon-button-pressed-icon-color': 'var(--md-sys-color-error)',
  } as CSSProperties;

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span
          style={{
            display: 'block',
            overflowWrap: 'anywhere',
            textDecoration: isSelesai ? 'line-through' : 'none',
            color: isSelesai ? 'var(--md-sys-color-on-surface-variant)' : undefined,
          }}
        >
          {data.judul}
        </span>
      }
      description="Detail lengkap tugas"
      // Di layar lebar, selebar konten halaman dan berada di tengah
      style={{ maxWidth: '680px', marginInline: 'auto' }}
      footer={
        <>
          <IconButton
            icon="delete"
            ariaLabel="Hapus tugas"
            onClick={() => onHapus(data)}
            style={warnaHapus}
          />
          <div style={{ flex: 1 }} />
          <Button variant="outlined" icon="edit" onClick={() => onUbah(data)}>
            Ubah
          </Button>
          <Button
            variant="filled"
            icon={isSelesai ? 'restart_alt' : 'check'}
            onClick={() => onToggleSelesai(data)}
          >
            {isSelesai ? 'Buka lagi' : 'Selesai'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Ringkasan status */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: 'var(--md-sys-shape-corner-full, 9999px)',
              border: '1px solid var(--md-sys-color-outline-variant)',
              fontSize: 'var(--md-sys-typescale-label-medium-size, 12px)',
              fontWeight: 700,
              maxWidth: '100%',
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
              {dataMatkul?.nama || 'Mata Kuliah'}
            </span>
          </span>
          {isSelesai ? (
            <StatusPill status="selesai" size="medium" />
          ) : terlambat ? (
            <StatusPill status="terlambat" size="medium" />
          ) : mendesak ? (
            <StatusPill status="mendesak" size="medium" />
          ) : null}
          {data.prioritas && <StatusPill status="penting" size="medium" />}
        </div>

        {/* Info utama */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <BarisInfo icon="event" label="Tenggat">
            {data.tenggat ? (
              <>
                <span className="tabular">{formatTanggalJam(data.tenggat)}</span>
                {!isSelesai && (
                  <div
                    className="typescale-body-medium"
                    style={{
                      marginTop: '2px',
                      fontWeight: 600,
                      color: terlambat
                        ? 'var(--kk-status-terlambat)'
                        : mendesak
                        ? 'var(--kk-status-mendesak)'
                        : 'var(--md-sys-color-on-surface-variant)',
                    }}
                  >
                    {terlambat ? 'Terlambat ' : 'Sisa '}
                    {formatDistanceToNowStrict(new Date(data.tenggat), { locale: localeId })}
                  </div>
                )}
              </>
            ) : (
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Tanpa tenggat</span>
            )}
          </BarisInfo>

          <BarisInfo icon="menu_book" label="Mata kuliah">
            {dataMatkul?.nama || 'Mata Kuliah'}
            {dataMatkul?.kode && (
              <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}> · {dataMatkul.kode}</span>
            )}
            {pisahDosen(dataMatkul?.dosen).map((nama) => (
              <div key={nama} className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                {nama}
              </div>
            ))}
          </BarisInfo>

          <BarisInfo icon="task_alt" label="Status">
            {LABEL_STATUS[data.status]}
            {isSelesai && data.selesaiPada && (
              <div className="typescale-body-medium" style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>
                {formatTanggalJam(data.selesaiPada)}
              </div>
            )}
          </BarisInfo>
        </div>

        {/* Catatan lengkap */}
        <section>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '8px',
              minHeight: '40px',
            }}
          >
            <h3 className="typescale-title-small" style={{ margin: 0, fontWeight: 700 }}>
              Catatan
            </h3>
            {catatan && (
              <IconButton icon="content_copy" ariaLabel="Salin catatan" onClick={salinCatatan} />
            )}
          </div>
          <div
            className="typescale-body-large"
            style={{
              padding: '14px 16px',
              borderRadius: 'var(--md-sys-shape-corner-large, 16px)',
              backgroundColor: 'var(--md-sys-color-surface-container-high)',
              color: catatan ? 'var(--md-sys-color-on-surface)' : 'var(--md-sys-color-on-surface-variant)',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              lineHeight: 1.55,
              userSelect: 'text',
            }}
          >
            {catatan ? <TeksCatatan teks={catatan} /> : 'Belum ada catatan untuk tugas ini.'}
          </div>
        </section>

        {data.label && data.label.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {data.label.map((l) => (
              <StatusPill key={l} status="info" icon="bookmark" label={l} size="medium" />
            ))}
          </div>
        )}

        <div
          className="typescale-body-small"
          style={{ color: 'var(--md-sys-color-on-surface-variant)', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Icon name="history" size="14px" />
          Dicatat {format(new Date(data.dibuatPada), "d MMMM yyyy '·' HH:mm", { locale: localeId })}
        </div>
      </div>
    </BottomSheet>
  );
}

/**
 * Pratinjau tugas global: dipasang sekali di App dan dibuka lewat useTugasDetailStore
 * dari layar mana pun (Tugas, Hari Ini, Detail Mata Kuliah).
 */
export function TugasDetailSheetGlobal() {
  const { tugasId, terbuka, tutupDetail } = useTugasDetailStore();
  const openEditTugas = useQuickAddStore((s) => s.openEditTugas);
  const tugas = useTugas(tugasId ?? undefined);
  const matkul = useMatkul(tugas?.matkulId);

  return (
    <TugasDetailSheet
      open={terbuka && !!tugas}
      onOpenChange={(open) => {
        if (!open) tutupDetail();
      }}
      tugas={tugas}
      matkul={matkul}
      onToggleSelesai={(t) => {
        haptic('success');
        tutupDetail();
        toggleSelesaiTugas(t);
      }}
      onUbah={(t) => {
        tutupDetail();
        // Tunggu lembar detail selesai menutup sebelum membuka form ubah
        window.setTimeout(() => openEditTugas(t), 300);
      }}
      onHapus={(t) => {
        haptic('warning');
        tutupDetail();
        hapusTugasDenganUrungkan(t);
      }}
    />
  );
}
