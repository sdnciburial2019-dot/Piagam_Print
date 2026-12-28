import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BUILTIN_FONTS,
  DEFAULT_LAYOUT,
  INITIAL_BATCH_DATA,
  INITIAL_LAYERS,
  PAPER_PRESETS,
  SAMPLE_BLANK_DATA_URL,
} from './constants';
import type {
  BackgroundAsset,
  BatchDataset,
  FontOption,
  LayoutSettings,
  OverlayLayer,
  PaperPresetId,
  SavedPreset,
  SheetSyncConfig,
  TextLayer,
  ToastNotice,
} from './types';
import { LeftToolbar, type AlignAction } from './components/LeftToolbar';
import { CanvasStage } from './components/CanvasStage';
import { RightInspector } from './components/RightInspector';
import { PrintLayer } from './components/PrintLayer';
import { PrintPreviewModal } from './components/modals/PrintPreviewModal';
import { BatchDataModal } from './components/modals/BatchDataModal';
import { SignatureModal } from './components/modals/SignatureModal';
import { PresetModal } from './components/modals/PresetModal';
import { loadImageBlank, loadPdfBlankFirstPage } from './utils/pdfImport';
import { exportOverlayPdf } from './utils/exportEngine';
import { loadSavedPresets, savePresetsToStorage } from './utils/storage';
import {
  clearCachedSheetsToken,
  initGoogleAuth,
  resumeGoogleSheetsAccess,
  signInWithGoogleSheets,
  signOutGoogleSheets,
} from './utils/googleAuth';
import {
  fetchSheetDataset,
  fetchSpreadsheetMeta,
  parseSpreadsheetId,
  serializeDatasetHash,
  SheetsAuthError,
} from './utils/googleSheets';
import { detectInstalledSystemFonts } from './utils/fontScanner';
import {
  loadAllCustomFonts,
  loadBackgroundAsset,
  loadPersistedWorkspace,
  saveBackgroundAsset,
  saveCustomFont,
  savePersistedWorkspace,
} from './utils/workspaceStore';
import { round2 } from './utils/geometry';

const SHEET_META_KEY = 'piagamprint_sheet_meta_v1';

