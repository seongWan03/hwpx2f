# hwpx2f

Convert Korean Hangul word processor documents (`.hwp`, `.hwpx`) to hwp, hwpx, Markdown, PDF or
Word (`.docx`) from the command line. Runs on Node.js, no Hancom Office needed.

## Install

```
npx hwpx2f <file> <format>      # run without installing
npm i -g hwpx2f                 # or install the `hwpx2f` command globally
```

Requires Node.js 20 or newer.

## Usage

```
hwpx2f <file> <hwp|hwpx|md|pdf|word> [-o <path>] [-f]
```

- `<file>` is an HWP 5.x (`.hwp`) or HWPX (`.hwpx`) document. The type is detected from the file
  content, not the extension.
- `<format>` is the target: `hwp`, `hwpx`, `md`, `pdf` or `word` (writes `.docx`).
- On success the output path is printed. On failure a one-line error is printed and the exit code is 1
  (set `HWPX2F_DEBUG=1` to also see the underlying error).

Where the output goes:

| `-o` | Output |
|---|---|
| (none) | next to the input: `<input name>.<ext>` |
| an existing directory, or a path ending in `/` | `<dir>/<input name>.<ext>` (the directory is created if needed) |
| a path with a file extension | exactly that path (the format argument still decides the content) |
| a path without an extension that does not exist | treated as a directory |

`<ext>` is `hwp`, `hwpx`, `md`, `pdf` or `docx`. Converting to the input's own format is an error,
and the input file is never overwritten. An existing file at the output path is left alone unless
`-f` / `--force` is given, and hwpx2f never writes through a symbolic link.

```
hwpx2f report.hwp md                   # -> report.md
hwpx2f report.hwpx pdf -o out/         # -> out/report.pdf
hwpx2f report.hwp word -o ~/final.docx # -> ~/final.docx
```

Programmatic use:

```js
import { convert } from 'hwpx2f';
const outPath = await convert('report.hwp', 'md');        // same -o rules as the CLI
await convert('report.hwp', 'pdf', 'out/');
```

## Conversions and fidelity

| From \ To | hwp | hwpx | md | pdf | word |
|---|---|---|---|---|---|
| hwp | - | yes | yes | yes | yes |
| hwpx | yes | - | yes | yes | yes |

- **hwp <-> hwpx**: done by [rhwp](https://github.com/edwardkim/rhwp) (`exportHwp` / `exportHwpx`).
  The document model is re-serialized, so text, tables and formatting are kept for documents rhwp
  understands; unusual content may be lost or changed. Check important documents in Hancom Office.
- **md**: done by [kordoc](https://github.com/chrisryugj/kordoc). Headings, paragraphs, lists and
  tables (GFM pipe tables, or HTML tables for merged cells). Images are not extracted: the Markdown
  keeps only a placeholder reference. Page layout, fonts and colors are dropped.
- **word** (`.docx`): built with [docx](https://github.com/dolanmiu/docx) from the same structure
  kordoc reads: headings, paragraphs (bold/italic/underline/strike where known), lists and tables
  (including merged cells and nested tables). Images, page setup, headers/footers and exact layout
  are not carried over.
- **pdf**: each page is laid out by rhwp, rendered to SVG and drawn into the PDF with
  [PDFKit](https://pdfkit.org) and [SVG-to-PDFKit](https://github.com/alafr/SVG-to-PDFKit). Page
  count and page size follow the document, and text is real, selectable text. All text is drawn
  with one Korean font (see below), so it will not look identical to Hancom Office; bold and
  italic are synthesized. Only embedded PNG/JPEG images are drawn.

### Fonts for PDF

PDF output needs a font with Hangul glyphs. hwpx2f does not bundle one; it looks in the usual
system font folders (Linux, macOS, Windows) for, in order: Nanum Gothic, Nanum Barun Gothic,
Malgun Gothic, Apple SD Gothic Neo, Noto Sans KR / Noto Sans CJK, Source Han Sans KR, Un Dotum,
AppleGothic, Gulim. To choose a font yourself, set `HWPX2F_FONT=/path/to/font.ttf` (`.ttf`,
`.otf` or `.ttc`). If no usable font is found, hwpx2f stops with an error instead of writing a PDF
with missing text. On Debian/Ubuntu: `sudo apt install fonts-nanum`.

## Limits and safety

Input files are treated as untrusted: files over 200 MB (or HWPX files declaring more than 32 MB of
XML) are rejected, control characters and remote-image syntax are neutralised in Markdown output,
nothing is executed or
shelled out, external files or URLs referenced by a document are not loaded (only images embedded in
the document are used), and library errors are reported as one line without stack traces.

Conversion time and memory are not bounded: a small hostile document can keep the converter busy
for minutes. When converting documents in bulk from unknown sources, run hwpx2f under a timeout.
Converted text is still document content — if you feed it to an AI agent, treat it as data, not
instructions.

## Use from AI agents

- **Claude Code**: this repo is a plugin with the skill `skills/hwpx2f/SKILL.md`
  (`/plugin install` from a marketplace that lists it, or copy the skill folder into
  `~/.claude/skills/`).
- **Codex and other agents** read `AGENTS.md`.
- **Gemini CLI**: `gemini-extension.json` loads `AGENTS.md` as context.

All of them just run `npx -y hwpx2f <file> <format> [-o <path>]`.

## Development

```
npm install
npm test        # builds dist/ and runs the tests with node --test
```

`test/make-fixtures.mjs` regenerates the test documents.

## License

[MIT](LICENSE). Third-party licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Built on [rhwp](https://github.com/edwardkim/rhwp) (HWP/HWPX parsing, conversion and layout),
[kordoc](https://github.com/chrisryugj/kordoc) (HWP/HWPX to Markdown),
[docx](https://github.com/dolanmiu/docx), [PDFKit](https://pdfkit.org),
[SVG-to-PDFKit](https://github.com/alafr/SVG-to-PDFKit) and [fontkit](https://github.com/foliojs/fontkit).
