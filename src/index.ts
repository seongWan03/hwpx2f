import { mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { HwpDocument, initSync } from '@rhwp/core';
import { parseHwp, parseHwpx } from 'kordoc';
import { toPdf } from './pdf.js';
import { toDocx } from './word.js';

export type Format = 'hwp' | 'hwpx' | 'md' | 'pdf' | 'word';
export const FORMATS: readonly Format[] = ['hwp', 'hwpx', 'md', 'pdf', 'word'];
const EXT: Record<Format, string> = { hwp: 'hwp', hwpx: 'hwpx', md: 'md', pdf: 'pdf', word: 'docx' };
const MAX_INPUT_BYTES = 200 * 1024 * 1024;

/** Error with a message that is safe to show to the user as-is. */
export class Hwpx2fError extends Error {}

/** Detect the input type from its magic bytes: HWP5 is an OLE/CFB file, HWPX is a ZIP with an hwp mimetype. */
function detect(head: Uint8Array): 'hwp' | 'hwpx' | null {
  const cfb = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (cfb.every((b, i) => head[i] === b)) return 'hwp';
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) {
    // The first ZIP entry of an HWPX file is the stored "mimetype" file.
    return Buffer.from(head.subarray(0, 512)).toString('latin1').includes('application/hwp+zip') ? 'hwpx' : null;
  }
  return null;
}

/** Resolve where the output goes, following the CLI `-o` rules. */
async function resolveOutput(inputPath: string, format: Format, outPath?: string): Promise<string> {
  const name = path.parse(inputPath).name + '.' + EXT[format];
  if (!outPath) return path.join(path.dirname(path.resolve(inputPath)), name);
  const isDir = /[\\/]$/.test(outPath) || (await stat(outPath).then((s) => s.isDirectory(), () => false));
  // An extension-less path that does not exist yet is treated as a directory too.
  if (isDir || !path.extname(outPath)) return path.join(path.resolve(outPath), name);
  return path.resolve(outPath);
}

let ready = false;
function initRhwp(): void {
  if (ready) return;
  const wasm = readFileSync(createRequire(import.meta.url).resolve('@rhwp/core/rhwp_bg.wasm'));
  initSync({ module: wasm });
  ready = true;
}

async function markdownAndBlocks(bytes: Uint8Array, type: 'hwp' | 'hwpx') {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  // images:false keeps image bytes out (no files written, no optional native deps); hancomFallback:false = never launch other programs.
  const opts = { images: false, ocr: false, hancomFallback: false } as const;
  const r = type === 'hwp' ? await parseHwp(buf, opts) : await parseHwpx(buf, opts);
  if (!r.success) throw new Error(`kordoc: ${r.code ?? ''} ${r.error ?? ''}`);
  return r;
}

async function render(bytes: Uint8Array, type: 'hwp' | 'hwpx', format: Format): Promise<Uint8Array> {
  if (format === 'md') return Buffer.from((await markdownAndBlocks(bytes, type)).markdown + '\n', 'utf8');
  if (format === 'word') return toDocx((await markdownAndBlocks(bytes, type)).blocks);
  initRhwp();
  const doc = new HwpDocument(bytes);
  try {
    if (format === 'hwp') return doc.exportHwp();
    if (format === 'hwpx') return doc.exportHwpx();
    return await toPdf(doc);
  } finally {
    doc.free();
  }
}

/**
 * Convert an .hwp/.hwpx file to `format` and write the result.
 * `outPath` follows the CLI `-o` rules. Returns the absolute output path.
 */
export async function convert(inputPath: string, format: Format, outPath?: string): Promise<string> {
  if (!FORMATS.includes(format)) throw new Hwpx2fError(`unknown format "${format}" (expected one of: ${FORMATS.join(', ')})`);
  const info = await stat(inputPath).catch(() => null);
  if (!info || !info.isFile()) throw new Hwpx2fError(`input file not found: ${inputPath}`);
  if (info.size > MAX_INPUT_BYTES) throw new Hwpx2fError(`input file is too large (${info.size} bytes, limit ${MAX_INPUT_BYTES})`);

  const bytes = new Uint8Array(await readFile(inputPath));
  if (bytes.byteLength > MAX_INPUT_BYTES) throw new Hwpx2fError('input file is too large');
  const type = detect(bytes);
  if (!type) throw new Hwpx2fError(`not an HWP 5.x or HWPX document: ${inputPath}`);
  if (type === format) throw new Hwpx2fError(`input is already ${format}; choose a different target format`);

  const out = await resolveOutput(inputPath, format, outPath);
  const inputReal = await realpath(inputPath);
  const outReal = await realpath(out).catch(() => out);
  if (outReal === inputReal) throw new Hwpx2fError('refusing to overwrite the input file');

  let data: Uint8Array;
  try {
    data = await render(bytes, type, format);
  } catch (e) {
    if (e instanceof Hwpx2fError) throw e;
    throw new Hwpx2fError(`could not convert ${path.basename(inputPath)} to ${format}: the document could not be read (damaged, encrypted, or not a supported HWP/HWPX file)`, { cause: e });
  }
  if (!data.byteLength) throw new Hwpx2fError(`conversion to ${format} produced no output`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, data);
  return out;
}
