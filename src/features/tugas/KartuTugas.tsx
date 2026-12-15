import { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { Icon, StatusPill, type StatusPillType } from '../../ui/index.js';
import type { MataKuliah, Tugas } from '../../data/db.js';
import { formatTenggat, apakahTerlambat, apakahMendesak } from '../../lib/tanggal.js';
import { haptic } from '../../lib/haptic.js';

/** Jarak geser (px) yang memicu aksi selesai/hapus */
const AMBANG_GESER = 80;

function statusTenggat(tugas: Tugas): StatusPillType {
  if (tugas.status === 'selesai') return 'selesai';
  if (apakahTerlambat(tugas.tenggat, tugas.status)) return 'terlambat';
  if (apakahMendesak(tugas.tenggat, tugas.status)) return 'mendesak';
  return 'netral';
}

export interface KartuTugasProps {
  tugas: Tugas;
  matkul?: MataKuliah;
  onBuka: (tugas: Tugas) => void;
  onToggleSelesai: (tugas: Tugas) => void;
  onHapus: (tugas: Tugas) => void;
  reduceMotion: boolean;
}

/** Kartu tugas: ketuk untuk pratinjau, centang untuk selesai, geser kanan/kiri untuk selesai/hapus. */
export function KartuTugas({ tugas, matkul, onBuka, onToggleSelesai, onHapus, reduceMotion }: KartuTugasProps) {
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
