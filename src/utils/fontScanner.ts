// Zero-permission local font detector using Canvas width-comparison
// Works inside sandboxed iframes and across Chrome, Edge, Firefox, and Safari.
const COMMON_DESKTOP_FONTS: string[] = [
  // Certificate, Serif & Calligraphy fonts
  'Algerian',
  'Baskerville',
  'Baskerville Old Face',
  'Bodoni MT',
  'Book Antiqua',
  'Bookman Old Style',
  'Brush Script MT',
  'Californian FB',
  'Cambria',
  'Castellar',
  'Century',
  'Century Schoolbook',
  'Colonna MT',
  'Constantia',
  'Copperplate',
  'Copperplate Gothic Bold',
  'Didot',
  'Edwardian Script ITC',
  'Engravers MT',
  'Felix Titling',
  'Footlight MT Light',
  'French Script MT',
  'Gabriola',
  'Garamond',
  'Goudy Old Style',
  'High Tower Text',
  'Imprint MT Shadow',
  'Kunstler Script',
  'Lucida Bright',
  'Lucida Calligraphy',
  'Lucida Fax',
  'Lucida Handwriting',
  'Monotype Corsiva',
  'Old English Text MT',
  'Palatino',
  'Palatino Linotype',
  'Parchment',
  'Perpetua',
  'Perpetua Titling MT',
  'Rockwell',
  'Script MT Bold',
  'Segoe Print',
  'Segoe Script',
  'Sitka Text',
  'Times New Roman',
  'Vivaldi',
  'Vladimir Script',
  'Zapfino',
  // Modern Sans & Office fonts
  'Agency FB',
  'Arial Black',
  'Arial Narrow',
  'Avenir',
  'Avenir Next',
  'Bahnschrift',
  'Berlin Sans FB',
  'Calibri',
  'Candara',
  'Century Gothic',
  'Comic Sans MS',
  'Corbel',
  'Ebrima',
  'Franklin Gothic Medium',
  'Futura',
  'Gill Sans',
  'Gill Sans MT',
  'Helvetica',
  'Helvetica Neue',
  'Impact',
  'Lucida Grande',
  'Lucida Sans',
  'Lucida Sans Unicode',
  'Malgun Gothic',
  'Microsoft Sans Serif',
  'Montserrat',
  'Myriad Pro',
  'Open Sans',
  'Optima',
  'Poppins',
  'Roboto',
  'Segoe UI',
  'Tahoma',
  'Tw Cen MT',
  'Verdana',
  // Monospace
  'Consolas',
  'Courier New',
  'Lucida Console',
  'Menlo',
  'Monaco',
  // Popular Linux / LibreOffice fonts
  'Liberation Sans',
  'Liberation Serif',
  'DejaVu Sans',
  'DejaVu Serif',
  'Noto Sans',
  'Noto Serif',
  'Ubuntu',
];

export function detectInstalledSystemFonts(): string[] {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const sampleText = 'mmmmmmmmmmlliWWQQ0123';
  const size = '72px';
  const baseFamilies = ['monospace', 'sans-serif', 'serif'] as const;

  const baseWidths = new Map<string, number>();
  for (const base of baseFamilies) {
    ctx.font = `${size} ${base}`;
    baseWidths.set(base, ctx.measureText(sampleText).width);
  }

  const detected: string[] = [];
  for (const candidate of COMMON_DESKTOP_FONTS) {
    let found = false;
    for (const base of baseFamilies) {
      ctx.font = `${size} "${candidate}", ${base}`;
      const width = ctx.measureText(sampleText).width;
      if (width !== baseWidths.get(base)) {
        found = true;
        break;
      }
    }
    if (found) detected.push(candidate);
  }

  return detected.sort((a, b) => a.localeCompare(b));
}
