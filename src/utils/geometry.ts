import type { LayoutSettings, MeasurementUnit, OverlayLayer, SnapGuide, TextTransformMode } from '../types';

export const MM_PER_INCH = 25.4;
export const PT_TO_MM = 25.4 / 72; // 0.352777... mm per pt
export const CSS_PX_PER_MM = 96 / 25.4; // 3.779527559... px per mm at 100% scale

export function mmToUnit(mm: number, unit: MeasurementUnit): number {
  if (unit === 'cm') return mm / 10;
  if (unit === 'in') return mm / MM_PER_INCH;
  return mm;
}

export function unitToMm(value: number, unit: MeasurementUnit): number {
  if (unit === 'cm') return value * 10;
  if (unit === 'in') return value * MM_PER_INCH;
  return value;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function formatUnitValue(mm: number, unit: MeasurementUnit): string {
  const v = mmToUnit(mm, unit);
  if (unit === 'in') return v.toFixed(2);
  if (unit === 'cm') return v.toFixed(1);
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

export function applyTextTransform(text: string, mode: TextTransformMode): string {
  if (mode === 'uppercase') return text.toLocaleUpperCase('id-ID');
  if (mode === 'lowercase') return text.toLocaleLowerCase('id-ID');
  if (mode === 'capitalize') {
    return text.replace(/\b\p{L}/gu, (ch) => ch.toLocaleUpperCase('id-ID'));
  }
  return text;
}

export function resolveVariables(
  template: string,
  row: Record<string, string> | undefined,
  useSampleFallback = true
): string {
  if (!row) return template;
  return template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (match, rawKey) => {
    const key = String(rawKey).trim();
    if (Object.prototype.hasOwnProperty.call(row, key)) {
      return row[key] ?? '';
    }
    const ciKey = Object.keys(row).find((k) => k.toLowerCase() === key.toLowerCase());
    if (ciKey) return row[ciKey] ?? '';
    return useSampleFallback ? match : '';
  });
}

export interface SnapResult {
  xMm: number;
  yMm: number;
  guides: SnapGuide[];
}

export function computeSmartSnap(
  movingId: string,
  rawX: number,
  rawY: number,
  widthMm: number,
  heightMm: number,
  layout: LayoutSettings,
  otherLayers: OverlayLayer[],
  thresholdMm = 1.6
): SnapResult {
  let snappedX = rawX;
  let snappedY = rawY;
  const guides: SnapGuide[] = [];

  const xCandidates: { target: number; guidePos: number; kind: SnapGuide['kind'] }[] = [
    { target: layout.widthMm / 2 - widthMm / 2, guidePos: layout.widthMm / 2, kind: 'center' },
    { target: layout.margins.left, guidePos: layout.margins.left, kind: 'margin' },
    { target: layout.widthMm - layout.margins.right - widthMm, guidePos: layout.widthMm - layout.margins.right, kind: 'margin' },
  ];

  const yCandidates: { target: number; guidePos: number; kind: SnapGuide['kind'] }[] = [
    { target: layout.heightMm / 2 - heightMm / 2, guidePos: layout.heightMm / 2, kind: 'center' },
    { target: layout.margins.top, guidePos: layout.margins.top, kind: 'margin' },
    { target: layout.heightMm - layout.margins.bottom - heightMm, guidePos: layout.heightMm - layout.margins.bottom, kind: 'margin' },
  ];

  for (const l of otherLayers) {
    if (l.id === movingId || !l.visible) continue;
    const lcX = l.xMm + l.widthMm / 2;
    const lcY = l.yMm + l.heightMm / 2;
    xCandidates.push(
      { target: l.xMm, guidePos: l.xMm, kind: 'layer' },
      { target: lcX - widthMm / 2, guidePos: lcX, kind: 'layer' },
      { target: l.xMm + l.widthMm - widthMm, guidePos: l.xMm + l.widthMm, kind: 'layer' }
    );
    yCandidates.push(
      { target: l.yMm, guidePos: l.yMm, kind: 'layer' },
      { target: lcY - heightMm / 2, guidePos: lcY, kind: 'layer' },
      { target: l.yMm + l.heightMm - heightMm, guidePos: l.yMm + l.heightMm, kind: 'layer' }
    );
  }

  let bestDx = thresholdMm + 0.001;
  let bestX: typeof xCandidates[number] | null = null;
  for (const c of xCandidates) {
    const d = Math.abs(rawX - c.target);
    if (d < bestDx) {
      bestDx = d;
      bestX = c;
    }
  }
  if (bestX) {
    snappedX = bestX.target;
    guides.push({ axis: 'x', posMm: bestX.guidePos, kind: bestX.kind });
  }

  let bestDy = thresholdMm + 0.001;
  let bestY: typeof yCandidates[number] | null = null;
  for (const c of yCandidates) {
    const d = Math.abs(rawY - c.target);
    if (d < bestDy) {
      bestDy = d;
      bestY = c;
    }
  }
  if (bestY) {
    snappedY = bestY.target;
    guides.push({ axis: 'y', posMm: bestY.guidePos, kind: bestY.kind });
  }

  return { xMm: round2(snappedX), yMm: round2(snappedY), guides };
}
