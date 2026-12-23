// Simple A4 documents with the EW Travel look: wrapped text, label and value rows, and headings.
// Used by the booking voucher and the flight e-ticket.
import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 50;
export const NAVY = rgb(0.03, 0.29, 0.43);
const INK = rgb(0.1, 0.12, 0.16);
export const GREY = rgb(0.4, 0.44, 0.5);

export async function createPdf(title: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setAuthor("East West Travel Sdn. Bhd.");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  // The built-in PDF fonts cover Latin letters only. Accents they lack are dropped and other scripts
  // become "?", because the library would otherwise fail and the customer would get no document.
  const known = new Set(regular.getCharacterSet());
  const has = (c: string) => known.has(c.codePointAt(0) ?? -1);
  const safe = (s: string) => [...s.replace(/\s+/g, " ")].map((c) => {
    if (has(c)) return c;
    const plain = c.normalize("NFD")[0] ?? "?";
    return has(plain) ? plain : "?";
  }).join("");

  let page = pdf.addPage(A4);
  let y = A4[1] - MARGIN;
  const space = (needed: number) => {
    if (y - needed >= MARGIN) return;
    page = pdf.addPage(A4);
    y = A4[1] - MARGIN;
  };
  const write = (value: string, { size = 10.5, font = regular as PDFFont, color = INK, x = MARGIN } = {}) => {
    const width = A4[0] - MARGIN - x;
    const fits = (s: string) => font.widthOfTextAtSize(s, size) <= width;
    const draw = (line: string) => {
      space(size * 1.45);
      y -= size * 1.45;
      page.drawText(line, { x, y, size, font, color });
    };
    let line = "";
    for (let word of safe(value).split(" ")) {
      if (line && !fits(`${line} ${word}`)) {
        draw(line);
        line = "";
      }
      while (!fits(word)) {
        let cut = word.length - 1;
        while (cut > 1 && !fits(word.slice(0, cut))) cut--;
        draw(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = line ? `${line} ${word}` : word;
    }
    if (line) draw(line);
  };
  const row = (label: string, value: string) => {
    space(18);
    const top = y;
    write(label, { color: GREY });
    y = top;
    write(value, { x: MARGIN + 130 });
    y -= 2;
  };
  const heading = (value: string) => {
    space(60);
    y -= 16;
    write(value, { size: 13, font: bold, color: NAVY });
    y -= 4;
  };

  const gap = (points: number) => { y -= points; };
  return { regular, bold, write, row, heading, gap, save: () => pdf.save() };
}
