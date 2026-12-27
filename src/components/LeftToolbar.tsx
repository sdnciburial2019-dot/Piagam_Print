import React, { useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Braces,
  Eye,
  EyeOff,
  FileUp,
  Layers,
  Lock,
  PenTool,
  Redo2,
  Trash2,
  Type,
  Undo2,
  Unlock,
  ArrowUp,
  ArrowDown,
  Copy,
  AlignHorizontalJustifyCenter,
  X,
} from 'lucide-react';
import type { OverlayLayer } from '../types';

export type AlignAction =
  | 'left-margin'
  | 'center-h'
  | 'right-margin'
  | 'top-margin'
  | 'center-v'
  | 'bottom-margin';

interface LeftToolbarProps {
  layers: OverlayLayer[];
  selectedLayerId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onUploadBlank: () => void;
  onAddText: () => void;
  onOpenSignature: () => void;
  onOpenBatchData: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSelectLayer: (id: string) => void;
  onToggleLock: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onMoveLayerOrder: (id: string, dir: 'up' | 'down') => void;
  onAlignSelected: (action: AlignAction) => void;
}

export function LeftToolbar({
  layers,
  selectedLayerId,
  canUndo,
  canRedo,
  onUploadBlank,
  onAddText,
  onOpenSignature,
  onOpenBatchData,
  onUndo,
  onRedo,
  onSelectLayer,
  onToggleLock,
  onToggleVisible,
  onDeleteLayer,
  onDuplicateLayer,
  onMoveLayerOrder,
  onAlignSelected,
}: LeftToolbarProps) {
  const [openDrawer, setOpenDrawer] = useState<'none' | 'layers' | 'align'>('none');

  const toggleDrawer = (drawer: 'layers' | 'align') => {
    setOpenDrawer((prev) => (prev === drawer ? 'none' : drawer));
  };

  const reversedLayers = [...layers].reverse();

  return (
    <div className="relative flex items-stretch shrink-0 z-20 select-none no-print">
      {/* Floating vertical glass rail */}
      <aside className="glass-panel rounded-2xl p-2 flex flex-col items-center gap-1.5 w-[74px]">
        <ToolButton
          icon={<FileUp className="w-4 h-4" />}
          label="Blangko"
          title="Unggah Blangko (JPG, PNG, PDF)"
          onClick={onUploadBlank}
          accent
        />
        <ToolButton
          icon={<Type className="w-4 h-4" />}
          label="Teks"
          title="Tambah Kotak Teks"
          onClick={onAddText}
        />
        <ToolButton
          icon={<PenTool className="w-4 h-4" />}
          label="TTD"
          title="Sisipkan Tanda Tangan"
          onClick={onOpenSignature}
        />
        <ToolButton
          icon={<Braces className="w-4 h-4" />}
          label="Variabel"
          title="Variabel & Data Cetak Massal"
          onClick={onOpenBatchData}
        />

        <div className="w-8 h-px bg-slate-400/20 my-1" />

        <ToolButton
          icon={<Layers className="w-4 h-4" />}
          label="Layer"
          title="Manajemen Layer"
          active={openDrawer === 'layers'}
          onClick={() => toggleDrawer('layers')}
        />
        <ToolButton
          icon={<AlignHorizontalJustifyCenter className="w-4 h-4" />}
          label="Ratain"
          title="Alat Perataan Cepat"
          active={openDrawer === 'align'}
          onClick={() => toggleDrawer('align')}
        />

        <div className="mt-auto w-8 h-px bg-slate-400/20 my-1" />

        <div className="flex flex-col gap-1.5 w-full">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Urungkan (Ctrl+Z)"
            aria-label="Urungkan"
            className="clay-btn w-full h-9 rounded-xl flex items-center justify-center text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Ulangi (Ctrl+Y)"
            aria-label="Ulangi"
            className="clay-btn w-full h-9 rounded-xl flex items-center justify-center text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Expandable Floating Drawer */}
      {openDrawer !== 'none' && (
        <div className="glass-panel rounded-2xl ml-3 w-[258px] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-400/15">
            <h2 className="text-sm font-semibold text-slate-100">
              {openDrawer === 'layers' ? 'Manajemen Layer' : 'Perataan Cepat'}
            </h2>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              aria-label="Tutup panel"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-400/15 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {openDrawer === 'layers' ? (
            <div className="flex-1 overflow-y-auto studio-scroll p-2.5 space-y-1.5">
              {reversedLayers.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8 px-3">
                  Belum ada layer. Klik Teks atau TTD untuk menambah elemen overlay.
                </p>
              ) : (
                reversedLayers.map((layer, revIdx) => {
                  const isSelected = layer.id === selectedLayerId;
                  const canMoveUp = revIdx > 0;
                  const canMoveDown = revIdx < reversedLayers.length - 1;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => onSelectLayer(layer.id)}
                      className={`group rounded-xl p-2.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-500/20 border-cyan-400/50 text-white'
                          : 'bg-slate-900/45 border-slate-400/12 text-slate-200 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-slate-400 shrink-0">
                          {layer.kind === 'text' ? (
                            <Type className="w-3.5 h-3.5" />
                          ) : (
                            <PenTool className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span className="text-xs font-medium truncate flex-1">{layer.name}</span>
                        <button
                          type="button"
                          title={layer.visible ? 'Sembunyikan' : 'Tampilkan'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleVisible(layer.id);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-400/15"
                        >
                          {layer.visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          title={layer.locked ? 'Buka Kunci' : 'Kunci Posisi'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLock(layer.id);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-400/15"
                        >
                          {layer.locked ? (
                            <Lock className="w-3.5 h-3.5 text-cyan-300" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      {isSelected && (
                        <div className="flex items-center gap-1 mt-2 pt-2 border-t border-slate-400/15">
                          <button
                            type="button"
                            disabled={!canMoveUp}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMoveLayerOrder(layer.id, 'up');
                            }}
                            title="Naikkan urutan"
                            className="flex-1 py-1 rounded-md bg-slate-900/60 hover:bg-slate-700/70 disabled:opacity-30 flex items-center justify-center text-slate-300"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canMoveDown}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMoveLayerOrder(layer.id, 'down');
                            }}
                            title="Turunkan urutan"
                            className="flex-1 py-1 rounded-md bg-slate-900/60 hover:bg-slate-700/70 disabled:opacity-30 flex items-center justify-center text-slate-300"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDuplicateLayer(layer.id);
                            }}
                            title="Duplikat"
                            className="flex-1 py-1 rounded-md bg-slate-900/60 hover:bg-slate-700/70 flex items-center justify-center text-slate-300"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteLayer(layer.id);
                            }}
                            title="Hapus"
                            className="flex-1 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/30 flex items-center justify-center text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="p-4 space-y-4">
              {!selectedLayerId ? (
                <p className="text-xs text-slate-400">
                  Pilih salah satu kotak teks atau tanda tangan di kanvas untuk meratakan posisinya.
                </p>
              ) : (
                <>
                  <div>
                    <p className="text-xs font-medium text-slate-300 mb-2">Horizontal</p>
                    <div className="grid grid-cols-3 gap-2">
                      <AlignButton
                        icon={<AlignStartVertical className="w-4 h-4" />}
                        label="Kiri"
                        onClick={() => onAlignSelected('left-margin')}
                      />
                      <AlignButton
                        icon={<AlignCenterVertical className="w-4 h-4" />}
                        label="Tengah"
                        onClick={() => onAlignSelected('center-h')}
                      />
                      <AlignButton
                        icon={<AlignEndVertical className="w-4 h-4" />}
                        label="Kanan"
                        onClick={() => onAlignSelected('right-margin')}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-300 mb-2">Vertikal</p>
                    <div className="grid grid-cols-3 gap-2">
                      <AlignButton
                        icon={<AlignStartHorizontal className="w-4 h-4" />}
                        label="Atas"
                        onClick={() => onAlignSelected('top-margin')}
                      />
                      <AlignButton
                        icon={<AlignCenterHorizontal className="w-4 h-4" />}
                        label="Tengah"
                        onClick={() => onAlignSelected('center-v')}
                      />
                      <AlignButton
                        icon={<AlignEndHorizontal className="w-4 h-4" />}
                        label="Bawah"
                        onClick={() => onAlignSelected('bottom-margin')}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Perataan tepi mengikuti margin aman kertas; perataan tengah mengacu tepat ke sumbu kertas fisik.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ToolButton({
  icon,
  label,
  title,
  onClick,
  active,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  title: string;
  onClick: () => void;
  active?: boolean;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`w-full rounded-xl py-2 px-1 flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-all ${
        accent
          ? 'clay-btn-primary text-white'
          : active
          ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 shadow-inner'
          : 'clay-btn text-slate-200'
      }`}
    >
      {icon}
      <span className="leading-none whitespace-nowrap">{label}</span>
    </button>
  );
}

function AlignButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="clay-btn rounded-xl py-2.5 px-2 flex flex-col items-center gap-1 text-[11px] text-slate-200"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
