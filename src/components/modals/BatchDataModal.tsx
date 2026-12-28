import React, { useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BatchDataset, SheetSyncConfig } from '../../types';
import { downloadCsvTemplate, importBatchSpreadsheet } from '../../utils/storage';

interface BatchDataModalProps {
  dataset: BatchDataset;
  activeRowIndex: number;
  googleUser: User | null;
  googleToken: string | null;
  isSigningIn: boolean;
  sheetSync: SheetSyncConfig | null;
  onChangeDataset: (next: BatchDataset) => void;
  onSelectRow: (index: number) => void;
  onGoogleSignIn: () => void;
  onResumeGoogleAccess: () => void;
  onGoogleSignOut: () => void;
  onConnectSpreadsheet: (urlOrId: string) => Promise<void>;
  onSelectSheetTab: (sheetTitle: string) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onUpdateSheetSync: (patch: Partial<SheetSyncConfig>) => void;
  onDisconnectSpreadsheet: () => void;
  onSaveData: () => void;
  onClose: () => void;
  onNotify: (msg: string, tone: 'info' | 'success' | 'warning' | 'error') => void;
}

export function BatchDataModal({
  dataset,
  activeRowIndex,
  googleUser,
  googleToken,
  isSigningIn,
  sheetSync,
  onChangeDataset,
  onSelectRow,
  onGoogleSignIn,
  onResumeGoogleAccess,
  onGoogleSignOut,
  onConnectSpreadsheet,
  onSelectSheetTab,
  onSyncNow,
  onUpdateSheetSync,
  onDisconnectSpreadsheet,
  onSaveData,
  onClose,
  onNotify,
}: BatchDataModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [newColName, setNewColName] = useState('');
  const [sheetUrlInput, setSheetUrlInput] = useState(sheetSync?.spreadsheetUrl ?? '');
  const [isConnecting, setIsConnecting] = useState(false);

  const handleImport = async (file: File) => {
    try {
      const imported = await importBatchSpreadsheet(file);
      onChangeDataset(imported);
      onSelectRow(0);
      onNotify(`Berhasil mengimpor ${imported.rows.length} baris data.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membaca file spreadsheet.', 'error');
    }
  };

  const handleAddRow = () => {
    const empty: Record<string, string> = {};
    dataset.columns.forEach((c) => {
      empty[c] = '';
    });
    const nextRows = [...dataset.rows, empty];
    onChangeDataset({ ...dataset, rows: nextRows });
    onSelectRow(nextRows.length - 1);
  };

  const handleDeleteRow = (idx: number) => {
    if (dataset.rows.length <= 1) {
      onNotify('Minimal harus ada 1 baris data.', 'info');
      return;
    }
    const nextRows = dataset.rows.filter((_, i) => i !== idx);
    onChangeDataset({ ...dataset, rows: nextRows });
    if (activeRowIndex >= nextRows.length) onSelectRow(nextRows.length - 1);
  };

  const handleCellChange = (rowIdx: number, col: string, val: string) => {
    const nextRows = dataset.rows.map((r, i) => (i === rowIdx ? { ...r, [col]: val } : r));
    onChangeDataset({ ...dataset, rows: nextRows });
  };

  const handleAddColumn = () => {
    const normalized = newColName.trim().toUpperCase().replace(/\s+/g, '_');
    if (!normalized) return;
    if (dataset.columns.includes(normalized)) {
      onNotify(`Kolom ${normalized} sudah ada.`, 'info');
      return;
    }
    onChangeDataset({
      columns: [...dataset.columns, normalized],
      rows: dataset.rows.map((r) => ({ ...r, [normalized]: '' })),
    });
    setNewColName('');
  };

  const handleDeleteColumn = (col: string) => {
    if (dataset.columns.length <= 1) {
      onNotify('Minimal harus ada 1 kolom data.', 'warning');
      return;
    }
    const nextColumns = dataset.columns.filter((c) => c !== col);
    const nextRows = dataset.rows.map((row) => {
      const updated = { ...row };
      delete updated[col];
      return updated;
    });
    onChangeDataset({ columns: nextColumns, rows: nextRows });
    onNotify(`Kolom {{${col}}} dihapus.`, 'info');
  };

  const handleConnectClick = async () => {
    if (!sheetUrlInput.trim()) {
      onNotify('Tempel link atau ID Google Sheets terlebih dahulu.', 'warning');
      return;
    }
    setIsConnecting(true);
    try {
      await onConnectSpreadsheet(sheetUrlInput.trim());
    } finally {
      setIsConnecting(false);
    }
  };

  const isSignedIn = Boolean(googleUser);
  const hasLiveToken = Boolean(googleToken);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md no-print">
      <div className="glass-panel rounded-2xl w-full max-w-[960px] max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-400/15">
          <div>
            <h2 className="text-base font-semibold text-white">Variabel & Data Cetak Massal</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Gunakan placeholder seperti <span className="font-mono text-cyan-300">{'{{NAMA}}'}</span>{' '}
              atau <span className="font-mono text-cyan-300">{'{{PERINGKAT}}'}</span> pada kotak teks.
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

        {/* Action Toolbar: Local File Import + Add Column */}
        <div className="px-5 py-3 border-b border-slate-400/12 bg-slate-950/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="clay-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Impor Excel / CSV</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImport(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => downloadCsvTemplate(dataset.columns)}
              className="clay-btn px-3 py-2 rounded-xl text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-cyan-300" />
              <span>Template CSV</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddColumn()}
              placeholder="Kolom baru (mis. KELAS)"
              className="clay-input px-2.5 py-1.5 rounded-lg text-xs text-white w-48"
            />
            <button
              type="button"
              onClick={handleAddColumn}
              className="clay-btn px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 whitespace-nowrap"
            >
              Tambah Kolom
            </button>
          </div>
        </div>

        {/* Google Sheets Live Sync Section */}
        <div className="px-5 py-3.5 border-b border-slate-400/15 bg-slate-900/45 space-y-3">
          {!isSignedIn ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">
                    {sheetSync
                      ? 'Koneksi Google Sheets Tersimpan'
                      : 'Sinkronisasi Otomatis Google Sheets'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {sheetSync
                      ? 'Data spreadsheet terakhir tetap tersimpan. Masuk ulang dengan Google untuk melanjutkan sinkron otomatis.'
                      : 'Masuk dengan Google (akses baca-saja) agar perubahan di spreadsheet langsung memperbarui data piagam otomatis.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={isSigningIn}
                  className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-white text-slate-800 hover:bg-slate-100 border border-slate-300 shadow-sm text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <GoogleMarkIcon />
                  <span>{isSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}</span>
                </button>
              </div>

              {sheetSync && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-slate-950/55 border border-slate-400/15 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2 min-w-0 text-slate-200">
                    <Link2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="font-semibold truncate max-w-[220px]">
                      {sheetSync.spreadsheetTitle}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-cyan-200">{sheetSync.sheetTitle}</span>
                    {sheetSync.linkedEmail && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="text-slate-400 truncate max-w-[180px]">
                          {sheetSync.linkedEmail}
                        </span>
                      </>
                    )}
                    {sheetSync.lastSyncedAt && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          Sinkron terakhir {sheetSync.lastSyncedAt}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onDisconnectSpreadsheet();
                      setSheetUrlInput('');
                    }}
                    title="Putuskan koneksi spreadsheet"
                    className="text-slate-400 hover:text-rose-300 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Unlink className="w-3 h-3" />
                    <span>Putuskan</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Connected Google Account header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="font-semibold text-white whitespace-nowrap">
                    Google Sheets
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-300 truncate">{googleUser?.email}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {!hasLiveToken && (
                    <button
                      type="button"
                      onClick={onResumeGoogleAccess}
                      disabled={isSigningIn}
                      className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2 whitespace-nowrap disabled:opacity-50"
                    >
                      {isSigningIn ? 'Mengaktifkan...' : 'Aktifkan Izin Sinkron'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onGoogleSignOut}
                    className="text-[11px] text-slate-400 hover:text-rose-300 flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>

              {/* URL / ID Input Row */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={sheetUrlInput}
                  onChange={(e) => setSheetUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleConnectClick()}
                  placeholder="Tempel link atau ID Google Sheets di sini..."
                  className="clay-input flex-1 min-w-[240px] px-3 py-1.5 rounded-lg text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleConnectClick}
                  disabled={isConnecting}
                  className="clay-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold text-cyan-200 whitespace-nowrap disabled:opacity-50"
                >
                  {isConnecting ? 'Memuat...' : sheetSync ? 'Ganti Sheet' : 'Hubungkan'}
                </button>
              </div>

              {/* Active Connected Sheet Controls */}
              {sheetSync && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="text-slate-200 font-medium truncate max-w-[200px]">
                      {sheetSync.spreadsheetTitle}
                    </span>

                    <select
                      value={sheetSync.sheetTitle}
                      onChange={(e) => onSelectSheetTab(e.target.value)}
                      aria-label="Pilih tab spreadsheet"
                      className="clay-input px-2.5 py-1 rounded-lg text-[11px] text-slate-100"
                    >
                      {sheetSync.tabs.map((tab) => (
                        <option
                          key={tab.sheetId}
                          value={tab.title}
                          className="bg-slate-900 text-slate-100"
                        >
                          {tab.title}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => onUpdateSheetSync({ autoSync: !sheetSync.autoSync })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                        sheetSync.autoSync
                          ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                          : 'bg-slate-800/70 border-slate-400/20 text-slate-300'
                      }`}
                    >
                      Auto-Sinkron: {sheetSync.autoSync ? 'Aktif' : 'Nonaktif'}
                    </button>

                    {sheetSync.autoSync && (
                      <select
                        value={sheetSync.intervalSec}
                        onChange={(e) =>
                          onUpdateSheetSync({ intervalSec: Number(e.target.value) })
                        }
                        aria-label="Interval sinkronisasi"
                        className="clay-input px-2 py-1 rounded-lg text-[11px] font-mono text-slate-100"
                      >
                        <option value={5} className="bg-slate-900">5 dtk</option>
                        <option value={10} className="bg-slate-900">10 dtk</option>
                        <option value={30} className="bg-slate-900">30 dtk</option>
                        <option value={60} className="bg-slate-900">1 mnt</option>
                      </select>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {sheetSync.lastSyncedAt && (
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        Sinkron {sheetSync.lastSyncedAt}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={hasLiveToken ? onSyncNow : onResumeGoogleAccess}
                      disabled={sheetSync.isSyncing || isSigningIn}
                      title={hasLiveToken ? 'Sinkronkan sekarang' : 'Lanjutkan sinkronisasi Google Sheets'}
                      className="clay-btn px-2.5 py-1 rounded-lg text-[11px] text-cyan-200 flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${sheetSync.isSyncing ? 'animate-spin' : ''}`}
                      />
                      <span>{hasLiveToken ? 'Sinkron' : 'Aktifkan Sinkron'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDisconnectSpreadsheet();
                        setSheetUrlInput('');
                      }}
                      title="Putuskan koneksi spreadsheet"
                      className="clay-btn p-1.5 rounded-lg text-slate-300 hover:text-rose-300"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {sheetSync?.lastError && (
                <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-400/25 rounded-lg px-3 py-1.5">
                  {sheetSync.lastError}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Editable Table */}
        <div className="flex-1 overflow-auto studio-scroll p-4">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-400/20 text-slate-300">
                <th className="py-2 px-2 w-10 font-mono text-center">#</th>
                {dataset.columns.map((col) => (
                  <th key={col} className="py-2 px-2 font-mono text-cyan-200 min-w-[155px]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate">{`{{${col}}}`}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(col)}
                        title={`Hapus kolom ${col}`}
                        aria-label={`Hapus kolom ${col}`}
                        disabled={dataset.columns.length <= 1}
                        className="p-0.5 rounded text-slate-400 hover:text-rose-300 hover:bg-rose-500/20 transition-colors disabled:opacity-25 disabled:cursor-not-allowed shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
                <th className="py-2 px-2 w-12 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {dataset.rows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  onClick={() => onSelectRow(rowIdx)}
                  className={`border-b border-slate-400/10 transition-colors ${
                    rowIdx === activeRowIndex ? 'bg-indigo-500/12' : 'hover:bg-slate-800/35'
                  }`}
                >
                  <td className="py-1.5 px-2 font-mono tabular-nums text-center text-slate-400">
                    {rowIdx + 1}
                  </td>
                  {dataset.columns.map((col) => (
                    <td key={col} className="py-1.5 px-1.5">
                      <input
                        type="text"
                        value={row[col] ?? ''}
                        onChange={(e) => handleCellChange(rowIdx, col, e.target.value)}
                        className="w-full bg-slate-950/55 border border-slate-400/15 focus:border-cyan-400/60 outline-none rounded-lg px-2 py-1.5 text-xs text-slate-100"
                      />
                    </td>
                  ))}
                  <td className="py-1.5 px-2 text-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteRow(rowIdx);
                      }}
                      title="Hapus baris"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-400/15 bg-slate-950/45 flex items-center justify-between">
          <button
            type="button"
            onClick={handleAddRow}
            className="clay-btn px-3.5 py-2 rounded-xl text-xs font-medium text-slate-200 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Baris Penerima</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveData}
              className="clay-btn px-4 py-2 rounded-xl text-xs font-semibold text-cyan-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Data</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="clay-btn-primary px-5 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GoogleMarkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
