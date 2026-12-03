#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { convert, FORMATS, Hwpx2fError, type Format } from './index.js';

const USAGE = `Usage: hwpx2f <file> <hwp|hwpx|md|pdf|word> [-o <path>] [-f]

Convert a Korean Hangul document (.hwp or .hwpx) to another format.

Arguments:
  <file>      input .hwp or .hwpx file (detected by content)
  <format>    hwp, hwpx, md, pdf, or word (.docx)

Options:
  -o <path>   output file, or a directory (existing, or ending in "/")
              default: next to the input, as <name>.<ext>
  -f, --force    replace an existing output file
  -h, --help     show this help
  -v, --version  show the version`;

function fail(message: string, err?: unknown): never {
  console.error(`hwpx2f: ${message}`);
  if (process.env.HWPX2F_DEBUG && err) console.error(err);
  process.exit(1);
}

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: { output: { type: 'string', short: 'o' }, force: { type: 'boolean', short: 'f' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' } },
  });
} catch (e) {
  fail(`${(e as Error).message.split('\n')[0]} (see --help)`);
}
const { values, positionals } = args;

if (values.help) {
  console.log(USAGE);
} else if (values.version) {
  console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
} else {
  if (positionals.length !== 2) fail('expected <file> and <format> (see --help)');
  const [file, format] = positionals;
  if (!FORMATS.includes(format as Format)) fail(`unknown format "${format}" (expected one of: ${FORMATS.join(', ')})`);
  try {
    console.log(await convert(file, format as Format, values.output, values.force));
  } catch (e) {
    if (e instanceof Hwpx2fError) fail(e.message + (e.cause && !process.env.HWPX2F_DEBUG ? ' (set HWPX2F_DEBUG=1 for details)' : ''), e.cause ?? e);
    // File system errors (permissions, disk full, ...): their first line is short and English.
    fail(String((e as Error)?.message ?? e).split('\n')[0], e);
  }
}
