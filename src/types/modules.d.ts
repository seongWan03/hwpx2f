declare module 'svg-to-pdfkit' {
  const SVGtoPDF: (doc: PDFKit.PDFDocument, svg: string, x: number, y: number, options?: Record<string, unknown>) => void;
  export default SVGtoPDF;
}
declare module 'fontkit' {
  interface Face { postscriptName: string; hasGlyphForCodePoint(cp: number): boolean }
  export function openSync(file: string): Face & { fonts?: Face[] };
}
