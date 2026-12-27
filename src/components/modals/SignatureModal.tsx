import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Upload, X } from 'lucide-react';

interface SignatureModalProps {
  onInsert: (dataUrl: string, name: string) => void;
  onClose: () => void;
}

export function SignatureModal({ onInsert, onClose }: SignatureModalProps) {
  const [mode, setMode] = useState<'draw' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [hasStroke, setHasStroke] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.2;
  }, [mode]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getPoint(e);
    ctx.strokeStyle = inkColor;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    drawingRef.current = true;
    setHasStroke(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getPoint(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearPad = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const insertDrawn = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) return;
    onInsert(canvas.toDataURL('image/png'), 'Tanda Tangan');
    onClose();
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      onInsert(String(reader.result), file.name.replace(/\.[^.]+$/, ''));
      onClose();
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md no-print">
      <div className="glass-panel rounded-2xl w-full max-w-[520px] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-400/15">
          <h2 className="text-base font-semibold text-white">Sisipkan Tanda Tangan</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-400/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950/55 border border-slate-400/12">
            <button
              type="button"
              onClick={() => setMode('draw')}
              className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'draw' ? 'bg-indigo-500/35 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Gambar Langsung
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'upload' ? 'bg-indigo-500/35 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Unggah PNG / JPG
            </button>
          </div>

          {mode === 'draw' ? (
            <div className="space-y-3">
              <div className="rounded-xl overflow-hidden border border-slate-400/25 bg-white">
                <canvas
                  ref={canvasRef}
                  width={480}
                  height={200}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="w-full h-[180px] touch-none cursor-crosshair block"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-300">Tinta:</span>
                  {['#0f172a', '#1e3a8a', '#000000'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setInkColor(c)}
                      className={`w-6 h-6 rounded-full border ${
                        inkColor === c ? 'border-cyan-300 ring-2 ring-cyan-400/40' : 'border-slate-500'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={clearPad}
                  className="clay-btn px-3 py-1.5 rounded-lg text-xs text-slate-200 flex items-center gap-1.5"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Bersihkan</span>
                </button>
              </div>
            </div>
          ) : (
            <div
              onClick={() => fileRef.current?.click()}
              className="rounded-xl border-2 border-dashed border-slate-400/30 hover:border-cyan-400/60 bg-slate-900/40 py-12 px-6 text-center cursor-pointer transition-colors"
            >
              <Upload className="w-7 h-7 text-cyan-300 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-white">Pilih file gambar tanda tangan</p>
              <p className="text-xs text-slate-400 mt-1">
                Disarankan format PNG berlatar transparan untuk hasil overlay terbaik.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          )}
        </div>

        {mode === 'draw' && (
          <div className="px-5 py-4 border-t border-slate-400/15 bg-slate-950/45 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="clay-btn px-4 py-2 rounded-xl text-xs font-medium text-slate-200"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!hasStroke}
              onClick={insertDrawn}
              className="clay-btn-primary px-5 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
            >
              Sisipkan ke Kanvas
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
