# Third-party notices

hwpx2f is MIT licensed (see `LICENSE`). It uses the packages below. Versions are the ones this
release was built and tested with.

## Runtime dependencies (installed from npm with hwpx2f)

Each keeps its own license file in its `node_modules` folder. `@rhwp/core` also ships a `notices/`
directory (`THIRD_PARTY_LICENSES.md`, font and codec licenses) that covers the Rust crates and data
compiled into its WebAssembly module; it is installed unchanged as a normal dependency.

| Package | Version | License | URL |
|---|---|---|---|
| @rhwp/core | 0.9.1 | MIT | https://github.com/edwardkim/rhwp |
| docx | 9.16.2 | MIT | https://github.com/dolanmiu/docx |
| pdfkit | 0.21.0 | MIT | https://github.com/foliojs/pdfkit |
| svg-to-pdfkit | 0.1.8 | MIT | https://github.com/alafr/SVG-to-PDFKit |
| fontkit | 3.0.0 | MIT | https://github.com/foliojs/fontkit |
| cfb (required at runtime by the bundled kordoc) | 1.2.2 | Apache-2.0 | https://github.com/SheetJS/js-cfb |
| adler-32 | 1.3.1 | Apache-2.0 | https://github.com/SheetJS/js-adler32 |
| crc-32 | 1.2.2 | Apache-2.0 | https://github.com/SheetJS/js-crc32 |
| brotli | 2.2.0 | MIT | https://github.com/devongovett/brotli.js |
| dfa | 2.0.0 | MIT | https://github.com/devongovett/dfa |
| fflate | 0.8.3 | MIT | https://github.com/101arrowz/fflate |
| linebreak | 2.1.0 | MIT | https://github.com/devongovett/linebreaker |
| nanoid | 6.0.2 | MIT | https://github.com/ai/nanoid |
| @noble/ciphers | 2.4.0 | MIT | https://github.com/paulmillr/noble-ciphers |
| @noble/hashes | 2.4.0 | MIT | https://github.com/paulmillr/noble-hashes |
| png-js | 3.0.0 | MIT | https://github.com/devongovett/png.js |
| restructure | 3.0.2 | MIT | https://github.com/devongovett/restructure |
| unicode-properties | 2.0.2 | MIT | https://github.com/devongovett/unicode-properties |
| unicode-trie | 3.0.0 | MIT | https://github.com/devongovett/unicode-trie |
| @types/node (declared as a dependency by docx) | 26.6.11 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| undici-types | 8.9.0 | MIT | https://github.com/nodejs/undici |

## Bundled into `dist/` (not installed separately)

`kordoc` is bundled at build time so that installing hwpx2f does not also install kordoc's optional
OCR and image packages (`onnxruntime-node`, `sharp` with LGPL-3.0 `libvips`, `@hyzyla/pdfium`, ...),
which hwpx2f never uses. The license and notice files of every bundled package are copied to
`dist/notices/<package>/`, including kordoc's `NOTICE` and `THIRD_PARTY` files.

| Package | Version | License | URL |
|---|---|---|---|
| kordoc | 4.25.40 | MIT | https://github.com/chrisryugj/kordoc |
| jszip | 3.10.2 | MIT OR GPL-3.0-or-later (used under MIT) | https://github.com/Stuk/jszip |
| pako | 1.0.11 | MIT AND Zlib | https://github.com/nodeca/pako |
| lie | 3.3.0 | MIT | https://github.com/calvinmetcalf/lie |
| immediate | 3.0.6 | MIT | https://github.com/calvinmetcalf/immediate |
| setimmediate | 1.0.5 | MIT | https://github.com/YuzuJS/setImmediate |
| readable-stream | 2.3.8 | MIT | https://github.com/nodejs/readable-stream |
| string_decoder | 1.1.1 | MIT | https://github.com/nodejs/string_decoder |
| safe-buffer | 5.1.2 | MIT | https://github.com/feross/safe-buffer |
| core-util-is | 1.0.3 | MIT | https://github.com/isaacs/core-util-is |
| inherits | 2.0.4 | ISC | https://github.com/isaacs/inherits |
| isarray | 1.0.0 | MIT (Copyright (c) 2013 Julian Gruber; the package has no license file) | https://github.com/juliangruber/isarray |
| process-nextick-args | 2.0.1 | MIT | https://github.com/calvinmetcalf/process-nextick-args |
| util-deprecate | 1.0.2 | MIT | https://github.com/TooTallNate/util-deprecate |
| markdown-it | 14.3.3 | MIT | https://github.com/markdown-it/markdown-it |
| linkify-it | 5.0.2 | MIT | https://github.com/markdown-it/linkify-it |
| mdurl | 2.1.0 | MIT | https://github.com/markdown-it/mdurl |
| uc.micro | 2.1.0 | MIT | https://github.com/markdown-it/uc.micro |
| punycode.js | 2.3.1 | MIT | https://github.com/mathiasbynens/punycode.js |
| entities | 4.5.0 | BSD-2-Clause | https://github.com/fb55/entities |

## Fonts

No font is bundled. PDF output uses a Korean font already installed on the system (or the file in
`HWPX2F_FONT`); the used glyphs are embedded in the PDF as a subset under that font's own license.

## Test fixtures

`test/fixtures/sample.hwpx` and `sample.hwp` were generated for this project by
`test/make-fixtures.mjs` (kordoc `markdownToHwpx`, then `@rhwp/core` `exportHwp`). They contain only
text written for the tests.
