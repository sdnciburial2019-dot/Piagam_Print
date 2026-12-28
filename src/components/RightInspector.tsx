import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Download,
  FolderUp,
  Italic,
  Lock,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  Underline,
  Unlock,
} from 'lucide-react';
import { PAPER_PRESETS } from '../constants';
import type {
  BackgroundAsset,
  BackgroundFit,
  FontOption,
  LayoutSettings,
  MeasurementUnit,
  OverlayLayer,
  PaperPresetId,
  TextLayer,
  TextTransformMode,
} from '../types';
import { mmToUnit, round2, unitToMm } from '../utils/geometry';

interface RightInspectorProps {
  layout: LayoutSettings;
  background: BackgroundAsset | null;
  selectedLayer: OverlayLayer | null;
  fonts: FontOption[];
  variables: string[];
  localFontSupported: boolean;
  isExportingPdf: boolean;
  onScanLocalFonts: () => void;
  onUploadCustomFont: (files: FileList | File) => void;
  onUpdateLayout: (patch: Partial<LayoutSettings>) => void;
  onSelectPresetPaper: (presetId: PaperPresetId) => void;
  onToggleOrientation: (orientation: 'landscape' | 'portrait') => void;
  onAutoMatchOrientation: () => void;
  onUpdateLayer: (id: string, patch: Partial<OverlayLayer>, commit?: boolean) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onInsertVariable: (varName: string) => void;
  onOpenPrintPreview: () => void;
  onExportPdf: () => void;
  onOpenPresets: () => void;
  onSaveData: () => void;
}

const COLOR_SWATCHES = ['#0f172a', '#1e3a8a', '#7c2d12', '#14532d', '#854d0e', '#334155', '#000000'];

