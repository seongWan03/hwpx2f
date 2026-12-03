import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import type { IRBlock, IRTable } from 'kordoc';

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];

function runs(b: IRBlock): TextRun[] {
  const spans = b.spans?.length ? b.spans.filter((s) => !s.placeholder) : [{ text: b.text ?? '' }];
  // Split on newlines so line breaks inside a paragraph survive.
  return spans.flatMap((s) => s.text.split('\n').map((t, i) => new TextRun({
    text: t, break: i > 0 ? 1 : undefined,
    bold: 'bold' in s ? s.bold : undefined, italics: 'italic' in s ? s.italic : undefined,
    strike: 'strike' in s ? s.strike : undefined, underline: 'underline' in s && s.underline ? {} : undefined,
  })));
}

function table(t: IRTable): Table {
  const covered = new Set<string>();
  const rows: TableRow[] = [];
  for (let r = 0; r < t.rows; r++) {
    const cells: TableCell[] = [];
    for (let c = 0; c < t.cols; c++) {
      const cell = t.cells[r]?.[c];
      if (!cell || covered.has(`${r},${c}`)) continue;
      const [rowSpan, columnSpan] = [Math.max(1, cell.rowSpan), Math.max(1, cell.colSpan)];
      for (let dr = 0; dr < rowSpan; dr++) for (let dc = 0; dc < columnSpan; dc++) covered.add(`${r + dr},${c + dc}`);
      const content = cell.blocks?.length ? blocks(cell.blocks) : cell.text.split('\n').map((x) => new Paragraph(x));
      // A Word table cell must end with a paragraph.
      if (!(content.at(-1) instanceof Paragraph)) content.push(new Paragraph(''));
      cells.push(new TableCell({ children: content, columnSpan, rowSpan }));
    }
    rows.push(new TableRow({ children: cells, tableHeader: r === 0 && t.hasHeader }));
  }
  return new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } });
}

function blocks(list: IRBlock[]): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  for (const b of list) {
    if (b.type === 'heading') out.push(new Paragraph({ heading: HEADINGS[Math.min(Math.max(b.level ?? 1, 1), 6) - 1], children: runs(b) }));
    else if (b.type === 'table' && b.table) {
      if (b.table.caption) out.push(new Paragraph(b.table.caption));
      out.push(table(b.table));
    } else if (b.type === 'list') {
      for (const item of [b, ...(b.children ?? [])]) {
        const level = item === b ? 0 : 1;
        out.push(item.listType === 'ordered'
          ? new Paragraph({ children: runs(item), indent: { left: 360 * (level + 1) } })
          : new Paragraph({ children: runs(item), bullet: { level } }));
      }
    } else if (b.type === 'separator') out.push(new Paragraph({ thematicBreak: true }));
    else if (b.type === 'paragraph') out.push(new Paragraph({ children: runs(b) }));
    // images are not carried over (see README)
  }
  return out;
}

export async function toDocx(list: IRBlock[]): Promise<Uint8Array> {
  const doc = new Document({ sections: [{ children: blocks(list) }] });
  return Packer.toBuffer(doc);
}
