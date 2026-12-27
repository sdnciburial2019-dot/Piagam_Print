import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Printer, X } from 'lucide-react';
import type { BatchDataset, LayoutSettings, OverlayLayer } from '../../types';
import { applyTextTransform, CSS_PX_PER_MM, PT_TO_MM, resolveVariables } from '../../utils/geometry';

interface PrintPreviewModalProps {
  layout: LayoutSettings;
  layers: OverlayLayer[];
  batchData: BatchDataset;
  activeRowIndex: number;
  isExportingPdf: boolean;
  onClose: () => void;
  onPrint: (scope: 'current' | 'all') => void;
  onExportPdf: (scope: 'current' | 'all') => void;
}

export function PrintPreviewModal({
  layout,
  layers,
  batchData,
  activeRowIndex,
  isExportingPdf,
  onClose,
  onPrint,
  onExportPdf,
}: PrintPreviewModalProps) {
  const [scope, setScope] = useState<'current' | 'all'>(
    batchData.rows.length > 1 ? 'all' : 'current'
  );
  const [previewIdx, setPreviewIdx] = useState<number>(activeRowIndex);

  const previewRow = batchData.rows[previewIdx];
  const totalCount = batchData.rows.length || 1;

  // Compute comfortable preview scale so paper always fits neatly inside the modal
  const maxW = 680;
  const maxH = 420;
  const scale = Math.min(
    maxW / (layout.widthMm * CSS_PX_PER_MM),
    maxH / (layout.heightMm * CSS_PX_PER_MM)
  );
  const pxPerMm = CSS_PX_PER_MM * scale;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md no-print">
      <div className="glass-panel rounded-2xl w-full max-w-[820px] max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-400/15">
          <div>
            <h2 className="text-base font-semibold text-white">Pratinjau Cetak Overlay</h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
              {layout.presetId} · {layout.widthMm} × {layout.heightMm} mm · Offset X{' '}
              {layout.offsetXMm >= 0 ? `+${layout.offsetXMm}` : layout.offsetXMm} / Y{' '}
              {layout.offsetYMm >= 0 ? `+${layout.offsetYMm}` : layout.offsetYMm} mm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-400/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simulated pure white paper (no blank image!) */}
        <div className="flex-1 overflow-auto studio-scroll p-6 canvas-desk-grid flex flex-col items-center justify-center gap-4">
          <div
            className="relative bg-white overflow-hidden shrink-0"
            style={{
              width: layout.widthMm * pxPerMm,
              height: layout.heightMm * pxPerMm,
              boxShadow: '0 22px 54px rgba(0,0,0,0.65)',
            }}
          >
            {layers.map((layer) => {
              if (!layer.visible) return null;
              const leftPx = (layer.xMm + layout.offsetXMm) * pxPerMm;
              const topPx = (layer.yMm + layout.offsetYMm) * pxPerMm;

              if (layer.kind === 'signature') {
                return (
                  <img
                    key={layer.id}
                    src={layer.src}
                    alt=""
                    className="object-contain pointer-events-none"
                    style={{
                      position: 'absolute',
                      left: leftPx,
                      top: topPx,
                      width: layer.widthMm * pxPerMm,
                      height: layer.heightMm * pxPerMm,
                      opacity: layer.opacity / 100,
                    }}
                  />
                );
              }

              return (
                <div
                  key={layer.id}
                  className="whitespace-pre-wrap break-words overflow-hidden"
                  style={{
                    position: 'absolute',
                    left: leftPx,
                    top: topPx,
                    width: layer.widthMm * pxPerMm,
                    height: layer.heightMm * pxPerMm,
                    fontFamily: `"${layer.fontFamily}", sans-serif`,
                    fontSize: `${layer.fontSizePt * PT_TO_MM * pxPerMm}px`,
                    fontWeight: layer.bold ? 700 : 400,
                    fontStyle: layer.italic ? 'italic' : 'normal',
                    textDecoration: layer.underline ? 'underline' : 'none',
                    color: layer.color,
                    lineHeight: layer.lineHeight,
                    letterSpacing: `${layer.letterSpacingEm}em`,
                    textAlign: layer.align,
                  }}
                >
                  {applyTextTransform(
                    resolveVariables(layer.text, previewRow, false),
                    layer.textTransform
                  )}
                </div>
              );
            })}
          </div>

          {batchData.rows.length > 1 && (
            <div className="flex items-center gap-2 bg-slate-900/75 border border-slate-400/15 rounded-xl px-2 py-1">
              <button
                type="button"
                disabled={previewIdx === 0}
                onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                className="p-1 rounded-lg text-slate-300 hover:bg-slate-400/15 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-200 px-2">
                Halaman {previewIdx + 1} / {totalCount}
              </span>
              <button
                type="button"
                disabled={previewIdx >= totalCount - 1}
                onClick={() => setPreviewIdx((i) => Math.min(totalCount - 1, i + 1))}
                className="p-1 rounded-lg text-slate-300 hover:bg-slate-400/15 disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Mandatory Print Precision Reminder from PRD */}
          <div className="w-full max-w-[680px] rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100 leading-relaxed">
            <strong>Pengingat Presisi Cetak:</strong> Pastikan skala printer diatur ke{' '}
            <strong>100% / Actual Size</strong> dan ukuran kertas di driver printer sama dengan
            layout kanvas ({layout.widthMm} × {layout.heightMm} mm).
          </div>
        </div>

        {/* Footer controls */}
        <div className="px-5 py-4 border-t border-slate-400/15 bg-slate-950/45 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/75 border border-slate-400/15">
            <button
              type="button"
              onClick={() => setScope('current')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                scope === 'current'
                  ? 'bg-indigo-500/35 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Halaman Ini Saja
            </button>
            <button
              type="button"
              disabled={batchData.rows.length <= 1}
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
                scope === 'all'
                  ? 'bg-indigo-500/35 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Semua Data ({totalCount})
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() => onExportPdf(scope)}
              className="clay-btn px-4 py-2 rounded-xl text-xs font-semibold text-slate-100 flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-cyan-300" />
              <span>{isExportingPdf ? 'Menyiapkan PDF...' : 'Export PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => onPrint(scope)}
              className="clay-btn-primary px-5 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Sekarang</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
