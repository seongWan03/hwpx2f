// Bundles src/ into dist/. kordoc is bundled in (MIT) so that installing hwpx2f does not pull kordoc's
// optional OCR/image dependencies (onnxruntime-node, sharp/libvips, ...), which hwpx2f never uses.
import { build } from 'esbuild';
import { cpSync, readdirSync } from 'node:fs';

const pkg = JSON.parse(await import('node:fs').then((fs) => fs.readFileSync('package.json', 'utf8')));
const { metafile } = await build({
  metafile: true,
  entryPoints: ['src/index.ts', 'src/cli.ts'],
  outdir: 'dist',
  chunkNames: 'lib/[name]-[hash]',
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  logLevel: 'warning',
  external: [
    ...Object.keys(pkg.dependencies),
    // kordoc optional features that hwpx2f does not use (OCR, image conversion, PDF input, printing)
    'sharp', 'onnxruntime-node', '@hyzyla/pdfium', '@huggingface/tokenizers', 'zxing-wasm', 'puppeteer-core', 'libheif-js', 'pdfjs-dist',
  ],
  // bundled CommonJS code (jszip) calls require()
  banner: { js: "import { createRequire as __hwpx2fRequire } from 'node:module'; const require = __hwpx2fRequire(import.meta.url);" },
});
// Keep the license/notice files of every package bundled into dist/.
const bundled = new Set(Object.keys(metafile.inputs).map((f) => f.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean));
for (const name of bundled) {
  for (const f of readdirSync(`node_modules/${name}`)) {
    if (/^(licen[cs]e|notice|third_party|copying)/i.test(f)) cpSync(`node_modules/${name}/${f}`, `dist/notices/${name}/${f}`, { recursive: true });
  }
}
