// End-to-end tests of the built CLI (run `npm run build` first; `npm test` does it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HwpDocument, initSync } from '@rhwp/core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'dist/cli.js');
const fixture = (ext) => path.join(root, 'test/fixtures', `sample.${ext}`);
const tmp = () => mkdtempSync(path.join(tmpdir(), 'hwpx2f-'));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env: { ...process.env, HWPX2F_DEBUG: '' } });

function ok(...args) {
  const r = run(...args);
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout.trim();
  assert.ok(existsSync(out), `missing output ${out}`);
  return out;
}

const MAGIC = {
  hwp: (b) => b.subarray(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex')),
  hwpx: (b) => b.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && b.subarray(0, 200).toString('latin1').includes('application/hwp+zip'),
  md: (b) => b.toString('utf8').includes('한글 문서 제목'),
  pdf: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-',
  word: (b) => b.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && b.toString('latin1').includes('word/document.xml'),
};
const EXT = { hwp: 'hwp', hwpx: 'hwpx', md: 'md', pdf: 'pdf', word: 'docx' };

for (const from of ['hwp', 'hwpx']) {
  for (const to of ['hwp', 'hwpx', 'md', 'pdf', 'word'].filter((f) => f !== from)) {
    test(`${from} -> ${to}`, () => {
      const out = ok(fixture(from), to, '-o', tmp() + path.sep);
      assert.equal(path.basename(out), `sample.${EXT[to]}`);
      const bytes = readFileSync(out);
      assert.ok(bytes.length > 0);
      assert.ok(MAGIC[to](bytes), `bad magic bytes for ${to}`);
    });
  }
}

test('hwp -> hwpx -> hwp keeps the Korean text', () => {
  const dir = tmp();
  const hwpx = ok(fixture('hwp'), 'hwpx', '-o', dir);
  const hwp = ok(hwpx, 'hwp', '-o', path.join(dir, 'back.hwp'));
  const md = readFileSync(ok(hwp, 'md', '-o', dir), 'utf8');
  assert.match(md, /한글 문서 제목/);
  assert.match(md, /마지막 문단입니다/);
});

test('md output contains the Korean text, heading and table', () => {
  for (const from of ['hwp', 'hwpx']) {
    const md = readFileSync(ok(fixture(from), 'md', '-o', tmp()), 'utf8');
    assert.match(md, /^# 한글 문서 제목/m);
    assert.match(md, /이것은 변환 테스트를 위한 한국어 본문입니다/);
    assert.match(md, /\| 이름 \| 나이 \|/);
    assert.match(md, /\| 홍길동 \| 30 \|/);
  }
});

test('word output contains the Korean text, heading and table', async () => {
  const { parseDocx } = await import('kordoc'); // dev dependency, used here as an independent .docx reader
  for (const from of ['hwp', 'hwpx']) {
    const b = readFileSync(ok(fixture(from), 'word', '-o', tmp()));
    const r = await parseDocx(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    assert.ok(r.success);
    assert.match(r.markdown, /^# 한글 문서 제목/m);
    assert.match(r.markdown, /\| 홍길동 \| 30 \|/);
  }
});

test('pdf has the same page count as the document', () => {
  initSync({ module: readFileSync(path.join(root, 'node_modules/@rhwp/core/rhwp_bg.wasm')) });
  const expected = new HwpDocument(readFileSync(fixture('hwpx'))).pageCount();
  assert.ok(expected >= 2);
  for (const from of ['hwp', 'hwpx']) {
    const pdf = readFileSync(ok(fixture(from), 'pdf', '-o', tmp())).toString('latin1');
    assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, expected);
  }
});

test('-o rules', () => {
  // none: next to the input
  const dir = tmp();
  copyFileSync(fixture('hwp'), path.join(dir, 'doc.hwp'));
  assert.equal(ok(path.join(dir, 'doc.hwp'), 'md'), path.join(dir, 'doc.md'));
  // existing directory
  const existing = path.join(dir, 'existing');
  mkdirSync(existing);
  assert.equal(ok(fixture('hwp'), 'word', '-o', existing), path.join(existing, 'sample.docx'));
  // path ending in a separator is created
  assert.equal(ok(fixture('hwp'), 'pdf', '-o', path.join(dir, 'new/sub') + '/'), path.join(dir, 'new/sub/sample.pdf'));
  // explicit file path: written exactly there, format decides the content
  const exact = path.join(dir, 'x/custom.txt');
  assert.equal(ok(fixture('hwpx'), 'md', '-o', exact), exact);
  assert.match(readFileSync(exact, 'utf8'), /한글 문서 제목/);
});

test('errors', () => {
  const dir = tmp();
  const notHwp = path.join(dir, 'note.hwp');
  writeFileSync(notHwp, 'just text, not a document');
  const zipNotHwpx = ok(fixture('hwp'), 'word', '-o', dir); // a .docx is a ZIP but not HWPX
  const input = path.join(dir, 'in.hwp');
  copyFileSync(fixture('hwp'), input);
  const cases = [
    [[path.join(dir, 'missing.hwp'), 'md'], /input file not found/],
    [[fixture('hwp'), 'odt'], /unknown format "odt"/],
    [[fixture('hwp'), 'hwp'], /already hwp/],
    [[fixture('hwpx'), 'hwpx'], /already hwpx/],
    [[notHwp, 'md'], /not an HWP 5.x or HWPX document/],
    [[zipNotHwpx, 'md'], /not an HWP 5.x or HWPX document/],
    [[input, 'hwpx', '-o', input], /refusing to overwrite the input file/],
    [[fixture('hwp')], /expected <file> and <format>/],
    [[fixture('hwp'), 'md', '--bogus'], /Unknown option/],
  ];
  for (const [args, msg] of cases) {
    const r = run(...args);
    assert.notEqual(r.status, 0, args.join(' '));
    assert.match(r.stderr, msg);
    assert.equal(r.stderr.trim().split('\n').length, 1, 'one-line error');
  }
  assert.ok(readFileSync(input).equals(readFileSync(fixture('hwp'))), 'input untouched');
});

test('pdf fails clearly without a Korean font', () => {
  const r = spawnSync(process.execPath, [cli, fixture('hwp'), 'pdf', '-o', tmp()], {
    encoding: 'utf8', env: { ...process.env, HWPX2F_DEBUG: '', HWPX2F_FONT: path.join(root, 'package.json') },
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /HWPX2F_FONT is not a readable font with Korean/);
});

test('--help and --version', () => {
  assert.match(run('--help').stdout, /Usage: hwpx2f <file> <hwp\|hwpx\|md\|pdf\|word>/);
  const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  assert.equal(run('-v').stdout.trim(), version);
});

test('existing outputs, symlinks and hard links are not written over', () => {
  const dir = tmp();
  const input = path.join(dir, 'doc.hwpx');
  copyFileSync(fixture('hwpx'), input);
  const refused = (re, ...args) => {
    const r = run(...args);
    assert.notEqual(r.status, 0, args.join(' '));
    assert.match(r.stderr, re);
  };
  // existing file: kept unless --force
  writeFileSync(path.join(dir, 'doc.md'), 'keep me');
  refused(/output already exists/, input, 'md');
  assert.equal(readFileSync(path.join(dir, 'doc.md'), 'utf8'), 'keep me');
  ok(input, 'md', '--force');
  assert.match(readFileSync(path.join(dir, 'doc.md'), 'utf8'), /한글 문서 제목/);
  // symlink (live or dangling) at the output path: refused even with --force
  const victim = path.join(dir, 'victim.txt');
  writeFileSync(victim, 'victim');
  symlinkSync(victim, path.join(dir, 'doc.docx'));
  symlinkSync(path.join(dir, 'created-outside.txt'), path.join(dir, 'doc.pdf'));
  refused(/symbolic link/, input, 'word', '-f');
  refused(/symbolic link/, input, 'pdf', '-f');
  assert.equal(readFileSync(victim, 'utf8'), 'victim');
  assert.ok(!existsSync(path.join(dir, 'created-outside.txt')));
  // hard link to the input
  linkSync(input, path.join(dir, 'hl.hwp'));
  refused(/refusing to overwrite the input file/, input, 'hwp', '-o', path.join(dir, 'hl.hwp'), '-f');
  assert.deepEqual(readFileSync(input), readFileSync(fixture('hwpx')));
});
