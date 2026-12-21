import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { formatMoney } from "@/lib/money";
import { dateMY, FULFILMENT_STATUS, PAYMENT_STATUS } from "./labels";
import type { BookingDetail, Snapshot } from "./service";

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 50;
const NAVY = rgb(0.03, 0.29, 0.43);
const INK = rgb(0.1, 0.12, 0.16);
const GREY = rgb(0.4, 0.44, 0.5);

/** The booking voucher as a PDF. */
export async function voucherPdf(booking: BookingDetail): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Voucher ${booking.reference}`);
  pdf.setAuthor("East West Travel Sdn. Bhd.");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // The built-in PDF fonts cover Latin letters only. Accents they lack are dropped and other scripts
  // become "?", because the library would otherwise fail and the customer would get no voucher.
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

  write("EW Travel", { size: 22, font: bold, color: NAVY });
  write("East West Travel Sdn. Bhd.", { color: GREY });
  y -= 14;
  write("Booking voucher", { size: 16, font: bold });
  y -= 6;
  row("Reference", booking.reference);
  row("Booked by", booking.contactName);
  row("Booked on", dateMY(booking.createdAt));
  row("Payment", PAYMENT_STATUS[booking.paymentStatus]);
  row("Total", formatMoney(booking.totalAmount, booking.currency));

  for (const item of booking.items) {
    const s = item.snapshot as Snapshot;
    heading(item.title);
    row("Date", dateMY(item.startsAt));
    row("Quantity", String(item.quantity));
    row("Status", FULFILMENT_STATUS[item.fulfilmentStatus]);
    if (item.supplierReference) row("Supplier reference", item.supplierReference);
    if (s.inclusions.length) row("Includes", s.inclusions.join("; "));
    if (s.cancellationPolicy) row("Cancellation", s.cancellationPolicy);
  }
  if (booking.travellers.length) {
    heading("Travellers");
    booking.travellers.forEach((t, i) => write(`${i + 1}. ${t.fullName}`));
  }
  y -= 16;
  write("Show this voucher to the provider, printed or on your phone.", { color: GREY });
  return pdf.save();
}