export function RightInspector({
  layout,
  background,
  selectedLayer,
  fonts,
  variables,
  localFontSupported,
  isExportingPdf,
  onScanLocalFonts,
  onUploadCustomFont,
  onUpdateLayout,
  onSelectPresetPaper,
  onToggleOrientation,
  onAutoMatchOrientation,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onInsertVariable,
  onOpenPrintPreview,
  onExportPdf,
  onOpenPresets,
  onSaveData,
}: RightInspectorProps) {
  const [activeTab, setActiveTab] = useState<'props' | 'layout'>('props');
  const fontInputRef = useRef<HTMLInputElement>(null);

  const unit = layout.unit;
  const displayVal = (mm: number) => round2(mmToUnit(mm, unit));

  const updateDimension = (field: 'widthMm' | 'heightMm', rawValue: string) => {
    const parsed = parseFloat(rawValue);
    if (Number.isNaN(parsed) || parsed <= 0) return;
    const mm = Math.max(20, Math.min(1200, round2(unitToMm(parsed, unit))));
    onUpdateLayout({
      presetId: 'Custom',
      [field]: mm,
      orientation:
        field === 'widthMm'
          ? mm >= layout.heightMm
            ? 'landscape'
            : 'portrait'
          : layout.widthMm >= mm
          ? 'landscape'
          : 'portrait',
    });
  };

  return (
    <aside className="glass-panel rounded-2xl w-[308px] shrink-0 flex flex-col overflow-hidden no-print">
      {/* Segmented Inspector Tabs */}
      <div className="p-2.5 border-b border-slate-400/15 shrink-0">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950/55 border border-slate-400/12">
          <button
            type="button"
            onClick={() => setActiveTab('props')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'props'
                ? 'bg-indigo-500/30 text-white shadow-sm border border-indigo-400/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Properti Layer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('layout')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'layout'
                ? 'bg-indigo-500/30 text-white shadow-sm border border-indigo-400/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Layout & Panduan
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {activeTab === 'props' ? (
          selectedLayer ? (
            <>
              {/* Layer header + actions */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-400/15">
                <input
                  type="text"
                  value={selectedLayer.name}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { name: e.target.value }, false)}
                  onBlur={() => onUpdateLayer(selectedLayer.id, { name: selectedLayer.name }, true)}
                  aria-label="Nama layer"
                  className="clay-input flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white"
                />
                <button
                  type="button"
                  title={selectedLayer.locked ? 'Buka kunci' : 'Kunci posisi'}
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, { locked: !selectedLayer.locked }, true)
                  }
                  className="clay-btn p-1.5 rounded-lg text-slate-200"
                >
                  {selectedLayer.locked ? (
                    <Lock className="w-3.5 h-3.5 text-cyan-300" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  title="Duplikat layer"
                  onClick={() => onDuplicateLayer(selectedLayer.id)}
                  className="clay-btn p-1.5 rounded-lg text-slate-200"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Hapus layer"
                  onClick={() => onDeleteLayer(selectedLayer.id)}
                  className="clay-btn p-1.5 rounded-lg text-rose-300 hover:border-rose-400/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {selectedLayer.kind === 'text' ? (
                <TextLayerControls
                  layer={selectedLayer}
                  fonts={fonts}
                  variables={variables}
                  localFontSupported={localFontSupported}
                  fontInputRef={fontInputRef}
                  onScanLocalFonts={onScanLocalFonts}
                  onUploadCustomFont={onUploadCustomFont}
                  onUpdate={(patch, commit = false) =>
                    onUpdateLayer(selectedLayer.id, patch, commit)
                  }
                  onInsertVariable={onInsertVariable}
                />
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-300 font-medium">Opasitas Tanda Tangan</span>
                      <span className="font-mono tabular-nums text-cyan-300">
                        {selectedLayer.opacity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={selectedLayer.opacity}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          { opacity: Number(e.target.value) },
                          false
                        )
                      }
                      onMouseUp={() =>
                        onUpdateLayer(selectedLayer.id, { opacity: selectedLayer.opacity }, true)
                      }
                      className="clay-slider w-full"
                    />
                  </div>
                </div>
              )}

              {/* Exact geometry in mm */}
              <div className="pt-3 border-t border-slate-400/15 space-y-2.5">
                <p className="text-xs font-semibold text-slate-200">Posisi & Ukuran (mm)</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <NumericField
                    label="X"
                    value={selectedLayer.xMm}
                    step={0.5}
                    onChange={(v) => onUpdateLayer(selectedLayer.id, { xMm: v }, true)}
                  />
                  <NumericField
                    label="Y"
                    value={selectedLayer.yMm}
                    step={0.5}
                    onChange={(v) => onUpdateLayer(selectedLayer.id, { yMm: v }, true)}
                  />
                  <NumericField
                    label="Lebar"
                    value={selectedLayer.widthMm}
                    min={10}
                    step={1}
                    onChange={(v) => onUpdateLayer(selectedLayer.id, { widthMm: Math.max(10, v) }, true)}
                  />
                  <NumericField
                    label="Tinggi"
                    value={selectedLayer.heightMm}
                    min={5}
                    step={0.5}
                    onChange={(v) => onUpdateLayer(selectedLayer.id, { heightMm: Math.max(5, v) }, true)}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-200">Belum ada layer dipilih</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Klik kotak teks atau tanda tangan di kanvas untuk mengatur font, ukuran, warna, dan posisi presisi.
              </p>
            </div>
          )
        ) : (
          /* TAB 2: Layout & Panduan */
          <>
            {/* Paper size & orientation */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-200">Ukuran Kertas</p>
                <div className="flex items-center gap-1 bg-slate-950/60 p-0.5 rounded-lg border border-slate-400/12">
                  {(['mm', 'cm', 'in'] as MeasurementUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => onUpdateLayout({ unit: u })}
                      className={`px-2 py-0.5 text-[11px] font-mono rounded-md transition-colors ${
                        unit === u
                          ? 'bg-cyan-500/25 text-cyan-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              <select
                value={layout.presetId}
                onChange={(e) => onSelectPresetPaper(e.target.value as PaperPresetId)}
                className="clay-input w-full px-3 py-2 rounded-xl text-xs font-medium text-slate-100"
              >
                {PAPER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id} className="bg-slate-900 text-slate-100">
                    {p.label} — {p.id === 'Custom' ? 'Bebas' : `${p.widthMm} × ${p.heightMm} mm`}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 block">Lebar ({unit})</span>
                  <input
                    type="number"
                    step={unit === 'mm' ? 1 : 0.1}
                    value={displayVal(layout.widthMm)}
                    onChange={(e) => updateDimension('widthMm', e.target.value)}
                    className="clay-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 block">Tinggi ({unit})</span>
                  <input
                    type="number"
                    step={unit === 'mm' ? 1 : 0.1}
                    value={displayVal(layout.heightMm)}
                    onChange={(e) => updateDimension('heightMm', e.target.value)}
                    className="clay-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleOrientation('landscape')}
                  className={`py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    layout.orientation === 'landscape'
                      ? 'bg-indigo-500/30 border-indigo-400/50 text-white'
                      : 'bg-slate-900/50 border-slate-400/15 text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  Landscape
                </button>
                <button
                  type="button"
                  onClick={() => onToggleOrientation('portrait')}
                  className={`py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    layout.orientation === 'portrait'
                      ? 'bg-indigo-500/30 border-indigo-400/50 text-white'
                      : 'bg-slate-900/50 border-slate-400/15 text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  Portrait
                </button>
              </div>

              {background && (
                <button
                  type="button"
                  onClick={onAutoMatchOrientation}
                  className="clay-btn w-full py-1.5 rounded-lg text-[11px] font-medium text-cyan-200"
                >
                  Sesuaikan Orientasi dengan Blangko
                </button>
              )}
            </div>

            {/* Background Guide Settings */}
            <div className="pt-4 border-t border-slate-400/15 space-y-3">
              <p className="text-xs font-semibold text-slate-200">Panduan Blangko</p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Transparansi Panduan</span>
                  <span className="font-mono tabular-nums text-cyan-300">
                    {layout.guideOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={layout.guideOpacity}
                  onChange={(e) => onUpdateLayout({ guideOpacity: Number(e.target.value) })}
                  className="clay-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-400 block">Mode Penempatan Blangko</span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'stretch', label: 'Stretch' },
                      { id: 'contain', label: 'Contain' },
                      { id: 'actual', label: '100%' },
                    ] as { id: BackgroundFit; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateLayout({ backgroundFit: opt.id })}
                      className={`py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                        layout.backgroundFit === opt.id
                          ? 'bg-cyan-500/25 border-cyan-400/45 text-cyan-100'
                          : 'bg-slate-900/50 border-slate-400/15 text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <ToggleRow
                  label="Print Alignment Grid"
                  checked={layout.showGrid}
                  onChange={(v) => onUpdateLayout({ showGrid: v })}
                />
                <ToggleRow
                  label="Garis Margin Aman"
                  checked={layout.showMargins}
                  onChange={(v) => onUpdateLayout({ showMargins: v })}
                />
                <ToggleRow
                  label="Penggaris Kanvas"
                  checked={layout.showRuler}
                  onChange={(v) => onUpdateLayout({ showRuler: v })}
                />
                <ToggleRow
                  label="Otomatis Ikuti Orientasi"
                  checked={layout.autoMatchOrientation}
                  onChange={(v) => onUpdateLayout({ autoMatchOrientation: v })}
                />
              </div>
            </div>

            {/* Safe Margins (mm) */}
            <div className="pt-4 border-t border-slate-400/15 space-y-2.5">
              <p className="text-xs font-semibold text-slate-200">Margin Aman Printer (mm)</p>
              <div className="grid grid-cols-2 gap-2">
                <NumericField
                  label="Atas"
                  value={layout.margins.top}
                  min={0}
                  step={1}
                  onChange={(v) =>
                    onUpdateLayout({ margins: { ...layout.margins, top: Math.max(0, v) } })
                  }
                />
                <NumericField
                  label="Bawah"
                  value={layout.margins.bottom}
                  min={0}
                  step={1}
                  onChange={(v) =>
                    onUpdateLayout({ margins: { ...layout.margins, bottom: Math.max(0, v) } })
                  }
                />
                <NumericField
                  label="Kiri"
                  value={layout.margins.left}
                  min={0}
                  step={1}
                  onChange={(v) =>
                    onUpdateLayout({ margins: { ...layout.margins, left: Math.max(0, v) } })
                  }
                />
                <NumericField
                  label="Kanan"
                  value={layout.margins.right}
                  min={0}
                  step={1}
                  onChange={(v) =>
                    onUpdateLayout({ margins: { ...layout.margins, right: Math.max(0, v) } })
                  }
                />
              </div>
            </div>

            {/* Printer Calibration Offset X/Y Shift */}
            <div className="pt-4 border-t border-slate-400/15 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-200">Kalibrasi Offset Printer</p>
                {(layout.offsetXMm !== 0 || layout.offsetYMm !== 0) && (
                  <button
                    type="button"
                    onClick={() => onUpdateLayout({ offsetXMm: 0, offsetYMm: 0 })}
                    className="text-[11px] text-cyan-300 hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <NumericField
                  label="Geser X (mm)"
                  value={layout.offsetXMm}
                  step={0.5}
                  onChange={(v) => onUpdateLayout({ offsetXMm: v })}
                />
                <NumericField
                  label="Geser Y (mm)"
                  value={layout.offsetYMm}
                  step={0.5}
                  onChange={(v) => onUpdateLayout({ offsetYMm: v })}
                />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Geser seluruh teks saat cetak tanpa memindahkan kotak satu per satu (+X kanan, +Y bawah).
              </p>
            </div>
          </>
        )}
      </div>

      {/* Pinned Primary Action Footer */}
      <div className="p-3.5 border-t border-slate-400/15 bg-slate-950/45 space-y-2 shrink-0">
        <button
          type="button"
          onClick={onOpenPrintPreview}
          className="clay-btn-primary w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          <span>Print Overlay</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="clay-btn py-2 px-3 rounded-xl text-xs font-medium text-slate-100 flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-cyan-300" />
            <span>{isExportingPdf ? 'Memproses...' : 'Export PDF'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenPresets}
            className="clay-btn py-2 px-3 rounded-xl text-xs font-medium text-slate-100 flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-indigo-300" />
            <span>Simpan Preset</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onSaveData}
          className="clay-btn w-full py-2 px-3 rounded-xl text-xs font-semibold text-emerald-200 flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Simpan Data</span>
        </button>
      </div>
    </aside>
  );
}

function TextLayerControls({
  layer,
  fonts,
  variables,
  localFontSupported,
  fontInputRef,
  onScanLocalFonts,
  onUploadCustomFont,
  onUpdate,
  onInsertVariable,
}: {
  layer: TextLayer;
  fonts: FontOption[];
  variables: string[];
  localFontSupported: boolean;
  fontInputRef: React.RefObject<HTMLInputElement | null>;
  onScanLocalFonts: () => void;
  onUploadCustomFont: (files: FileList | File) => void;
  onUpdate: (patch: Partial<TextLayer>, commit?: boolean) => void;
  onInsertVariable: (varName: string) => void;
}) {
  return (
    <div className="space-y-4">
      {/* Text content */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-300 block">Isi Teks</label>
        <textarea
          rows={2}
          value={layer.text}
          onChange={(e) => onUpdate({ text: e.target.value }, false)}
          onBlur={() => onUpdate({ text: layer.text }, true)}
          className="clay-input w-full px-2.5 py-2 rounded-xl text-xs text-white resize-y"
          placeholder="Tulis teks atau {{NAMA}}"
        />
        {variables.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {variables.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onInsertVariable(v)}
                className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-indigo-500/18 hover:bg-indigo-500/32 border border-indigo-400/25 text-indigo-200 transition-colors"
              >
                {`{{${v}}}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Local Font selector + Upload */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-300">Font Lokal / Kustom</label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onScanLocalFonts}
              title={
                localFontSupported
                  ? 'Pindai font yang terinstal di perangkat'
                  : 'Deteksi font sistem yang terinstal'
              }
              className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/28 border border-cyan-400/30 text-cyan-200 flex items-center gap-1"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              <span>Pindai</span>
            </button>
            <button
              type="button"
              onClick={() => fontInputRef.current?.click()}
              title="Unggah satu atau banyak file font .ttf / .otf / .woff2"
              className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-400/20 text-slate-200 flex items-center gap-1"
            >
              <FolderUp className="w-2.5 h-2.5" />
              <span>Unggah</span>
            </button>
            <input
              ref={fontInputRef}
              type="file"
              multiple
              accept=".ttf,.otf,.woff2,.woff"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadCustomFont(e.target.files);
                }
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <select
          value={layer.fontFamily}
          onChange={(e) => onUpdate({ fontFamily: e.target.value }, true)}
          className="clay-input w-full px-2.5 py-2 rounded-xl text-xs text-slate-100"
          style={{ fontFamily: `"${layer.fontFamily}", sans-serif` }}
        >
          {fonts.map((f) => (
            <option
              key={`${f.source}-${f.family}`}
              value={f.family}
              className="bg-slate-900 text-slate-100"
            >
              {f.label}
              {f.source === 'uploaded' ? ' (Kustom)' : f.source === 'local' ? ' (Lokal)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Size (pt) & Color */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1">
          <span className="text-[11px] text-slate-400 block">Ukuran (pt)</span>
          <input
            type="number"
            min={6}
            max={140}
            step={0.5}
            value={layer.fontSizePt}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v) && v >= 4) onUpdate({ fontSizePt: v }, true);
            }}
            className="clay-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums text-white"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[11px] text-slate-400 block">Warna Teks</span>
          <div className="flex items-center gap-1.5 clay-input px-2 py-1 rounded-lg">
            <input
              type="color"
              value={layer.color}
              onChange={(e) => onUpdate({ color: e.target.value }, true)}
              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
            />
            <input
              type="text"
              value={layer.color}
              onChange={(e) => {
                if (/^#[0-9a-fA-F]{0,6}$/.test(e.target.value)) {
                  onUpdate({ color: e.target.value }, false);
                }
              }}
              onBlur={() => onUpdate({ color: layer.color }, true)}
              className="bg-transparent w-full text-xs font-mono text-white outline-none uppercase"
            />
          </div>
        </label>
      </div>

      {/* Color swatches */}
      <div className="flex items-center gap-1.5">
        {COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            title={hex}
            onClick={() => onUpdate({ color: hex }, true)}
            className={`w-6 h-6 rounded-full border transition-transform hover:scale-110 ${
              layer.color.toLowerCase() === hex ? 'border-cyan-300 ring-2 ring-cyan-400/40' : 'border-slate-400/35'
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>

      {/* Style B/I/U + Alignment */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 bg-slate-950/55 p-1 rounded-xl border border-slate-400/12 flex-1">
          <StyleIconBtn
            active={layer.bold}
            title="Tebal"
            onClick={() => onUpdate({ bold: !layer.bold }, true)}
          >
            <Bold className="w-3.5 h-3.5" />
          </StyleIconBtn>
          <StyleIconBtn
            active={layer.italic}
            title="Miring"
            onClick={() => onUpdate({ italic: !layer.italic }, true)}
          >
            <Italic className="w-3.5 h-3.5" />
          </StyleIconBtn>
          <StyleIconBtn
            active={layer.underline}
            title="Garis Bawah"
            onClick={() => onUpdate({ underline: !layer.underline }, true)}
          >
            <Underline className="w-3.5 h-3.5" />
          </StyleIconBtn>
        </div>

        <div className="flex items-center gap-1 bg-slate-950/55 p-1 rounded-xl border border-slate-400/12 flex-1">
          <StyleIconBtn
            active={layer.align === 'left'}
            title="Rata Kiri"
            onClick={() => onUpdate({ align: 'left' }, true)}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </StyleIconBtn>
          <StyleIconBtn
            active={layer.align === 'center'}
            title="Rata Tengah"
            onClick={() => onUpdate({ align: 'center' }, true)}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </StyleIconBtn>
          <StyleIconBtn
            active={layer.align === 'right'}
            title="Rata Kanan"
            onClick={() => onUpdate({ align: 'right' }, true)}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </StyleIconBtn>
        </div>
      </div>

      {/* Text Transform */}
      <div className="space-y-1">
        <span className="text-[11px] text-slate-400 block">Kapitalisasi</span>
        <div className="grid grid-cols-4 gap-1 bg-slate-950/55 p-1 rounded-xl border border-slate-400/12">
          {(
            [
              { id: 'none', label: 'Asli' },
              { id: 'uppercase', label: 'AA' },
              { id: 'capitalize', label: 'Aa' },
              { id: 'lowercase', label: 'aa' },
            ] as { id: TextTransformMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onUpdate({ textTransform: mode.id }, true)}
              className={`py-1 rounded-lg text-xs font-medium transition-colors ${
                layer.textTransform === mode.id
                  ? 'bg-indigo-500/35 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Line height & Letter spacing */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1">
          <span className="text-[11px] text-slate-400 block">Tinggi Baris</span>
          <input
            type="number"
            min={0.8}
            max={3}
            step={0.05}
            value={layer.lineHeight}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v)) onUpdate({ lineHeight: Math.max(0.7, Math.min(4, v)) }, true);
            }}
            className="clay-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-slate-400 block">Spasi Huruf (em)</span>
          <input
            type="number"
            min={-0.1}
            max={0.6}
            step={0.01}
            value={layer.letterSpacingEm}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v)) onUpdate({ letterSpacingEm: v }, true);
            }}
            className="clay-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums text-white"
          />
        </label>
      </div>
    </div>
  );
}

function StyleIconBtn({
  active,
  title,
  onClick,
  children,
}: {
  active: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex-1 py-1.5 rounded-lg flex items-center justify-center transition-colors ${
        active ? 'bg-indigo-500/35 text-white' : 'text-slate-400 hover:text-slate-100'
      }`}
    >
      {children}
    </button>
  );
}

function NumericField({
  label,
  value,
  step = 0.5,
  min,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  min?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="space-y-1">
      <span className="text-[11px] text-slate-400 block">{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        value={round2(value)}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          if (!Number.isNaN(parsed)) onChange(round2(parsed));
        }}
        className="clay-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums text-white"
      />
    </label>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between text-xs text-slate-200 py-1 hover:text-white transition-colors"
    >
      <span>{label}</span>
      <span
        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
          checked ? 'bg-cyan-500 justify-end' : 'bg-slate-800 border border-slate-500/30 justify-start'
        }`}
      >
        <span className="w-4 h-4 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}
