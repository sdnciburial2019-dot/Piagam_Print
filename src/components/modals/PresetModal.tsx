import React, { useRef, useState } from 'react';
import { Download, FolderOpen, Save, Trash2, X } from 'lucide-react';
import type { LayoutSettings, OverlayLayer, SavedPreset } from '../../types';
import { exportPresetJson, importPresetJson } from '../../utils/storage';

interface PresetModalProps {
  presets: SavedPreset[];
  currentLayout: LayoutSettings;
  currentLayers: OverlayLayer[];
  backgroundName?: string;
  onSaveNew: (name: string) => void;
  onLoadPreset: (preset: { name: string; layout: LayoutSettings; layers: OverlayLayer[] }) => void;
  onDeletePreset: (id: string) => void;
  onClose: () => void;
  onNotify: (msg: string, tone: 'info' | 'success' | 'error') => void;
}

export function PresetModal({
  presets,
  currentLayout,
  currentLayers,
  backgroundName,
  onSaveNew,
  onLoadPreset,
  onDeletePreset,
  onClose,
  onNotify,
}: PresetModalProps) {
  const [name, setName] = useState(
    `Blangko ${currentLayout.presetId} ${currentLayout.orientation === 'landscape' ? 'Mendatar' : 'Tegak'}`
  );
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSaveNew(trimmed);
  };

  const handleImportJson = async (file: File) => {
    try {
      const data = await importPresetJson(file);
      onLoadPreset(data);
      onNotify(`Preset "${data.name}" berhasil dimuat dari file JSON.`, 'success');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'File JSON tidak valid.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md no-print">
      <div className="glass-panel rounded-2xl w-full max-w-[560px] max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-400/15">
          <div>
            <h2 className="text-base font-semibold text-white">Preset Template Blangko</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Simpan koordinat teks, font, dan ukuran kertas di perangkat atau file JSON.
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

        <div className="p-5 space-y-5 overflow-y-auto studio-scroll">
          {/* Save current layout */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-slate-200 block">
              Simpan Layout Saat Ini
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                placeholder="Nama preset blangko..."
                className="clay-input flex-1 px-3 py-2 rounded-xl text-xs text-white"
              />
              <button
                type="button"
                onClick={handleSave}
                className="clay-btn-primary px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan</span>
              </button>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  exportPresetJson({
                    name: name.trim() || 'piagam-preset',
                    layout: currentLayout,
                    layers: currentLayers,
                    backgroundName,
                  })
                }
                className="clay-btn px-3 py-1.5 rounded-lg text-xs text-slate-200 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-cyan-300" />
                <span>Ekspor JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="clay-btn px-3 py-1.5 rounded-lg text-xs text-slate-200 flex items-center gap-1.5"
              >
                <FolderOpen className="w-3.5 h-3.5 text-indigo-300" />
                <span>Impor JSON</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportJson(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Saved presets list */}
          <div className="pt-4 border-t border-slate-400/15 space-y-2.5">
            <p className="text-xs font-semibold text-slate-200">
              Preset Tersimpan ({presets.length})
            </p>
            {presets.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center bg-slate-900/40 rounded-xl border border-slate-400/10">
                Belum ada preset tersimpan di browser ini.
              </p>
            ) : (
              <div className="space-y-2">
                {presets.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/55 border border-slate-400/14 hover:border-indigo-400/35 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                        {p.layout.presetId} · {p.layout.widthMm}×{p.layout.heightMm} mm ·{' '}
                        {p.layers.length} layer
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadPreset(p);
                          onClose();
                        }}
                        className="clay-btn px-3 py-1.5 rounded-lg text-xs font-medium text-cyan-200"
                      >
                        Muat
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          exportPresetJson({
                            name: p.name,
                            layout: p.layout,
                            layers: p.layers,
                            backgroundName: p.backgroundName,
                          })
                        }
                        title="Ekspor JSON"
                        className="clay-btn p-1.5 rounded-lg text-slate-300"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePreset(p.id)}
                        title="Hapus preset"
                        className="clay-btn p-1.5 rounded-lg text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
