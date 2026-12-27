import { jsPDF } from 'jspdf';
import type { LayoutSettings, OverlayLayer, TextLayer } from '../types';
import { applyTextTransform, MM_PER_INCH, PT_TO_MM, resolveVariables } from './geometry';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar tanda tangan untuk PDF.'));
    img.src = src;
  });
}

function wrapParagraphLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthPx: number,
  letterSpacingPx: number
): string[] {
  if (!text) return [''];
  const measure = (s: string) => {
    if (!letterSpacingPx || s.length <= 1) return ctx.measureText(s).width;
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      total += ctx.measureText(s[i]).width;
      if (i < s.length - 1) total += letterSpacingPx;
    }
    return total;
  };

  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (measure(test) <= maxWidthPx || !current) {
      current = test;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign,
  letterSpacingPx: number,
  underline: boolean,
  fontSizePx: number
) {
  let totalWidth = ctx.measureText(text).width;
  if (letterSpacingPx && text.length > 1) {
    totalWidth = 0;
    for (let i = 0; i < text.length; i++) {
      totalWidth += ctx.measureText(text[i]).width;
      if (i < text.length - 1) totalWidth += letterSpacingPx;
    }
  }

  let startX = x;
  if (align === 'center') startX = x - totalWidth / 2;
  else if (align === 'right') startX = x - totalWidth;

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';

  if (!letterSpacingPx || text.length <= 1) {
    ctx.fillText(text, startX, y);
  } else {
    let cursor = startX;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      ctx.fillText(ch, cursor, y);
      cursor += ctx.measureText(ch).width + letterSpacingPx;
    }
  }

  if (underline && totalWidth > 0) {
    const thickness = Math.max(1, fontSizePx * 0.065);
    const underlineY = y + fontSizePx * 0.14;
    ctx.fillRect(startX, underlineY, totalWidth, thickness);
  }

  ctx.textAlign = prevAlign;
}

function drawTextLayerToCanvas(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  row: Record<string, string> | undefined,
  offsetXMm: number,
  offsetYMm: number,
  pxPerMm: number
) {
  const resolved = applyTextTransform(resolveVariables(layer.text, row, false), layer.textTransform);
  if (!resolved.trim()) return;

  const xPx = (layer.xMm + offsetXMm) * pxPerMm;
  const yPx = (layer.yMm + offsetYMm) * pxPerMm;
  const wPx = layer.widthMm * pxPerMm;
  const hPx = layer.heightMm * pxPerMm;

  const fontSizePx = layer.fontSizePt * PT_TO_MM * pxPerMm;
  const lineHeightPx = fontSizePx * layer.lineHeight;
  const letterSpacingPx = fontSizePx * layer.letterSpacingEm;

  const fontStyle = layer.italic ? 'italic' : 'normal';
  const fontWeight = layer.bold ? '700' : '400';
  ctx.font = `${fontStyle} ${fontWeight} ${fontSizePx}px "${layer.fontFamily}", sans-serif`;
  ctx.fillStyle = layer.color;
  ctx.textBaseline = 'alphabetic';

  ctx.save();
  ctx.beginPath();
  ctx.rect(xPx - 4, yPx - 4, wPx + 8, hPx + 8);
  ctx.clip();

  const rawParagraphs = resolved.split(/\r?\n/);
  const allLines: string[] = [];
  for (const p of rawParagraphs) {
    const wrapped = wrapParagraphLines(ctx, p, Math.max(10, wPx), letterSpacingPx);
    allLines.push(...wrapped);
  }

  const alignX =
    layer.align === 'center' ? xPx + wPx / 2 : layer.align === 'right' ? xPx + wPx : xPx;

  // Approximate baseline starting offset matching CSS line-height leading
  const halfLeading = (lineHeightPx - fontSizePx) / 2;
  let cursorY = yPx + halfLeading + fontSizePx * 0.84;

  for (const line of allLines) {
    drawSpacedText(ctx, line, alignX, cursorY, layer.align, letterSpacingPx, layer.underline, fontSizePx);
    cursorY += lineHeightPx;
  }

  ctx.restore();
}

export async function exportOverlayPdf(options: {
  layout: LayoutSettings;
  layers: OverlayLayer[];
  rows: Record<string, string>[];
  fileName: string;
  dpi?: number;
}): Promise<void> {
  const { layout, layers, rows, fileName, dpi = 240 } = options;

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Cap max canvas pixels so huge A3 sheets remain fast and memory-safe
  const maxLongEdgeMm = Math.max(layout.widthMm, layout.heightMm);
  const effectiveDpi = Math.min(dpi, Math.floor((3600 * MM_PER_INCH) / Math.max(1, maxLongEdgeMm)));
  const pxPerMm = effectiveDpi / MM_PER_INCH;

  const canvasW = Math.max(100, Math.round(layout.widthMm * pxPerMm));
  const canvasH = Math.max(100, Math.round(layout.heightMm * pxPerMm));

  // Preload signature images once
  const sigCache = new Map<string, HTMLImageElement>();
  for (const layer of layers) {
    if (layer.kind === 'signature' && layer.visible && layer.src) {
      if (!sigCache.has(layer.src)) {
        try {
          sigCache.set(layer.src, await loadImage(layer.src));
        } catch {
          // Skip broken image
        }
      }
    }
  }

  const orientation = layout.widthMm >= layout.heightMm ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [layout.widthMm, layout.heightMm],
    compress: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal membuat kanvas ekspor PDF.');

  const pageRows: (Record<string, string> | undefined)[] = rows.length > 0 ? rows : [undefined];

  for (let i = 0; i < pageRows.length; i++) {
    const row = pageRows[i];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasW, canvasH);

    for (const layer of layers) {
      if (!layer.visible) continue;
      if (layer.kind === 'text') {
        drawTextLayerToCanvas(ctx, layer, row, layout.offsetXMm, layout.offsetYMm, pxPerMm);
      } else if (layer.kind === 'signature') {
        const img = sigCache.get(layer.src);
        if (!img) continue;
        const xPx = (layer.xMm + layout.offsetXMm) * pxPerMm;
        const yPx = (layer.yMm + layout.offsetYMm) * pxPerMm;
        const wPx = layer.widthMm * pxPerMm;
        const hPx = layer.heightMm * pxPerMm;

        // Contain image preserving aspect ratio inside layer box
        const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
        const boxRatio = wPx / Math.max(1, hPx);
        let drawW = wPx;
        let drawH = hPx;
        let drawX = xPx;
        let drawY = yPx;
        if (imgRatio > boxRatio) {
          drawH = wPx / imgRatio;
          drawY = yPx + (hPx - drawH) / 2;
        } else {
          drawW = hPx * imgRatio;
          drawX = xPx + (wPx - drawW) / 2;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity / 100));
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        ctx.restore();
      }
    }

    if (i > 0) {
      pdf.addPage([layout.widthMm, layout.heightMm], orientation);
    }

    const imgData = canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, layout.widthMm, layout.heightMm, undefined, 'FAST');
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'piagam-overlay';
  pdf.save(`${safeName}.pdf`);
}