function formatClock(d: Date): string {
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

type LocalFontRecord = { family: string; fullName?: string };
declare global {
  interface Window {
    queryLocalFonts?: () => Promise<LocalFontRecord[]>;
  }
}

const SAMPLE_BACKGROUND: BackgroundAsset = {
  src: SAMPLE_BLANK_DATA_URL,
  name: 'Blangko_Contoh_A4.svg',
  type: 'sample',
  naturalWidth: 1123,
  naturalHeight: 794,
  dpi: 96,
  aspectRatio: 1123 / 794,
};

function cloneLayers(list: OverlayLayer[]): OverlayLayer[] {
  return JSON.parse(JSON.stringify(list)) as OverlayLayer[];
}

export default function App() {
  const initialSavedRef = useRef(loadPersistedWorkspace());
  const savedBatch =
    initialSavedRef.current?.batchData &&
    Array.isArray(initialSavedRef.current.batchData.columns) &&
    Array.isArray(initialSavedRef.current.batchData.rows) &&
    initialSavedRef.current.batchData.columns.length > 0 &&
    initialSavedRef.current.batchData.rows.length > 0
      ? initialSavedRef.current.batchData
      : INITIAL_BATCH_DATA;

  const savedLayers =
    Array.isArray(initialSavedRef.current?.layers) && initialSavedRef.current.layers.length > 0
      ? initialSavedRef.current.layers
      : INITIAL_LAYERS;

  const [layout, setLayout] = useState<LayoutSettings>(
    () => initialSavedRef.current?.layout ?? DEFAULT_LAYOUT
  );
  const [background, setBackground] = useState<BackgroundAsset | null>(SAMPLE_BACKGROUND);
  const [layers, setLayers] = useState<OverlayLayer[]>(() => cloneLayers(savedLayers));
  const [history, setHistory] = useState<OverlayLayer[][]>(() => [cloneLayers(savedLayers)]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    () => savedLayers[0]?.id ?? null
  );
  const [batchData, setBatchData] = useState<BatchDataset>(savedBatch);
  const [activeRowIndex, setActiveRowIndex] = useState<number>(() => {
    const savedIdx = initialSavedRef.current?.activeRowIndex ?? 0;
    return Math.min(Math.max(0, savedIdx), Math.max(0, savedBatch.rows.length - 1));
  });
  const [fonts, setFonts] = useState<FontOption[]>(BUILTIN_FONTS);
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>(() => loadSavedPresets());

  // Google Sheets OAuth & Live Auto-Sync state (token strictly in-memory)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [sheetSync, setSheetSync] = useState<SheetSyncConfig | null>(() => {
    try {
      const raw = localStorage.getItem(SHEET_META_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SheetSyncConfig>;
      if (!parsed.spreadsheetId || !parsed.sheetTitle) return null;
      return {
        spreadsheetId: parsed.spreadsheetId,
        spreadsheetUrl: parsed.spreadsheetUrl ?? '',
        spreadsheetTitle: parsed.spreadsheetTitle ?? 'Spreadsheet',
        sheetTitle: parsed.sheetTitle,
        tabs: Array.isArray(parsed.tabs) ? parsed.tabs : [],
        autoSync: parsed.autoSync ?? true,
        intervalSec: parsed.intervalSec ?? 10,
        lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
        lastError: null,
        isSyncing: false,
        linkedEmail: typeof parsed.linkedEmail === 'string' ? parsed.linkedEmail : null,
      };
    } catch {
      return null;
    }
  });

  const lastDatasetHashRef = useRef<string>(serializeDatasetHash(savedBatch));
  const sheetSyncRef = useRef<SheetSyncConfig | null>(sheetSync);
  sheetSyncRef.current = sheetSync;
  const tokenRef = useRef<string | null>(googleToken);
  tokenRef.current = googleToken;

  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [showPresetModal, setShowPresetModal] = useState(false);

  const [printScope, setPrintScope] = useState<'current' | 'all'>('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const blankInputRef = useRef<HTMLInputElement>(null);
  const layersRef = useRef<OverlayLayer[]>(layers);
  layersRef.current = layers;

  const localFontSupported = typeof window !== 'undefined' && typeof window.queryLocalFonts === 'function';

  const notify = useCallback((message: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const pushHistory = useCallback(
    (snapshot: OverlayLayer[]) => {
      const cloned = cloneLayers(snapshot);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const next = [...sliced, cloned].slice(-40);
        setHistoryIndex(next.length - 1);
        return next;
      });
    },
    [historyIndex]
  );

  const commitCurrentHistory = useCallback(() => {
    pushHistory(layersRef.current);
  }, [pushHistory]);

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setLayers(cloneLayers(history[nextIdx]));
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setLayers(cloneLayers(history[nextIdx]));
  }, [history, historyIndex]);

  const updateLayerLive = useCallback((id: string, patch: Partial<OverlayLayer>) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? ({ ...l, ...patch } as OverlayLayer) : l))
    );
  }, []);

  const updateLayer = useCallback(
    (id: string, patch: Partial<OverlayLayer>, commit = false) => {
      setLayers((prev) => {
        const next = prev.map((l) => (l.id === id ? ({ ...l, ...patch } as OverlayLayer) : l));
        if (commit) {
          window.setTimeout(() => pushHistory(next), 0);
        }
        return next;
      });
    },
    [pushHistory]
  );

  const updateLayout = useCallback((patch: Partial<LayoutSettings>) => {
    setLayout((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectPresetPaper = useCallback((presetId: PaperPresetId) => {
    if (presetId === 'Custom') {
      setLayout((prev) => ({ ...prev, presetId: 'Custom' }));
      return;
    }
    const preset = PAPER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setLayout((prev) => {
      const isLandscape = prev.orientation === 'landscape';
      return {
        ...prev,
        presetId,
        widthMm: isLandscape ? preset.heightMm : preset.widthMm,
        heightMm: isLandscape ? preset.widthMm : preset.heightMm,
      };
    });
  }, []);

  const handleToggleOrientation = useCallback((target: 'landscape' | 'portrait') => {
    setLayout((prev) => {
      if (prev.orientation === target) return prev;
      return {
        ...prev,
        orientation: target,
        widthMm: prev.heightMm,
        heightMm: prev.widthMm,
      };
    });
  }, []);

  const handleAutoMatchOrientation = useCallback(() => {
    if (!background) return;
    const target: 'landscape' | 'portrait' =
      background.aspectRatio >= 1 ? 'landscape' : 'portrait';
    handleToggleOrientation(target);
    notify(
      `Orientasi kertas disesuaikan ke ${target === 'landscape' ? 'Landscape' : 'Portrait'}.`,
      'success'
    );
  }, [background, handleToggleOrientation, notify]);

  const handleBlankFile = useCallback(
    async (file: File) => {
      try {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const asset = isPdf
          ? await loadPdfBlankFirstPage(file)
          : await loadImageBlank(file);

        setBackground(asset);
        setLayout((prev) => {
          const next = { ...prev, showGuideInEditor: true };
          if (prev.autoMatchOrientation) {
            const desired: 'landscape' | 'portrait' =
              asset.aspectRatio >= 1 ? 'landscape' : 'portrait';
            if (desired !== prev.orientation) {
              next.orientation = desired;
              next.widthMm = prev.heightMm;
              next.heightMm = prev.widthMm;
            }
          }
          return next;
        });

        notify(`Blangko "${file.name}" dimuat (${asset.dpi} DPI).`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Gagal memuat file blangko.', 'error');
      }
    },
    [notify]
  );

  const handleAddText = useCallback(() => {
    const id = `text-${Date.now()}`;
    const boxW = Math.min(130, Math.round(layout.widthMm * 0.5));
    const newLayer: TextLayer = {
      id,
      name: `Teks Baru ${layers.filter((l) => l.kind === 'text').length + 1}`,
      kind: 'text',
      text: 'Teks Baru',
      xMm: round2((layout.widthMm - boxW) / 2),
      yMm: round2(layout.heightMm / 2 - 8),
      widthMm: boxW,
      heightMm: 14,
      locked: false,
      visible: true,
      fontFamily: 'Plus Jakarta Sans',
      fontSizePt: 18,
      bold: false,
      italic: false,
      underline: false,
      color: '#0f172a',
      lineHeight: 1.25,
      letterSpacingEm: 0,
      align: 'center',
      textTransform: 'none',
    };
    const next = [...layers, newLayer];
    setLayers(next);
    setSelectedLayerId(id);
    pushHistory(next);
  }, [layout.widthMm, layout.heightMm, layers, pushHistory]);

  const handleInsertSignature = useCallback(
    (dataUrl: string, name: string) => {
      const id = `sig-${Date.now()}`;
      const sigLayer: OverlayLayer = {
        id,
        name: name || 'Tanda Tangan',
        kind: 'signature',
        src: dataUrl,
        opacity: 100,
        xMm: round2(layout.widthMm - layout.margins.right - 56),
        yMm: round2(layout.heightMm - layout.margins.bottom - 38),
        widthMm: 50,
        heightMm: 22,
        locked: false,
        visible: true,
      };
      const next = [...layers, sigLayer];
      setLayers(next);
      setSelectedLayerId(id);
      pushHistory(next);
      notify('Tanda tangan berhasil ditambahkan ke kanvas.', 'success');
    },
    [layout, layers, pushHistory, notify]
  );

  const handleDuplicateLayer = useCallback(
    (id: string) => {
      const target = layers.find((l) => l.id === id);
      if (!target) return;
      const copy: OverlayLayer = {
        ...JSON.parse(JSON.stringify(target)),
        id: `${target.kind}-${Date.now()}`,
        name: `${target.name} (Salinan)`,
        xMm: round2(target.xMm + 5),
        yMm: round2(target.yMm + 5),
        locked: false,
      };
      const next = [...layers, copy];
      setLayers(next);
      setSelectedLayerId(copy.id);
      pushHistory(next);
    },
    [layers, pushHistory]
  );

  const handleDeleteLayer = useCallback(
    (id: string) => {
      const next = layers.filter((l) => l.id !== id);
      setLayers(next);
      if (selectedLayerId === id) {
        setSelectedLayerId(next[next.length - 1]?.id ?? null);
      }
      pushHistory(next);
    },
    [layers, selectedLayerId, pushHistory]
  );

  const handleMoveLayerOrder = useCallback(
    (id: string, dir: 'up' | 'down') => {
      const idx = layers.findIndex((l) => l.id === id);
      if (idx === -1) return;
      const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= layers.length) return;
      const next = [...layers];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      setLayers(next);
      pushHistory(next);
    },
    [layers, pushHistory]
  );

  const handleAlignSelected = useCallback(
    (action: AlignAction) => {
      if (!selectedLayerId) return;
      const target = layers.find((l) => l.id === selectedLayerId);
      if (!target || target.locked) return;

      let xMm = target.xMm;
      let yMm = target.yMm;
      if (action === 'left-margin') xMm = layout.margins.left;
      if (action === 'center-h') xMm = (layout.widthMm - target.widthMm) / 2;
      if (action === 'right-margin') xMm = layout.widthMm - layout.margins.right - target.widthMm;
      if (action === 'top-margin') yMm = layout.margins.top;
      if (action === 'center-v') yMm = (layout.heightMm - target.heightMm) / 2;
      if (action === 'bottom-margin') yMm = layout.heightMm - layout.margins.bottom - target.heightMm;

      updateLayer(target.id, { xMm: round2(xMm), yMm: round2(yMm) }, true);
    },
    [selectedLayerId, layers, layout, updateLayer]
  );

  const handleInsertVariable = useCallback(
    (varName: string) => {
      const target = layers.find((l) => l.id === selectedLayerId && l.kind === 'text') as
        | TextLayer
        | undefined;
      if (!target) return;
      updateLayer(target.id, { text: `${target.text}{{${varName}}}` }, true);
    },
    [layers, selectedLayerId, updateLayer]
  );

  // Local Font Access API (Chromium) with seamless zero-permission fallback scan
  const handleScanLocalFonts = useCallback(async () => {
    const mergeDetectedFamilies = (
      families: string[],
      sourceLabel: 'api' | 'fallback',
      blockedInIframe = false
    ) => {
      const existingFamilies = new Set(fonts.map((f) => f.family.toLowerCase()));
      const uniqueSorted = Array.from(new Set(families.filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
      );
      const additions: FontOption[] = [];
      for (const family of uniqueSorted) {
        if (!existingFamilies.has(family.toLowerCase())) {
          additions.push({ family, label: family, source: 'local' });
        }
      }

      if (additions.length > 0) {
        setFonts((prev) => [...prev, ...additions]);
        if (sourceLabel === 'api') {
          notify(`Ditemukan ${additions.length} font lokal di perangkat Anda.`, 'success');
        } else if (blockedInIframe) {
          notify(
            `Berhasil mendeteksi ${additions.length} font sistem tanpa izin tambahan. Unggah .ttf/.otf/.woff2 untuk font khusus lainnya.`,
            'success'
          );
        } else {
          notify(`Berhasil menambahkan ${additions.length} font sistem yang terinstal.`, 'success');
        }
      } else {
        notify(
          blockedInIframe
            ? 'Semua font sistem umum sudah dimuat. Anda juga dapat mengunggah file .ttf/.otf/.woff2.'
            : 'Semua font lokal yang terdeteksi sudah ada di daftar.',
          'info'
        );
      }
    };

    if (typeof window.queryLocalFonts === 'function') {
      try {
        const localList = await window.queryLocalFonts();
        const families = localList.map((f) => f.family).filter(Boolean);
        mergeDetectedFamilies(families, 'api', false);
        return;
      } catch {
        // Iframe Permissions-Policy (SecurityError) or user declined (NotAllowedError):
        // smoothly fall back to zero-permission Canvas detection instead of showing a dead error.
        const fallbackFamilies = detectInstalledSystemFonts();
        mergeDetectedFamilies(fallbackFamilies, 'fallback', true);
        return;
      }
    }

    const fallbackFamilies = detectInstalledSystemFonts();
    mergeDetectedFamilies(fallbackFamilies, 'fallback', false);
  }, [fonts, notify]);

  // Custom local font file upload (.ttf / .otf / .woff2) — supports multiple files
  const handleUploadCustomFont = useCallback(
    async (files: FileList | File) => {
      const list = files instanceof File ? [files] : Array.from(files);
      let loadedCount = 0;
      let lastLoadedFamily = '';

      for (const file of list) {
        try {
          const cleanFamily = file.name
            .replace(/\.(ttf|otf|woff2|woff)$/i, '')
            .replace(/[-_]+/g, ' ')
            .trim();
          const buffer = await file.arrayBuffer();
          const bufferCopy = buffer.slice(0);
          const face = new FontFace(cleanFamily, buffer);
          const loaded = await face.load();
          document.fonts.add(loaded);
          void saveCustomFont(cleanFamily, bufferCopy);

          setFonts((prev) => {
            const exists = prev.some((f) => f.family.toLowerCase() === cleanFamily.toLowerCase());
            return exists
              ? prev
              : [{ family: cleanFamily, label: cleanFamily, source: 'uploaded' }, ...prev];
          });

          loadedCount += 1;
          lastLoadedFamily = cleanFamily;
        } catch {
          notify(`Font "${file.name}" gagal dimuat. Pastikan format .ttf/.otf/.woff2.`, 'error');
        }
      }

      if (loadedCount > 0) {
        if (selectedLayerId && lastLoadedFamily) {
          const sel = layers.find((l) => l.id === selectedLayerId);
          if (sel && sel.kind === 'text') {
            updateLayer(sel.id, { fontFamily: lastLoadedFamily }, true);
          }
        }
        notify(
          loadedCount === 1
            ? `Font kustom "${lastLoadedFamily}" siap digunakan.`
            : `${loadedCount} font kustom berhasil dimuat dan siap digunakan.`,
          'success'
        );
      }
    },
    [selectedLayerId, layers, updateLayer, notify]
  );

  // Preset Save / Load / Delete
  const handleSavePreset = useCallback(
    (name: string) => {
      const entry: SavedPreset = {
        id: `preset-${Date.now()}`,
        name,
        updatedAt: new Date().toISOString(),
        layout: JSON.parse(JSON.stringify(layout)),
        layers: cloneLayers(layers),
        backgroundName: background?.name,
      };
      const next = [entry, ...savedPresets];
      setSavedPresets(next);
      savePresetsToStorage(next);
      notify(`Preset "${name}" disimpan di penyimpanan lokal.`, 'success');
    },
    [layout, layers, background, savedPresets, notify]
  );

  const handleLoadPreset = useCallback(
    (preset: { name: string; layout: LayoutSettings; layers: OverlayLayer[] }) => {
      setLayout(JSON.parse(JSON.stringify(preset.layout)));
      const nextLayers = cloneLayers(preset.layers);
      setLayers(nextLayers);
      setSelectedLayerId(nextLayers[0]?.id ?? null);
      pushHistory(nextLayers);
      notify(`Preset "${preset.name}" berhasil dimuat.`, 'success');
    },
    [pushHistory, notify]
  );

  const handleDeletePreset = useCallback(
    (id: string) => {
      const next = savedPresets.filter((p) => p.id !== id);
      setSavedPresets(next);
      savePresetsToStorage(next);
      notify('Preset dihapus.', 'info');
    },
    [savedPresets, notify]
  );

  const bgHydratedRef = useRef(false);

  // Restore uploaded blank image/PDF and custom fonts from IndexedDB on boot
  useEffect(() => {
    let active = true;
    void (async () => {
      const savedBg = await loadBackgroundAsset();
      if (active && savedBg) {
        setBackground(savedBg);
      }
      bgHydratedRef.current = true;
      const savedFonts = await loadAllCustomFonts();
      if (active && savedFonts.length > 0) {
        const added: FontOption[] = [];
        for (const item of savedFonts) {
          try {
            const face = new FontFace(item.family, item.buffer.slice(0));
            const loaded = await face.load();
            document.fonts.add(loaded);
            added.push({ family: item.family, label: item.family, source: 'uploaded' });
          } catch {
            // Skip unreadable font entry
          }
        }
        if (active && added.length > 0) {
          setFonts((prev) => {
            const existing = new Set(prev.map((f) => f.family.toLowerCase()));
            const uniqueNew = added.filter((a) => !existing.has(a.family.toLowerCase()));
            return uniqueNew.length > 0 ? [...uniqueNew, ...prev] : prev;
          });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace (layout, layers, batch data, active row) with light debounce
  useEffect(() => {
    const timer = window.setTimeout(() => {
      savePersistedWorkspace({
        layout,
        layers,
        batchData,
        activeRowIndex,
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [layout, layers, batchData, activeRowIndex]);

  // Persist uploaded blank background in IndexedDB (only after initial load completes)
  useEffect(() => {
    if (!bgHydratedRef.current) return;
    void saveBackgroundAsset(background);
  }, [background]);

  const handleSaveDataNow = useCallback(() => {
    savePersistedWorkspace({
      layout,
      layers,
      batchData,
      activeRowIndex,
    });
    if (bgHydratedRef.current) {
      void saveBackgroundAsset(background);
    }
    try {
      const currentSheet = sheetSyncRef.current;
      if (currentSheet) {
        localStorage.setItem(
          SHEET_META_KEY,
          JSON.stringify({
            spreadsheetId: currentSheet.spreadsheetId,
            spreadsheetUrl: currentSheet.spreadsheetUrl,
            spreadsheetTitle: currentSheet.spreadsheetTitle,
            sheetTitle: currentSheet.sheetTitle,
            tabs: currentSheet.tabs,
            autoSync: currentSheet.autoSync,
            intervalSec: currentSheet.intervalSec,
            lastSyncedAt: currentSheet.lastSyncedAt,
            linkedEmail: currentSheet.linkedEmail ?? null,
          })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
    notify('Data & koneksi berhasil disimpan di browser.', 'success');
  }, [layout, layers, batchData, activeRowIndex, background, notify]);

  // Persist non-secret Google Sheets metadata (never OAuth tokens)
  useEffect(() => {
    try {
      if (!sheetSync) {
        localStorage.removeItem(SHEET_META_KEY);
      } else {
        localStorage.setItem(
          SHEET_META_KEY,
          JSON.stringify({
            spreadsheetId: sheetSync.spreadsheetId,
            spreadsheetUrl: sheetSync.spreadsheetUrl,
            spreadsheetTitle: sheetSync.spreadsheetTitle,
            sheetTitle: sheetSync.sheetTitle,
            tabs: sheetSync.tabs,
            autoSync: sheetSync.autoSync,
            intervalSec: sheetSync.intervalSec,
            lastSyncedAt: sheetSync.lastSyncedAt,
            linkedEmail: sheetSync.linkedEmail ?? null,
          })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [
    sheetSync?.spreadsheetId,
    sheetSync?.spreadsheetUrl,
    sheetSync?.spreadsheetTitle,
    sheetSync?.sheetTitle,
    sheetSync?.tabs,
    sheetSync?.autoSync,
    sheetSync?.intervalSec,
    sheetSync?.lastSyncedAt,
    sheetSync?.linkedEmail,
  ]);

  // Initialize Firebase Auth listener (keeps user session connected across reload;
  // OAuth access token stays strictly in memory and auto-renews via GIS when possible)
  useEffect(() => {
    return initGoogleAuth(
      (user, accessToken) => {
        setGoogleUser(user);
        setGoogleToken(accessToken);
        if (accessToken) {
          setSheetSync((prev) =>
            prev ? { ...prev, linkedEmail: user.email ?? prev.linkedEmail } : prev
          );
          const saved = sheetSyncRef.current;
          if (saved?.spreadsheetId && saved.sheetTitle && saved.autoSync) {
            void pullSheetData(saved.spreadsheetId, saved.sheetTitle, accessToken, true);
          }
        }
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
  }, []);

  const pullSheetData = useCallback(
    async (
      targetId: string,
      targetTab: string,
      accessToken: string,
      silent = false
    ) => {
      setSheetSync((prev) =>
        prev ? { ...prev, isSyncing: true, lastError: null } : prev
      );
      try {
        const nextDataset = await fetchSheetDataset(targetId, targetTab, accessToken);
        const nextHash = serializeDatasetHash(nextDataset);
        const changed = nextHash !== lastDatasetHashRef.current;

        if (changed) {
          lastDatasetHashRef.current = nextHash;
          setBatchData(nextDataset);
          setActiveRowIndex((idx) => Math.min(idx, Math.max(0, nextDataset.rows.length - 1)));
          if (silent) {
            notify(
              `Data otomatis diperbarui dari Google Sheets (${nextDataset.rows.length} baris).`,
              'success'
            );
          } else {
            notify(
              `Berhasil menyinkronkan ${nextDataset.rows.length} baris dari "${targetTab}".`,
              'success'
            );
          }
        } else if (!silent) {
          notify('Data sudah paling baru (tidak ada perubahan di spreadsheet).', 'info');
        }

        setSheetSync((prev) =>
          prev
            ? {
                ...prev,
                isSyncing: false,
                lastSyncedAt: formatClock(new Date()),
                lastError: null,
              }
            : prev
        );
      } catch (err) {
        if (err instanceof SheetsAuthError) {
          clearCachedSheetsToken();
          setGoogleToken(null);
          setSheetSync((prev) =>
            prev
              ? { ...prev, isSyncing: false, lastError: err.message }
              : prev
          );
          if (!silent) notify(err.message, 'warning');
          return;
        }
        const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan spreadsheet.';
        setSheetSync((prev) =>
          prev ? { ...prev, isSyncing: false, lastError: msg } : prev
        );
        if (!silent) notify(msg, 'error');
      }
    },
    [notify]
  );

  const handleGoogleSignIn = useCallback(async () => {
    setIsGoogleSigningIn(true);
    try {
      const result = await signInWithGoogleSheets();
      setGoogleUser(result.user);
      setGoogleToken(result.accessToken);
      setSheetSync((prev) =>
        prev ? { ...prev, linkedEmail: result.user.email ?? prev.linkedEmail } : prev
      );
      notify(`Terhubung sebagai ${result.user.email ?? 'Akun Google'}.`, 'success');

      // Auto-refresh previously linked spreadsheet after signing back in
      const saved = sheetSyncRef.current;
      if (saved?.spreadsheetId && saved.sheetTitle) {
        await pullSheetData(saved.spreadsheetId, saved.sheetTitle, result.accessToken, false);
      }
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau pop-up diblokir.',
        'warning'
      );
    } finally {
      setIsGoogleSigningIn(false);
    }
  }, [notify, pullSheetData]);

  const handleResumeGoogleAccess = useCallback(async () => {
    setIsGoogleSigningIn(true);
    try {
      const result = await resumeGoogleSheetsAccess();
      setGoogleUser(result.user);
      setGoogleToken(result.accessToken);
      setSheetSync((prev) =>
        prev ? { ...prev, linkedEmail: result.user.email ?? prev.linkedEmail } : prev
      );
      const saved = sheetSyncRef.current;
      if (saved?.spreadsheetId && saved.sheetTitle) {
        await pullSheetData(saved.spreadsheetId, saved.sheetTitle, result.accessToken, false);
      } else {
        notify(`Koneksi Google (${result.user.email ?? 'Akun Google'}) aktif kembali.`, 'success');
      }
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Gagal melanjutkan koneksi Google. Silakan coba lagi.',
        'warning'
      );
    } finally {
      setIsGoogleSigningIn(false);
    }
  }, [notify, pullSheetData]);

  const handleGoogleSignOut = useCallback(async () => {
    await signOutGoogleSheets();
    setGoogleUser(null);
    setGoogleToken(null);
    notify('Berhasil keluar dari akun Google.', 'info');
  }, [notify]);

  const handleConnectSpreadsheet = useCallback(
    async (urlOrId: string) => {
      let token = tokenRef.current;
      if (!token && googleUser) {
        try {
          const renewed = await resumeGoogleSheetsAccess();
          token = renewed.accessToken;
          setGoogleUser(renewed.user);
          setGoogleToken(renewed.accessToken);
        } catch {
          notify('Silakan klik "Aktifkan Izin Sinkron" terlebih dahulu.', 'warning');
          return;
        }
      }
      if (!token) {
        notify('Silakan masuk dengan Google terlebih dahulu.', 'warning');
        return;
      }
      const spreadsheetId = parseSpreadsheetId(urlOrId);
      if (!spreadsheetId) {
        notify('Format link atau ID Google Sheets tidak valid.', 'error');
        return;
      }

      try {
        const meta = await fetchSpreadsheetMeta(spreadsheetId, token);
        const firstTab = meta.tabs[0].title;
        const nextConfig: SheetSyncConfig = {
          spreadsheetId,
          spreadsheetUrl: urlOrId,
          spreadsheetTitle: meta.title,
          sheetTitle: firstTab,
          tabs: meta.tabs,
          autoSync: true,
          intervalSec: sheetSyncRef.current?.intervalSec ?? 10,
          lastSyncedAt: null,
          lastError: null,
          isSyncing: true,
          linkedEmail: googleUser?.email ?? sheetSyncRef.current?.linkedEmail ?? null,
        };
        setSheetSync(nextConfig);
        await pullSheetData(spreadsheetId, firstTab, token, false);
      } catch (err) {
        if (err instanceof SheetsAuthError) {
          clearCachedSheetsToken();
          setGoogleToken(null);
        }
        notify(
          err instanceof Error ? err.message : 'Gagal menghubungkan ke Google Sheets.',
          'error'
        );
      }
    },
    [notify, pullSheetData]
  );

  const handleSelectSheetTab = useCallback(
    async (sheetTitle: string) => {
      const current = sheetSyncRef.current;
      const token = tokenRef.current;
      if (!current || !token) return;
      setSheetSync((prev) => (prev ? { ...prev, sheetTitle } : prev));
      await pullSheetData(current.spreadsheetId, sheetTitle, token, false);
    },
    [pullSheetData]
  );

  const handleSyncNow = useCallback(async () => {
    const current = sheetSyncRef.current;
    const token = tokenRef.current;
    if (!current || !token) return;
    await pullSheetData(current.spreadsheetId, current.sheetTitle, token, false);
  }, [pullSheetData]);

  const handleUpdateSheetSync = useCallback((patch: Partial<SheetSyncConfig>) => {
    setSheetSync((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const handleDisconnectSpreadsheet = useCallback(() => {
    setSheetSync(null);
    notify('Koneksi Google Sheets diputuskan.', 'info');
  }, [notify]);

  // Automatic background polling for Google Sheets updates
  useEffect(() => {
    if (!sheetSync?.autoSync || !sheetSync.spreadsheetId || !sheetSync.sheetTitle || !googleToken) {
      return;
    }
    const intervalMs = Math.max(5, sheetSync.intervalSec) * 1000;
    const timer = window.setInterval(() => {
      const cur = sheetSyncRef.current;
      const tok = tokenRef.current;
      if (!cur || !tok || cur.isSyncing || !cur.autoSync) return;
      void pullSheetData(cur.spreadsheetId, cur.sheetTitle, tok, true);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    sheetSync?.autoSync,
    sheetSync?.spreadsheetId,
    sheetSync?.sheetTitle,
    sheetSync?.intervalSec,
    googleToken,
    pullSheetData,
  ]);

  // Print & Export PDF handlers
  const handleTriggerPrint = useCallback((scope: 'current' | 'all') => {
    setPrintScope(scope);
    setShowPrintPreview(false);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }, []);

  const handleExportPdf = useCallback(
    async (scope: 'current' | 'all') => {
      setIsExportingPdf(true);
      try {
        const rowsToExport =
          scope === 'current'
            ? batchData.rows[activeRowIndex]
              ? [batchData.rows[activeRowIndex]]
              : []
            : batchData.rows;

        await exportOverlayPdf({
          layout,
          layers,
          rows: rowsToExport,
          fileName: `piagam-overlay-${layout.presetId.toLowerCase()}`,
        });
        notify(
          `PDF overlay (${Math.max(1, rowsToExport.length)} halaman) berhasil diekspor.`,
          'success'
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Gagal mengekspor PDF.', 'error');
      } finally {
        setIsExportingPdf(false);
      }
    },
    [batchData.rows, activeRowIndex, layout, layers, notify]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedLayerId) {
        e.preventDefault();
        handleDuplicateLayer(selectedLayerId);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerId) {
        e.preventDefault();
        handleDeleteLayer(selectedLayerId);
        return;
      }

      if (
        selectedLayerId &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
      ) {
        const layer = layersRef.current.find((l) => l.id === selectedLayerId);
        if (!layer || layer.locked) return;
        e.preventDefault();
        const step = e.shiftKey ? 2 : 0.5;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        updateLayer(layer.id, { xMm: round2(layer.xMm + dx), yMm: round2(layer.yMm + dy) }, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, selectedLayerId, handleDuplicateLayer, handleDeleteLayer, updateLayer]);

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId]
  );

  const printRows = useMemo(() => {
    if (printScope === 'current') {
      return batchData.rows[activeRowIndex] ? [batchData.rows[activeRowIndex]] : [];
    }
    return batchData.rows;
  }, [printScope, batchData.rows, activeRowIndex]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col studio-backdrop text-slate-100">
      {/* Hidden blank file input */}
      <input
        ref={blankInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleBlankFile(file);
          e.target.value = '';
        }}
      />

      {/* Clean 3-Zone Top Bar */}
      <header className="h-14 px-5 flex items-center justify-between gap-8 border-b border-slate-400/12 bg-slate-950/45 backdrop-blur-md shrink-0 z-30 no-print">
        <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          PiagamPrint
        </span>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
          <button
            type="button"
            onClick={() => blankInputRef.current?.click()}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Unggah Blangko
          </button>
          <button
            type="button"
            onClick={() => setShowBatchModal(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Data Massal
          </button>
          <button
            type="button"
            onClick={() => setShowSignatureModal(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Tanda Tangan
          </button>
          <button
            type="button"
            onClick={() => setShowPresetModal(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Preset Tersimpan
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setShowPrintPreview(true)}
          className="clay-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Pratinjau Cetak</span>
        </button>
      </header>

      {/* Main 3-Column Studio Workspace */}
      <main className="flex-1 min-h-0 flex items-stretch gap-3.5 p-3.5 no-print">
        <LeftToolbar
          layers={layers}
          selectedLayerId={selectedLayerId}
          canUndo={historyIndex > 0}
          canRedo={historyIndex < history.length - 1}
          onUploadBlank={() => blankInputRef.current?.click()}
          onAddText={handleAddText}
          onOpenSignature={() => setShowSignatureModal(true)}
          onOpenBatchData={() => setShowBatchModal(true)}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onSelectLayer={setSelectedLayerId}
          onToggleLock={(id) => {
            const target = layers.find((l) => l.id === id);
            if (target) updateLayer(id, { locked: !target.locked }, true);
          }}
          onToggleVisible={(id) => {
            const target = layers.find((l) => l.id === id);
            if (target) updateLayer(id, { visible: !target.visible }, true);
          }}
          onDeleteLayer={handleDeleteLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onMoveLayerOrder={handleMoveLayerOrder}
          onAlignSelected={handleAlignSelected}
        />

        <CanvasStage
          layout={layout}
          background={background}
          layers={layers}
          selectedLayerId={selectedLayerId}
          batchData={batchData}
          activeRowIndex={activeRowIndex}
          sheetSync={sheetSync}
          isSheetAuthed={Boolean(googleToken)}
          onOpenBatchData={() => setShowBatchModal(true)}
          onChangeRowIndex={setActiveRowIndex}
          onSelectLayer={setSelectedLayerId}
          onUpdateLayerLive={updateLayerLive}
          onCommitHistory={commitCurrentHistory}
          onToggleGuideVisible={() =>
            updateLayout({ showGuideInEditor: !layout.showGuideInEditor })
          }
          onDropBlankFile={handleBlankFile}
        />

        <RightInspector
          layout={layout}
          background={background}
          selectedLayer={selectedLayer}
          fonts={fonts}
          variables={batchData.columns}
          localFontSupported={localFontSupported}
          isExportingPdf={isExportingPdf}
          onScanLocalFonts={handleScanLocalFonts}
          onUploadCustomFont={handleUploadCustomFont}
          onUpdateLayout={updateLayout}
          onSelectPresetPaper={handleSelectPresetPaper}
          onToggleOrientation={handleToggleOrientation}
          onAutoMatchOrientation={handleAutoMatchOrientation}
          onUpdateLayer={updateLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onDeleteLayer={handleDeleteLayer}
          onInsertVariable={handleInsertVariable}
          onOpenPrintPreview={() => setShowPrintPreview(true)}
          onExportPdf={() =>
            handleExportPdf(batchData.rows.length > 1 ? 'all' : 'current')
          }
          onOpenPresets={() => setShowPresetModal(true)}
          onSaveData={handleSaveDataNow}
        />
      </main>

      {/* Modals */}
      {showPrintPreview && (
        <PrintPreviewModal
          layout={layout}
          layers={layers}
          batchData={batchData}
          activeRowIndex={activeRowIndex}
          isExportingPdf={isExportingPdf}
          onClose={() => setShowPrintPreview(false)}
          onPrint={handleTriggerPrint}
          onExportPdf={handleExportPdf}
        />
      )}

      {showBatchModal && (
        <BatchDataModal
          dataset={batchData}
          activeRowIndex={activeRowIndex}
          googleUser={googleUser}
          googleToken={googleToken}
          isSigningIn={isGoogleSigningIn}
          sheetSync={sheetSync}
          onChangeDataset={(next) => {
            lastDatasetHashRef.current = serializeDatasetHash(next);
            setBatchData(next);
          }}
          onSelectRow={setActiveRowIndex}
          onGoogleSignIn={handleGoogleSignIn}
          onResumeGoogleAccess={handleResumeGoogleAccess}
          onGoogleSignOut={handleGoogleSignOut}
          onConnectSpreadsheet={handleConnectSpreadsheet}
          onSelectSheetTab={handleSelectSheetTab}
          onSyncNow={handleSyncNow}
          onUpdateSheetSync={handleUpdateSheetSync}
          onDisconnectSpreadsheet={handleDisconnectSpreadsheet}
          onSaveData={handleSaveDataNow}
          onClose={() => setShowBatchModal(false)}
          onNotify={notify}
        />
      )}

      {showSignatureModal && (
        <SignatureModal
          onInsert={handleInsertSignature}
          onClose={() => setShowSignatureModal(false)}
        />
      )}

      {showPresetModal && (
        <PresetModal
          presets={savedPresets}
          currentLayout={layout}
          currentLayers={layers}
          backgroundName={background?.name}
          onSaveNew={handleSavePreset}
          onLoadPreset={handleLoadPreset}
          onDeletePreset={handleDeletePreset}
          onClose={() => setShowPresetModal(false)}
          onNotify={notify}
        />
      )}

      {/* Hidden Strict Overlay Print DOM */}
      <PrintLayer layout={layout} layers={layers} rows={printRows} />

      {/* Subtle Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 pointer-events-none no-print">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-2 rounded-xl text-xs font-medium backdrop-blur-md border shadow-xl ${
                t.tone === 'success'
                  ? 'bg-emerald-950/85 border-emerald-400/40 text-emerald-100'
                  : t.tone === 'error'
                  ? 'bg-rose-950/85 border-rose-400/40 text-rose-100'
                  : t.tone === 'warning'
                  ? 'bg-amber-950/85 border-amber-400/40 text-amber-100'
                  : 'bg-slate-900/90 border-indigo-400/35 text-slate-100'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
