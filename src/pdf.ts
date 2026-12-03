import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import SVGtoPDF from 'svg-to-pdfkit';
import * as fontkit from 'fontkit';
import type { HwpDocument } from '@rhwp/core';
import { Hwpx2fError } from './index.js';

// Common Korean fonts, most preferred first. The first one found with Hangul glyphs is used.
const FONT_FILES = [
  'NanumGothic.ttf', 'NanumBarunGothic.ttf', 'malgun.ttf', 'AppleSDGothicNeo.ttc', 'NotoSansKR-Regular.ttf',
  'NotoSansKR-Regular.otf', 'NotoSansCJKkr-Regular.otf', 'NotoSansCJK-Regular.ttc', 'SourceHanSansKR-Regular.otf',
  'UnDotum.ttf', 'AppleGothic.ttf', 'gulim.ttc',
];

function fontDirs(): string[] {
  const home = os.homedir();
  const win = process.env.WINDIR || process.env.SystemRoot || 'C:\\Windows';
  return [
    '/usr/share/fonts', '/usr/local/share/fonts', path.join(home, '.local/share/fonts'), path.join(home, '.fonts'),
    '/System/Library/Fonts', '/Library/Fonts', path.join(home, 'Library/Fonts'),
    path.join(win, 'Fonts'), path.join(process.env.LOCALAPPDATA || home, 'Microsoft/Windows/Fonts'),
  ];
}

function findFiles(dir: string, depth: number, found: Map<string, string>): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() && depth > 0) findFiles(p, depth - 1, found);
    else if (FONT_FILES.includes(e.name) && !found.has(e.name)) found.set(e.name, p);
  }
}

/** Returns [file, postscriptName for collections] of a font that has Hangul glyphs. */
function pickFont(): [string, string | undefined] {
  const candidates: string[] = [];
  if (process.env.HWPX2F_FONT) candidates.push(process.env.HWPX2F_FONT); // explicit choice: use only this one
  else {
    const found = new Map<string, string>();
    for (const d of fontDirs()) if (existsSync(d)) findFiles(d, 4, found);
    for (const name of FONT_FILES) if (found.has(name)) candidates.push(found.get(name)!);
  }
  for (const file of candidates) {
    try {
      const f = fontkit.openSync(file);
      const faces = f.fonts ?? [f];
      const face = faces.find((x) => /kr/i.test(x.postscriptName) && x.hasGlyphForCodePoint(0xac00))
        ?? faces.find((x) => x.hasGlyphForCodePoint(0xac00));
      // Only name the face for .ttc collections; fontkit treats a name on a single font as a variation.
      if (face) return [file, f.fonts ? face.postscriptName : undefined];
    } catch {
      // unreadable font file: try the next one
    }
  }
  if (process.env.HWPX2F_FONT) throw new Hwpx2fError(`HWPX2F_FONT is not a readable font with Korean (Hangul) glyphs: ${process.env.HWPX2F_FONT}`);
  throw new Hwpx2fError('PDF output needs a font with Korean (Hangul) glyphs, but none was found. '
    + 'Install one (e.g. Nanum Gothic or Noto Sans CJK KR) or set HWPX2F_FONT=/path/to/font.ttf');
}

export async function toPdf(doc: HwpDocument): Promise<Uint8Array> {
  const [fontFile, psName] = pickFont();
  const pdf = new PDFDocument({ autoFirstPage: false });
  try {
    pdf.registerFont('kr', fontFile, psName);
    pdf.font('kr');
  } catch {
    throw new Hwpx2fError(`could not load the font ${fontFile}`);
  }
  const chunks: Buffer[] = [];
  pdf.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise((resolve, reject) => { pdf.on('end', resolve); pdf.on('error', reject); });

  const pages = doc.pageCount();
  for (let i = 0; i < pages; i++) {
    const svg = doc.renderPageSvg(i);
    const m = /<svg[^>]*\swidth="([\d.]+)"[^>]*\sheight="([\d.]+)"/.exec(svg);
    if (!m) throw new Error('unexpected SVG from renderer');
    const [w, h] = [Number(m[1]) * 0.75, Number(m[2]) * 0.75]; // SVG px (96 dpi) -> PDF pt
    pdf.addPage({ size: [w, h], margin: 0 });
    SVGtoPDF(pdf, svg, 0, 0, {
      width: w,
      height: h,
      // The renderer asks for Hancom/Windows fonts by name; draw all text with the one Korean font found.
      fontCallback: (_family: string, bold: boolean, italic: boolean, o: { fauxBold?: boolean; fauxItalic?: boolean }) => {
        o.fauxBold = bold;
        o.fauxItalic = italic;
        return 'kr';
      },
      // Only embedded data: images. Anything else (file paths, URLs) would make pdfkit read local files.
      imageCallback: (href: string) => (/^data:image\/(png|jpeg);base64,/i.test(href) ? href.replace(/\s+/g, '') : ''),
      warningCallback: (w: string) => process.env.HWPX2F_DEBUG && console.error(w),
    });
  }
  pdf.end();
  await done;
  return Buffer.concat(chunks);
}
