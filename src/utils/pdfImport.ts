import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { BackgroundAsset } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Try reading physical DPI metadata from PNG (pHYs chunk) or JPEG (APP0 JFIF).
 * Falls back to 300 DPI for high-res scans (>1800px) or 96 DPI otherwise.
 */
async function readImageDpi(file: File, naturalWidth: number): Promise<number> {
  try {
    const slice = await file.slice(0, 65536).arrayBuffer();
    const view = new DataView(slice);
    const bytes = new Uint8Array(slice);

    // PNG signature check: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes.length > 33 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      let offset = 8;
      while (offset + 12 <= bytes.length) {
        const length = view.getUint32(offset);
        const type =
          String.fromCharCode(bytes[offset + 4]) +
          String.fromCharCode(bytes[offset + 5]) +
          String.fromCharCode(bytes[offset + 6]) +
          String.fromCharCode(bytes[offset + 7]);
        if (type === 'pHYs' && length === 9 && offset + 17 <= bytes.length) {
          const ppuX = view.getUint32(offset + 8);
          const unit = bytes[offset + 16];
          if (unit === 1 && ppuX > 0) {
            const dpi = Math.round(ppuX * 0.0254);
            if (dpi >= 50 && dpi <= 1200) return dpi;
          }
          break;
        }
        offset += 12 + length;
      }
    }

    // JPEG APP0 JFIF check
    if (bytes.length > 20 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let offset = 2;
      while (offset + 16 < bytes.length) {
        if (bytes[offset] !== 0xff) break;
        const marker = bytes[offset + 1];
        const segLen = view.getUint16(offset + 2);
        if (
          marker === 0xe0 &&
          bytes[offset + 4] === 0x4a && // J
          bytes[offset + 5] === 0x46 && // F
          bytes[offset + 6] === 0x49 && // I
          bytes[offset + 7] === 0x46    // F
        ) {
          const densityUnit = bytes[offset + 11];
          const xDensity = view.getUint16(offset + 12);
          if (densityUnit === 1 && xDensity >= 50 && xDensity <= 1200) {
            return xDensity;
          }
          if (densityUnit === 2 && xDensity > 0) {
            const dpi = Math.round(xDensity * 2.54);
            if (dpi >= 50 && dpi <= 1200) return dpi;
          }
        }
        offset += 2 + segLen;
      }
    }
  } catch {
    // Ignore metadata parsing errors
  }

  return naturalWidth >= 1800 ? 300 : naturalWidth >= 1200 ? 150 : 96;
}

export async function loadImageBlank(file: File): Promise<BackgroundAsset> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
    img.src = dataUrl;
  });

  const dpi = await readImageDpi(file, dims.width);

  return {
    src: dataUrl,
    name: file.name,
    type: 'image',
    naturalWidth: dims.width,
    naturalHeight: dims.height,
    dpi,
    aspectRatio: dims.width / Math.max(1, dims.height),
  };
}

export async function loadPdfBlankFirstPage(file: File): Promise<BackgroundAsset> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);

  const baseViewport = page.getViewport({ scale: 1 });
  // Render up to 2400px on the longest edge for crisp guide inspection without excessive memory
  const maxDim = Math.max(baseViewport.width, baseViewport.height);
  const scale = Math.min(3.0, Math.max(1.5, 2200 / Math.max(1, maxDim)));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat membuat kanvas untuk merender PDF.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;

  // PDF units are 72 points per inch
  const dpi = Math.round(72 * scale);

  return {
    src: canvas.toDataURL('image/png'),
    name: file.name,
    type: 'pdf',
    naturalWidth: canvas.width,
    naturalHeight: canvas.height,
    dpi,
    aspectRatio: canvas.width / Math.max(1, canvas.height),
  };
}
