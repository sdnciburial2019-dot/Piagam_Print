import type { BatchDataset, FontOption, LayoutSettings, OverlayLayer, PaperPreset } from './types';

export const PAPER_PRESETS: PaperPreset[] = [
  { id: 'A4', label: 'A4', widthMm: 210, heightMm: 297, note: 'Standar piagam / sertifikat modern' },
  { id: 'F4', label: 'F4 / Folio', widthMm: 215, heightMm: 330, note: 'Blangko dinas dan sekolah Indonesia' },
  { id: 'A3', label: 'A3', widthMm: 297, heightMm: 420, note: 'Sertifikat besar atau plakat cetak' },
  { id: 'B5', label: 'B5', widthMm: 176, heightMm: 250, note: 'Piagam sedang / buku penghargaan' },
  { id: 'A5', label: 'A5', widthMm: 148, heightMm: 210, note: 'Piagam mini atau kupon penghargaan' },
  { id: 'Letter', label: 'Letter', widthMm: 215.9, heightMm: 279.4, note: 'Standar blangko US Letter' },
  { id: 'Custom', label: 'Kustom', widthMm: 210, heightMm: 297, note: 'Ukuran bebas (mm / cm / inci)' },
];

export const BUILTIN_FONTS: FontOption[] = [
  { family: 'Playfair Display', label: 'Playfair Display', source: 'preset' },
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond', source: 'preset' },
  { family: 'Cinzel', label: 'Cinzel', source: 'preset' },
  { family: 'Lora', label: 'Lora', source: 'preset' },
  { family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', source: 'preset' },
  { family: 'Times New Roman', label: 'Times New Roman', source: 'system' },
  { family: 'Georgia', label: 'Georgia', source: 'system' },
  { family: 'Arial', label: 'Arial', source: 'system' },
  { family: 'Calibri', label: 'Calibri', source: 'system' },
  { family: 'Trebuchet MS', label: 'Trebuchet MS', source: 'system' },
  { family: 'Verdana', label: 'Verdana', source: 'system' },
  { family: 'Courier New', label: 'Courier New', source: 'system' },
];

export const DEFAULT_LAYOUT: LayoutSettings = {
  presetId: 'A4',
  orientation: 'landscape',
  widthMm: 297,
  heightMm: 210,
  unit: 'mm',
  backgroundFit: 'stretch',
  guideOpacity: 72,
  showGrid: false,
  showMargins: true,
  showRuler: true,
  showGuideInEditor: true,
  margins: {
    top: 16,
    right: 18,
    bottom: 16,
    left: 18,
  },
  offsetXMm: 0,
  offsetYMm: 0,
  autoMatchOrientation: true,
};

export const INITIAL_BATCH_DATA: BatchDataset = {
  columns: ['NAMA', 'PERINGKAT', 'NOMOR', 'KEGIATAN', 'TANGGAL'],
  rows: [
    {
      NAMA: 'Ahmad Fauzi Pratama',
      PERINGKAT: 'Juara 1 · Lomba Cerdas Cermat Tingkat Kecamatan',
      NOMOR: '421.2 / 084 / SD-CB / 2026',
      KEGIATAN: 'Atas prestasi gemilang dan dedikasi tinggi dalam kompetisi tahunan',
      TANGGAL: 'Bandung, 18 Mei 2026',
    },
    {
      NAMA: 'Siti Rahma Nuraini',
      PERINGKAT: 'Juara 2 · Lomba Cerdas Cermat Tingkat Kecamatan',
      NOMOR: '421.2 / 085 / SD-CB / 2026',
      KEGIATAN: 'Atas prestasi gemilang dan dedikasi tinggi dalam kompetisi tahunan',
      TANGGAL: 'Bandung, 18 Mei 2026',
    },
    {
      NAMA: 'Rizky Ramadhan Putra',
      PERINGKAT: 'Juara 3 · Lomba Cerdas Cermat Tingkat Kecamatan',
      NOMOR: '421.2 / 086 / SD-CB / 2026',
      KEGIATAN: 'Atas prestasi gemilang dan dedikasi tinggi dalam kompetisi tahunan',
      TANGGAL: 'Bandung, 18 Mei 2026',
    },
    {
      NAMA: 'Nadia Kartika Sari',
      PERINGKAT: 'Harapan 1 · Lomba Cerdas Cermat Tingkat Kecamatan',
      NOMOR: '421.2 / 087 / SD-CB / 2026',
      KEGIATAN: 'Atas prestasi gemilang dan dedikasi tinggi dalam kompetisi tahunan',
      TANGGAL: 'Bandung, 18 Mei 2026',
    },
  ],
};

export const INITIAL_LAYERS: OverlayLayer[] = [
  {
    id: 'layer-nomor',
    name: 'Nomor Piagam',
    kind: 'text',
    text: 'Nomor: {{NOMOR}}',
    xMm: 78.5,
    yMm: 59,
    widthMm: 140,
    heightMm: 10,
    locked: false,
    visible: true,
    fontFamily: 'Plus Jakarta Sans',
    fontSizePt: 11,
    bold: false,
    italic: false,
    underline: false,
    color: '#334155',
    lineHeight: 1.2,
    letterSpacingEm: 0.04,
    align: 'center',
    textTransform: 'none',
  },
  {
    id: 'layer-nama',
    name: 'Nama Penerima',
    kind: 'text',
    text: '{{NAMA}}',
    xMm: 43.5,
    yMm: 89,
    widthMm: 210,
    heightMm: 20,
    locked: false,
    visible: true,
    fontFamily: 'Playfair Display',
    fontSizePt: 34,
    bold: true,
    italic: false,
    underline: false,
    color: '#0f172a',
    lineHeight: 1.15,
    letterSpacingEm: 0.01,
    align: 'center',
    textTransform: 'none',
  },
  {
    id: 'layer-peringkat',
    name: 'Peringkat / Prestasi',
    kind: 'text',
    text: '{{PERINGKAT}}',
    xMm: 48.5,
    yMm: 115,
    widthMm: 200,
    heightMm: 14,
    locked: false,
    visible: true,
    fontFamily: 'Plus Jakarta Sans',
    fontSizePt: 14,
    bold: true,
    italic: false,
    underline: false,
    color: '#1e3a8a',
    lineHeight: 1.35,
    letterSpacingEm: 0.02,
    align: 'center',
    textTransform: 'none',
  },
  {
    id: 'layer-kegiatan',
    name: 'Keterangan',
    kind: 'text',
    text: '{{KEGIATAN}}',
    xMm: 63.5,
    yMm: 130,
    widthMm: 170,
    heightMm: 12,
    locked: false,
    visible: true,
    fontFamily: 'Lora',
    fontSizePt: 11.5,
    bold: false,
    italic: true,
    underline: false,
    color: '#475569',
    lineHeight: 1.4,
    letterSpacingEm: 0,
    align: 'center',
    textTransform: 'none',
  },
  {
    id: 'layer-tanggal',
    name: 'Tanggal & Tempat',
    kind: 'text',
    text: '{{TANGGAL}}',
    xMm: 178,
    yMm: 150,
    widthMm: 78,
    heightMm: 9,
    locked: false,
    visible: true,
    fontFamily: 'Plus Jakarta Sans',
    fontSizePt: 11,
    bold: false,
    italic: false,
    underline: false,
    color: '#1e293b',
    lineHeight: 1.25,
    letterSpacingEm: 0,
    align: 'center',
    textTransform: 'none',
  },
];

// Clean ornamental SVG certificate blank (simulates a pre-printed physical blank)
const SAMPLE_CERT_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" width="1123" height="794">
  <defs>
    <linearGradient id="paperBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffdf8"/>
      <stop offset="100%" stop-color="#f7f2e7"/>
    </linearGradient>
    <linearGradient id="goldFrame" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#b88936"/>
      <stop offset="48%" stop-color="#e3c57c"/>
      <stop offset="100%" stop-color="#9e7123"/>
    </linearGradient>
    <linearGradient id="navyCorner" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#172554"/>
      <stop offset="100%" stop-color="#1e3a8a"/>
    </linearGradient>
    <pattern id="guilloche" width="32" height="32" patternUnits="userSpaceOnUse">
      <circle cx="16" cy="16" r="14" fill="none" stroke="#c8a962" stroke-opacity="0.11" stroke-width="0.8"/>
      <circle cx="0" cy="0" r="14" fill="none" stroke="#1e3a8a" stroke-opacity="0.06" stroke-width="0.7"/>
    </pattern>
  </defs>

  <rect width="1123" height="794" fill="url(#paperBg)"/>
  <rect x="28" y="28" width="1067" height="738" fill="url(#guilloche)"/>

  <!-- Ornamental corners -->
  <polygon points="0,0 190,0 0,190" fill="url(#navyCorner)" opacity="0.95"/>
  <polygon points="0,0 142,0 0,142" fill="url(#goldFrame)" opacity="0.4"/>
  <polygon points="1123,794 933,794 1123,604" fill="url(#navyCorner)" opacity="0.95"/>
  <polygon points="1123,794 981,794 1123,652" fill="url(#goldFrame)" opacity="0.4"/>

  <!-- Double precision border -->
  <rect x="34" y="34" width="1055" height="726" fill="none" stroke="url(#goldFrame)" stroke-width="6"/>
  <rect x="48" y="48" width="1027" height="698" fill="none" stroke="#1e3a8a" stroke-width="1.8" stroke-opacity="0.55"/>
  <rect x="56" y="56" width="1011" height="682" fill="none" stroke="url(#goldFrame)" stroke-width="1.2" stroke-dasharray="10 5"/>

  <!-- Printed Header on physical blank -->
  <text x="561.5" y="148" text-anchor="middle" font-family="Georgia, serif" font-size="48" font-weight="700" letter-spacing="8" fill="#172554">PIAGAM PENGHARGAAN</text>
  <line x1="330" y1="168" x2="793" y2="168" stroke="url(#goldFrame)" stroke-width="2.5"/>
  <text x="561.5" y="200" text-anchor="middle" font-family="Georgia, serif" font-size="16" letter-spacing="4" fill="#8b6914">DIBERIKAN KEPADA</text>

  <!-- Name rule placeholder -->
  <text x="561.5" y="302" text-anchor="middle" font-family="Georgia, serif" font-size="15" font-style="italic" fill="#475569">Dengan penuh kebanggaan kami menyerahkan penghargaan ini kepada:</text>
  <line x1="250" y1="415" x2="873" y2="415" stroke="#c4a253" stroke-width="1.6"/>

  <!-- Gold Seal on left bottom -->
  <g transform="translate(230,618)">
    <circle cx="0" cy="0" r="46" fill="url(#goldFrame)"/>
    <circle cx="0" cy="0" r="37" fill="#fffdf8" stroke="#9e7123" stroke-width="1.5"/>
    <circle cx="0" cy="0" r="30" fill="none" stroke="#1e3a8a" stroke-width="1" stroke-dasharray="3 3"/>
    <text x="0" y="-4" text-anchor="middle" font-family="Georgia, serif" font-size="10" font-weight="700" letter-spacing="1.5" fill="#172554">RESMI</text>
    <text x="0" y="12" text-anchor="middle" font-family="Georgia, serif" font-size="11" font-weight="700" fill="#9e7123">2026</text>
  </g>

  <!-- Signature line on right bottom -->
  <line x1="706" y1="668" x2="940" y2="668" stroke="#334155" stroke-width="1.2"/>
  <text x="823" y="690" text-anchor="middle" font-family="Georgia, serif" font-size="13" font-weight="700" fill="#172554">Kepala Panitia Penyelenggara</text>
  <text x="823" y="708" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#64748b">NIP. 19780412 200501 1 004</text>
</svg>
`.trim();

export const SAMPLE_BLANK_DATA_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_CERT_SVG)}`;
