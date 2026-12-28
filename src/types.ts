export type PaperPresetId = 'A4' | 'F4' | 'A3' | 'B5' | 'A5' | 'Letter' | 'Custom';
export type PaperOrientation = 'landscape' | 'portrait';
export type MeasurementUnit = 'mm' | 'cm' | 'in';
export type BackgroundFit = 'stretch' | 'contain' | 'actual';
export type TextAlign = 'left' | 'center' | 'right';
export type TextTransformMode = 'none' | 'uppercase' | 'capitalize' | 'lowercase';
export type LayerKind = 'text' | 'signature';

export interface PaperPreset {
  id: PaperPresetId;
  label: string;
  widthMm: number;  // portrait base width
  heightMm: number; // portrait base height
  note: string;
}

export interface MarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BackgroundAsset {
  src: string;
  name: string;
  type: 'image' | 'pdf' | 'sample';
  naturalWidth: number;
  naturalHeight: number;
  dpi: number;
  aspectRatio: number;
}

export interface LayoutSettings {
  presetId: PaperPresetId;
  orientation: PaperOrientation;
  widthMm: number;
  heightMm: number;
  unit: MeasurementUnit;
  backgroundFit: BackgroundFit;
  guideOpacity: number; // 0..100
  showGrid: boolean;
  showMargins: boolean;
  showRuler: boolean;
  showGuideInEditor: boolean;
  margins: MarginsMm;
  offsetXMm: number;
  offsetYMm: number;
  autoMatchOrientation: boolean;
}

export interface BaseLayer {
  id: string;
  name: string;
  kind: LayerKind;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  locked: boolean;
  visible: boolean;
}

export interface TextLayer extends BaseLayer {
  kind: 'text';
  text: string;
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
  lineHeight: number;
  letterSpacingEm: number;
  align: TextAlign;
  textTransform: TextTransformMode;
}

export interface SignatureLayer extends BaseLayer {
  kind: 'signature';
  src: string;
  opacity: number; // 0..100
}

export type OverlayLayer = TextLayer | SignatureLayer;

export interface BatchDataset {
  columns: string[];
  rows: Record<string, string>[];
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
}

export interface SheetSyncConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  tabs: SheetTabInfo[];
  autoSync: boolean;
  intervalSec: number; // 5 | 10 | 30 | 60
  lastSyncedAt: string | null;
  lastError: string | null;
  isSyncing: boolean;
  linkedEmail?: string | null;
}

export interface FontOption {
  family: string;
  label: string;
  source: 'preset' | 'system' | 'local' | 'uploaded';
}

export interface SnapGuide {
  axis: 'x' | 'y';
  posMm: number;
  kind: 'center' | 'margin' | 'layer';
}

export interface SavedPreset {
  id: string;
  name: string;
  updatedAt: string;
  layout: LayoutSettings;
  layers: OverlayLayer[];
  backgroundName?: string;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}
