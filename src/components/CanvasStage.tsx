import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type {
  BackgroundAsset,
  BatchDataset,
  LayoutSettings,
  OverlayLayer,
  SheetSyncConfig,
  SnapGuide,
  TextLayer,
} from '../types';
import {
  applyTextTransform,
  computeSmartSnap,
  CSS_PX_PER_MM,
  MM_PER_INCH,
  PT_TO_MM,
  resolveVariables,
  round2,
} from '../utils/geometry';

interface CanvasStageProps {
  layout: LayoutSettings;
  background: BackgroundAsset | null;
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  batchData: BatchDataset;
  activeRowIndex: number;
  sheetSync?: SheetSyncConfig | null;
  isSheetAuthed?: boolean;
  onOpenBatchData?: () => void;
  onChangeRowIndex: (index: number) => void;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayerLive: (id: string, patch: Partial<OverlayLayer>) => void;
  onCommitHistory: () => void;
  onToggleGuideVisible: () => void;
  onDropBlankFile: (file: File) => void;
}

const RULER_SIZE = 24;

type DragState = {
  mode: 'move' | 'resize-se' | 'resize-e' | 'resize-s';
  layerId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  moved: boolean;
};

export function CanvasStage({
  layout,
  background,
  layers,
  selectedLayerId,
  batchData,
  activeRowIndex,
  sheetSync,
  isSheetAuthed,
  onOpenBatchData,
  onChangeRowIndex,
  onSelectLayer,
  onUpdateLayerLive,
  onCommitHistory,
  onToggleGuideVisible,
  onDropBlankFile,
}: CanvasStageProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(0.78);
  const [autoFitDone, setAutoFitDone] = useState(false);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const dragRef = useRef<DragState | null>(null);

  const activeRow = batchData.rows[activeRowIndex];
  const pxPerMm = CSS_PX_PER_MM * zoom;
  const paperWidthPx = layout.widthMm * pxPerMm;
  const paperHeightPx = layout.heightMm * pxPerMm;

  const fitToViewport = () => {
    const el = viewportRef.current;
    if (!el) return;
    const availW = el.clientWidth - (layout.showRuler ? RULER_SIZE : 0) - 72;
    const availH = el.clientHeight - (layout.showRuler ? RULER_SIZE : 0) - 96;
    if (availW <= 40 || availH <= 40) return;
    const zx = availW / (layout.widthMm * CSS_PX_PER_MM);
    const zy = availH / (layout.heightMm * CSS_PX_PER_MM);
    const nextZoom = Math.max(0.25, Math.min(2.0, Math.min(zx, zy)));
    setZoom(Number(nextZoom.toFixed(2)));
  };

  useEffect(() => {
    if (!autoFitDone) {
      fitToViewport();
      setAutoFitDone(true);
    }
  }, [autoFitDone]);

  useEffect(() => {
    fitToViewport();
  }, [layout.widthMm, layout.heightMm]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const dxMm = (e.clientX - drag.startClientX) / pxPerMm;
      const dyMm = (e.clientY - drag.startClientY) / pxPerMm;
      if (Math.abs(dxMm) > 0.05 || Math.abs(dyMm) > 0.05) {
        drag.moved = true;
      }

      if (drag.mode === 'move') {
        const rawX = drag.origX + dxMm;
        const rawY = drag.origY + dyMm;
        const snap = computeSmartSnap(
          drag.layerId,
          rawX,
          rawY,
          drag.origW,
          drag.origH,
          layout,
          layers
        );
        setSnapGuides(snap.guides);
        onUpdateLayerLive(drag.layerId, { xMm: snap.xMm, yMm: snap.yMm });
      } else {
        const nextW =
          drag.mode === 'resize-s' ? drag.origW : Math.max(12, round2(drag.origW + dxMm));
        const nextH =
          drag.mode === 'resize-e' ? drag.origH : Math.max(6, round2(drag.origH + dyMm));
        onUpdateLayerLive(drag.layerId, { widthMm: nextW, heightMm: nextH });
        setSnapGuides([]);
      }
    };

    const handlePointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      setSnapGuides([]);
      if (drag.moved) {
        onCommitHistory();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [layout, layers, pxPerMm, onUpdateLayerLive, onCommitHistory]);

  const startDrag = (
    e: React.PointerEvent,
    layer: OverlayLayer,
    mode: DragState['mode']
  ) => {
    if (layer.locked || editingLayerId === layer.id) return;
    e.stopPropagation();
    onSelectLayer(layer.id);
    dragRef.current = {
      mode,
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.xMm,
      origY: layer.yMm,
      origW: layer.widthMm,
      origH: layer.heightMm,
      moved: false,
    };
  };

  // Compute physical actual size in mm if Background Fit is 'actual'
  const actualImgStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!background || layout.backgroundFit !== 'actual') return undefined;
    const dpi = background.dpi || 96;
    const wMm = (background.naturalWidth / dpi) * MM_PER_INCH;
    const hMm = (background.naturalHeight / dpi) * MM_PER_INCH;
    return {
      width: `${wMm * pxPerMm}px`,
      height: `${hMm * pxPerMm}px`,
      maxWidth: 'none',
      maxHeight: 'none',
    };
  }, [background, layout.backgroundFit, pxPerMm]);

  // Ruler ticks calculation based on measurement unit
  const rulerTicksX = useMemo(() => buildRulerTicks(layout.widthMm, layout.unit, pxPerMm), [
    layout.widthMm,
    layout.unit,
    pxPerMm,
  ]);
  const rulerTicksY = useMemo(() => buildRulerTicks(layout.heightMm, layout.unit, pxPerMm), [
    layout.heightMm,
    layout.unit,
    pxPerMm,
  ]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragOverFile) setIsDragOverFile(true);
  };
  const handleDragLeave = () => setIsDragOverFile(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onDropBlankFile(file);
  };

  return (
    <section
      className="flex-1 min-w-0 flex flex-col glass-panel rounded-2xl overflow-hidden relative no-print"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Top Canvas Utility Strip */}
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-slate-400/15 bg-slate-950/35 shrink-0">
        <div className="flex items-center gap-3 text-xs text-slate-300 min-w-0">
          <span className="font-mono tabular-nums whitespace-nowrap text-slate-200">
            {layout.presetId} · {layout.widthMm} × {layout.heightMm} mm
          </span>
          {(layout.offsetXMm !== 0 || layout.offsetYMm !== 0) && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono tabular-nums text-cyan-300 whitespace-nowrap">
                Offset {layout.offsetXMm >= 0 ? `+${layout.offsetXMm}` : layout.offsetXMm},{' '}
                {layout.offsetYMm >= 0 ? `+${layout.offsetYMm}` : layout.offsetYMm} mm
              </span>
            </>
          )}
          {sheetSync && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenBatchData}
                className={`flex items-center gap-1.5 transition-colors whitespace-nowrap font-mono tabular-nums ${
                  isSheetAuthed
                    ? 'text-emerald-300 hover:text-emerald-200'
                    : 'text-amber-300 hover:text-amber-200'
                }`}
                title={
                  isSheetAuthed
                    ? `Sinkron Google Sheets: ${sheetSync.spreadsheetTitle}`
                    : `Spreadsheet tersimpan (${sheetSync.spreadsheetTitle}). Klik untuk menyambungkan ulang sinkron otomatis.`
                }
              >
                <RefreshCw
                  className={`w-3 h-3 ${isSheetAuthed && sheetSync.isSyncing ? 'animate-spin' : ''}`}
                />
                <span>
                  {isSheetAuthed
                    ? sheetSync.lastSyncedAt
                      ? `Sheets ${sheetSync.lastSyncedAt}`
                      : 'Sheets aktif'
                    : 'Sheets · sambungkan ulang'}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Batch row switcher */}
        {batchData.rows.length > 0 && (
          <div className="flex items-center gap-1.5 bg-slate-900/70 border border-slate-400/15 rounded-xl px-1.5 py-1 shrink-0">
            <button
              type="button"
              onClick={() => onChangeRowIndex(Math.max(0, activeRowIndex - 1))}
              disabled={activeRowIndex === 0}
              aria-label="Data sebelumnya"
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-400/15 disabled:opacity-30"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono tabular-nums text-slate-200 px-1.5 whitespace-nowrap">
              Data {activeRowIndex + 1} / {batchData.rows.length}
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeRowIndex(Math.min(batchData.rows.length - 1, activeRowIndex + 1))
              }
              disabled={activeRowIndex >= batchData.rows.length - 1}
              aria-label="Data berikutnya"
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-400/15 disabled:opacity-30"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Guide visibility + Zoom controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleGuideVisible}
            title="Sembunyikan / tampilkan gambar blangko di editor"
            className={`px-2.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              layout.showGuideInEditor
                ? 'bg-slate-800/70 border border-slate-400/18 text-slate-200 hover:bg-slate-700/70'
                : 'bg-cyan-500/20 border border-cyan-400/45 text-cyan-200'
            }`}
          >
            {layout.showGuideInEditor ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>Panduan</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>Mode Overlay</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-1 bg-slate-900/70 border border-slate-400/15 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))))}
              aria-label="Perkecil"
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-400/15"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono tabular-nums text-slate-200 w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.1).toFixed(2))))}
              aria-label="Perbesar"
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-400/15"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={fitToViewport}
              title="Pas di layar"
              aria-label="Pas di layar"
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-400/15"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Workspace Desk */}
      <div
        ref={viewportRef}
        className="flex-1 overflow-auto studio-scroll canvas-desk-grid flex items-center justify-center p-8 relative"
        onPointerDown={() => {
          onSelectLayer(null);
          setEditingLayerId(null);
        }}
      >
        <div
          className="relative shrink-0"
          style={{
            paddingLeft: layout.showRuler ? RULER_SIZE : 0,
            paddingTop: layout.showRuler ? RULER_SIZE : 0,
          }}
        >
          {/* Ruler corner badge */}
          {layout.showRuler && (
            <div
              className="absolute top-0 left-0 flex items-center justify-center text-[9px] font-mono text-slate-400 bg-slate-900/90 border-r border-b border-slate-500/30 rounded-tl-md"
              style={{ width: RULER_SIZE, height: RULER_SIZE }}
            >
              {layout.unit}
            </div>
          )}

          {/* Top Horizontal Ruler */}
          {layout.showRuler && (
            <div
              className="absolute top-0 bg-slate-900/90 border-b border-slate-500/30 overflow-hidden select-none"
              style={{ left: RULER_SIZE, width: paperWidthPx, height: RULER_SIZE }}
            >
              {rulerTicksX.map((t, i) => (
                <div
                  key={i}
                  className="absolute bottom-0 border-l border-slate-400/45"
                  style={{
                    left: t.posPx,
                    height: t.major ? 20 : t.medium ? 9 : 5,
                  }}
                >
                  {t.label && (
                    <span className="absolute top-0.5 left-1 text-[9px] font-mono tabular-nums text-slate-300 leading-none whitespace-nowrap">
                      {t.label}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Left Vertical Ruler */}
          {layout.showRuler && (
            <div
              className="absolute left-0 bg-slate-900/90 border-r border-slate-500/30 overflow-hidden select-none"
              style={{ top: RULER_SIZE, width: RULER_SIZE, height: paperHeightPx }}
            >
              {rulerTicksY.map((t, i) => (
                <div
                  key={i}
                  className="absolute right-0 border-t border-slate-400/45"
                  style={{
                    top: t.posPx,
                    width: t.major ? 20 : t.medium ? 9 : 5,
                  }}
                >
                  {t.label && (
                    <span
                      className="absolute top-1 left-0.5 text-[8px] font-mono tabular-nums text-slate-300 leading-none whitespace-nowrap"
                      style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                    >
                      {t.label}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Physical 1:1 Paper Sheet */}
          <div
            className="relative bg-white overflow-hidden"
            style={{
              width: paperWidthPx,
              height: paperHeightPx,
              boxShadow: '0 28px 70px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(148, 163, 224, 0.25)',
            }}
          >
            {/* Background Guide Layer (never printed!) */}
            {background && layout.showGuideInEditor && (
              <div
                className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden"
                style={{ opacity: layout.guideOpacity / 100 }}
              >
                <img
                  src={background.src}
                  alt={background.name}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={
                    layout.backgroundFit === 'actual'
                      ? actualImgStyle
                      : {
                          width: '100%',
                          height: '100%',
                          objectFit: layout.backgroundFit === 'stretch' ? 'fill' : 'contain',
                        }
                  }
                />
              </div>
            )}

            {/* Print Alignment Grid */}
            {layout.showGrid && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: `
                    linear-gradient(to right, rgba(56, 189, 248, 0.24) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(56, 189, 248, 0.24) 1px, transparent 1px)
                  `,
                  backgroundSize: `${10 * pxPerMm}px ${10 * pxPerMm}px`,
                }}
              >
                <div
                  className="absolute top-0 bottom-0 border-l border-indigo-500/45 border-dashed"
                  style={{ left: '50%' }}
                />
                <div
                  className="absolute left-0 right-0 border-t border-indigo-500/45 border-dashed"
                  style={{ top: '50%' }}
                />
              </div>
            )}

            {/* Safe Margin Dashed Guide */}
            {layout.showMargins && (
              <div
                className="absolute border border-dashed border-cyan-500/70 pointer-events-none"
                style={{
                  top: layout.margins.top * pxPerMm,
                  right: layout.margins.right * pxPerMm,
                  bottom: layout.margins.bottom * pxPerMm,
                  left: layout.margins.left * pxPerMm,
                }}
              />
            )}

            {/* Magnetic Smart Snap Guides */}
            {snapGuides.map((g, idx) =>
              g.axis === 'x' ? (
                <div
                  key={`gx-${idx}`}
                  className="absolute top-0 bottom-0 pointer-events-none z-30"
                  style={{
                    left: g.posMm * pxPerMm,
                    borderLeft: `1px solid ${g.kind === 'center' ? '#06b6d4' : '#6366f1'}`,
                  }}
                />
              ) : (
                <div
                  key={`gy-${idx}`}
                  className="absolute left-0 right-0 pointer-events-none z-30"
                  style={{
                    top: g.posMm * pxPerMm,
                    borderTop: `1px solid ${g.kind === 'center' ? '#06b6d4' : '#6366f1'}`,
                  }}
                />
              )
            )}

            {/* Overlay Layers (Text & Signature) */}
            {layers.map((layer) => {
              if (!layer.visible) return null;
              const isSelected = layer.id === selectedLayerId;
              const isEditing = editingLayerId === layer.id;

              return (
                <div
                  key={layer.id}
                  onPointerDown={(e) => startDrag(e, layer, 'move')}
                  onDoubleClick={(e) => {
                    if (layer.kind === 'text' && !layer.locked) {
                      e.stopPropagation();
                      setEditingLayerId(layer.id);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: layer.xMm * pxPerMm,
                    top: layer.yMm * pxPerMm,
                    width: layer.widthMm * pxPerMm,
                    height: layer.heightMm * pxPerMm,
                    cursor: layer.locked ? 'not-allowed' : isEditing ? 'text' : 'move',
                  }}
                  className={`group z-10 ${
                    isSelected
                      ? 'ring-2 ring-cyan-500 ring-offset-0'
                      : 'hover:ring-1 hover:ring-indigo-400/70'
                  }`}
                >
                  {layer.kind === 'text' ? (
                    isEditing ? (
                      <InlineTextEditor
                        layer={layer}
                        pxPerMm={pxPerMm}
                        onChange={(text) => onUpdateLayerLive(layer.id, { text })}
                        onFinish={() => {
                          setEditingLayerId(null);
                          onCommitHistory();
                        }}
                      />
                    ) : (
                      <div
                        className="w-full h-full overflow-hidden select-none whitespace-pre-wrap break-words"
                        style={{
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
                          resolveVariables(layer.text, activeRow, true),
                          layer.textTransform
                        ) || (
                          <span className="opacity-35 italic">Klik 2× untuk menulis...</span>
                        )}
                      </div>
                    )
                  ) : (
                    <img
                      src={layer.src}
                      alt={layer.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain pointer-events-none select-none"
                      style={{ opacity: layer.opacity / 100 }}
                    />
                  )}

                  {/* Lock indicator */}
                  {layer.locked && isSelected && (
                    <div className="absolute -top-5 left-0 bg-slate-900/90 text-cyan-300 text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 font-medium pointer-events-none">
                      <Lock className="w-2.5 h-2.5" />
                      <span>Terkunci</span>
                    </div>
                  )}

                  {/* Resize handles when selected and unlocked */}
                  {isSelected && !layer.locked && !isEditing && (
                    <>
                      <div
                        onPointerDown={(e) => startDrag(e, layer, 'resize-e')}
                        className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-5 bg-white border border-cyan-600 rounded-sm cursor-ew-resize shadow"
                      />
                      <div
                        onPointerDown={(e) => startDrag(e, layer, 'resize-s')}
                        className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-5 h-2.5 bg-white border border-cyan-600 rounded-sm cursor-ns-resize shadow"
                      />
                      <div
                        onPointerDown={(e) => startDrag(e, layer, 'resize-se')}
                        className="absolute -right-1.5 -bottom-1.5 w-3 h-3 bg-cyan-500 border-2 border-white rounded-sm cursor-nwse-resize shadow"
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* File Drag-and-Drop Overlay */}
        {isDragOverFile && (
          <div className="absolute inset-4 rounded-2xl border-2 border-dashed border-cyan-400 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center z-40 pointer-events-none">
            <div className="text-center">
              <p className="text-base font-semibold text-white">Lepaskan file blangko di sini</p>
              <p className="text-xs text-cyan-200 mt-1">Mendukung JPG, PNG, atau PDF (halaman pertama)</p>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Bottom Hint Bar */}
      <div className="px-4 py-1.5 border-t border-slate-400/12 bg-slate-950/35 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
        <span>
          Geser layer untuk snap magnetik · Klik 2× teks untuk edit · Panah keyboard untuk geser halus 0.5 mm
        </span>
        {background && (
          <span className="truncate max-w-[260px] font-mono text-slate-300">
            {background.name} · {background.dpi} DPI
          </span>
        )}
      </div>
    </section>
  );
}

function InlineTextEditor({
  layer,
  pxPerMm,
  onChange,
  onFinish,
}: {
  layer: TextLayer;
  pxPerMm: number;
  onChange: (value: string) => void;
  onFinish: () => void;
}) {
  return (
    <textarea
      autoFocus
      value={layer.text}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onFinish}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onFinish();
        }
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className="w-full h-full bg-white/85 outline-none resize-none p-0 overflow-hidden"
      style={{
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
    />
  );
}

interface RulerTick {
  posPx: number;
  major: boolean;
  medium: boolean;
  label?: string;
}

function buildRulerTicks(totalMm: number, unit: 'mm' | 'cm' | 'in', pxPerMm: number): RulerTick[] {
  const ticks: RulerTick[] = [];
  if (unit === 'in') {
    const stepMm = MM_PER_INCH / 4; // quarter inch
    const count = Math.floor(totalMm / stepMm);
    for (let i = 0; i <= count; i++) {
      const major = i % 4 === 0;
      const medium = i % 2 === 0 && !major;
      ticks.push({
        posPx: i * stepMm * pxPerMm,
        major,
        medium,
        label: major ? String(i / 4) : undefined,
      });
    }
    return ticks;
  }

  const stepMm = unit === 'cm' ? 2 : 5;
  const count = Math.floor(totalMm / stepMm);
  for (let i = 0; i <= count; i++) {
    const mm = i * stepMm;
    const major = unit === 'cm' ? mm % 10 === 0 : mm % 20 === 0;
    const medium = !major && mm % 10 === 0;
    const label = major ? (unit === 'cm' ? String(mm / 10) : String(mm)) : undefined;
    ticks.push({ posPx: mm * pxPerMm, major, medium, label });
  }
  return ticks;
}
