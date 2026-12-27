import React, { useEffect } from 'react';
import type { LayoutSettings, OverlayLayer } from '../types';
import { applyTextTransform, resolveVariables } from '../utils/geometry';

interface PrintLayerProps {
  layout: LayoutSettings;
  layers: OverlayLayer[];
  rows: Record<string, string>[];
}

/**
 * Injects dynamic @page size locking strictly to the chosen paper dimensions in mm
 * and renders pure overlay pages (no background blank, no guides) solely for @media print.
 */
export function PrintLayer({ layout, layers, rows }: PrintLayerProps) {
  useEffect(() => {
    const styleId = 'piagamprint-dynamic-page-style';
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = styleId;
      document.head.appendChild(el);
    }
    el.textContent = `@media print { @page { size: ${layout.widthMm}mm ${layout.heightMm}mm; margin: 0; } }`;
    return () => {
      el?.remove();
    };
  }, [layout.widthMm, layout.heightMm]);

  const pageRows: (Record<string, string> | undefined)[] = rows.length > 0 ? rows : [undefined];

  return (
    <div className="print-only-container" aria-hidden="true">
      {pageRows.map((row, pageIdx) => (
        <div
          key={pageIdx}
          className="print-page"
          style={{
            width: `${layout.widthMm}mm`,
            height: `${layout.heightMm}mm`,
          }}
        >
          {layers.map((layer) => {
            if (!layer.visible) return null;
            const leftMm = layer.xMm + layout.offsetXMm;
            const topMm = layer.yMm + layout.offsetYMm;

            if (layer.kind === 'signature') {
              return (
                <img
                  key={layer.id}
                  src={layer.src}
                  alt=""
                  style={{
                    position: 'absolute',
                    left: `${leftMm}mm`,
                    top: `${topMm}mm`,
                    width: `${layer.widthMm}mm`,
                    height: `${layer.heightMm}mm`,
                    objectFit: 'contain',
                    opacity: layer.opacity / 100,
                  }}
                />
              );
            }

            const renderedText = applyTextTransform(
              resolveVariables(layer.text, row, false),
              layer.textTransform
            );

            return (
              <div
                key={layer.id}
                style={{
                  position: 'absolute',
                  left: `${leftMm}mm`,
                  top: `${topMm}mm`,
                  width: `${layer.widthMm}mm`,
                  height: `${layer.heightMm}mm`,
                  fontFamily: `"${layer.fontFamily}", sans-serif`,
                  fontSize: `${layer.fontSizePt}pt`,
                  fontWeight: layer.bold ? 700 : 400,
                  fontStyle: layer.italic ? 'italic' : 'normal',
                  textDecoration: layer.underline ? 'underline' : 'none',
                  color: layer.color,
                  lineHeight: layer.lineHeight,
                  letterSpacing: `${layer.letterSpacingEm}em`,
                  textAlign: layer.align,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflow: 'hidden',
                }}
              >
                {renderedText}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
