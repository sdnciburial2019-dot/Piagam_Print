import * as XLSX from 'xlsx';
import type { BatchDataset, LayoutSettings, OverlayLayer, SavedPreset } from '../types';

const PRESETS_KEY = 'piagamprint_presets_v1';

export function loadSavedPresets(): SavedPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePresetsToStorage(presets: SavedPreset[]): void {
  localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
}

export function exportPresetJson(preset: {
  name: string;
  layout: LayoutSettings;
  layers: OverlayLayer[];
  backgroundName?: string;
}): void {
  const payload = {
    app: 'PiagamPrint',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...preset,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'preset';
  a.href = url;
  a.download = `piagamprint-${slug}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importPresetJson(file: File): Promise<{
  name: string;
  layout: LayoutSettings;
  layers: OverlayLayer[];
  backgroundName?: string;
}> {
  const text = await file.text();
  const data = JSON.parse(text);
  if (!data || !data.layout || !Array.isArray(data.layers)) {
    throw new Error('Format file preset JSON tidak sesuai.');
  }
  return {
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : file.name.replace(/\.json$/i, ''),
    layout: data.layout as LayoutSettings,
    layers: data.layers as OverlayLayer[],
    backgroundName: typeof data.backgroundName === 'string' ? data.backgroundName : undefined,
  };
}

export async function importBatchSpreadsheet(file: File): Promise<BatchDataset> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File tidak memiliki lembar data.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new Error('Tidak ada baris data yang ditemukan di file ini.');
  }

  const columnSet = new Set<string>();
  const rows: Record<string, string>[] = rawRows.map((raw) => {
    const clean: Record<string, string> = {};
    for (const [key, val] of Object.entries(raw)) {
      const normalizedKey = key.trim().toUpperCase().replace(/\s+/g, '_');
      if (!normalizedKey) continue;
      columnSet.add(normalizedKey);
      clean[normalizedKey] = val === null || val === undefined ? '' : String(val);
    }
    return clean;
  });

  const columns = Array.from(columnSet);
  if (columns.length === 0) {
    throw new Error('Kolom header tidak ditemukan di baris pertama.');
  }

  return { columns, rows };
}

export function downloadCsvTemplate(columns: string[]): void {
  const headers = columns.length > 0 ? columns : ['NAMA', 'PERINGKAT', 'NOMOR', 'KEGIATAN', 'TANGGAL'];
  const sample = headers.map((col) => {
    if (col === 'NAMA') return 'Contoh Nama Peserta';
    if (col === 'PERINGKAT') return 'Juara 1';
    if (col === 'NOMOR') return '421.2/001/2026';
    if (col === 'TANGGAL') return 'Bandung, 18 Mei 2026';
    return `Nilai ${col}`;
  });
  const escapeCsv = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const csv = [headers.map(escapeCsv).join(','), sample.map(escapeCsv).join(',')].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template-data-piagam.csv';
  a.click();
  URL.revokeObjectURL(url);
}
