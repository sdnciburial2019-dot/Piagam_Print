import type { BatchDataset, SheetTabInfo } from '../types';

export class SheetsAuthError extends Error {
  constructor(message = 'Sesi Google telah berakhir. Silakan masuk kembali.') {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

/**
 * Extract spreadsheet ID from a full Google Sheets URL or return a bare ID.
 */
export function parseSpreadsheetId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;

  const urlMatch = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];

  // Fallback for plain IDs (typically 25-60 URL-safe characters)
  if (/^[a-zA-Z0-9-_]{20,}$/.test(input)) return input;
  return null;
}

export function normalizeColumnName(raw: string, fallbackIndex: number): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^\p{L}\p{N}_]/gu, '');
  return cleaned || `KOLOM_${fallbackIndex + 1}`;
}

export async function fetchSpreadsheetMeta(
  spreadsheetId: string,
  accessToken: string
): Promise<{ title: string; tabs: SheetTabInfo[] }> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties(sheetId,title)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    throw new SheetsAuthError();
  }
  if (res.status === 403) {
    throw new Error(
      'Tidak memiliki izin akses ke spreadsheet ini. Pastikan akun Google Anda bisa melihat file tersebut.'
    );
  }
  if (res.status === 404) {
    throw new Error('Spreadsheet tidak ditemukan. Periksa kembali link atau ID Google Sheets.');
  }
  if (!res.ok) {
    throw new Error(`Gagal memuat metadata spreadsheet (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    properties?: { title?: string };
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  };

  const title = data.properties?.title || 'Spreadsheet Tanpa Judul';
  const tabs: SheetTabInfo[] = (data.sheets ?? [])
    .map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? 'Sheet1',
    }))
    .filter((t) => Boolean(t.title));

  if (tabs.length === 0) {
    throw new Error('Spreadsheet tidak memiliki tab lembar kerja yang dapat dibaca.');
  }

  return { title, tabs };
}

export async function fetchSheetDataset(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<BatchDataset> {
  const safeRange = `'${sheetTitle.replace(/'/g, "''")}'`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(safeRange)}?valueRenderOption=FORMATTED_VALUE`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    throw new SheetsAuthError();
  }
  if (!res.ok) {
    throw new Error(`Gagal membaca isi tab "${sheetTitle}" (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as { values?: string[][] };
  const rawValues = data.values ?? [];

  if (rawValues.length === 0) {
    throw new Error(`Tab "${sheetTitle}" masih kosong.`);
  }

  // Deduplicate normalized header names from row 1
  const headerRow = rawValues[0] ?? [];
  const used = new Map<string, number>();
  const columns: string[] = headerRow.map((cell, idx) => {
    const base = normalizeColumnName(String(cell ?? ''), idx);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });

  if (columns.length === 0) {
    throw new Error(`Baris pertama pada tab "${sheetTitle}" tidak memiliki header kolom.`);
  }

  const rows: Record<string, string>[] = rawValues
    .slice(1)
    .filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''))
    .map((r) => {
      const obj: Record<string, string> = {};
      columns.forEach((col, idx) => {
        obj[col] = r[idx] !== undefined && r[idx] !== null ? String(r[idx]) : '';
      });
      return obj;
    });

  // Always preserve at least 1 editable row if sheet only has headers
  if (rows.length === 0) {
    const emptyRow: Record<string, string> = {};
    columns.forEach((c) => {
      emptyRow[c] = '';
    });
    rows.push(emptyRow);
  }

  return { columns, rows };
}

export function serializeDatasetHash(dataset: BatchDataset): string {
  return JSON.stringify(dataset);
}
