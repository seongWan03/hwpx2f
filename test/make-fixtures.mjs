// Regenerates test/fixtures/sample.hwpx and sample.hwp (dev only: needs the kordoc dev dependency).
// Run from the repo root: node test/make-fixtures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { markdownToHwpx } from 'kordoc';
import { HwpDocument, initSync } from '@rhwp/core';

const filler = Array.from({ length: 50 }, (_, i) => `채우기 문단 ${i + 1}: 쪽 나눔을 확인하기 위한 한국어 문장입니다.`).join('\n\n');
const md = `# 한글 문서 제목

이것은 변환 테스트를 위한 한국어 본문입니다.

| 이름 | 나이 |
| --- | --- |
| 홍길동 | 30 |
| 김철수 | 25 |

${filler}

마지막 문단입니다.
`;
const hwpx = new Uint8Array(await markdownToHwpx(md));
writeFileSync('test/fixtures/sample.hwpx', hwpx);
initSync({ module: readFileSync('node_modules/@rhwp/core/rhwp_bg.wasm') });
const doc = new HwpDocument(hwpx);
writeFileSync('test/fixtures/sample.hwp', doc.exportHwp());
console.log(`fixtures written (${doc.pageCount()} pages)`);
