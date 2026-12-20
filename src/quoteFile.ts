import { PDFDocument, PageSizes } from "pdf-lib";
import {
  type Quote,
  calculate,
  code,
  dateLabel,
  money,
  preparers,
} from "./model";

// Render locally with the same browser fonts as the editor, including Unicode
// customer names. Reuse one high-resolution canvas for multi-page quotes.
export async function quoteFile(
  { draft: d, settings: s }: Quote,
  signal: AbortSignal,
) {
  const bill = calculate(d);
  if (bill.error) throw Error(bill.error);
  const pdf = await PDFDocument.create();
  const id = code(d.number);
  pdf.setTitle(s.shop + " · " + id);
  const image = new Image();
  image.src = s.logo || "/mark.svg";
  await Promise.all([
    document.fonts.ready,
    image.decode().catch(() => undefined),
  ]);
  const canvas = document.createElement("canvas");
  const w = 794,
    h = 1123,
    left = 54,
    right = w - left;
  canvas.width = w * 2;
  canvas.height = h * 2;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  const green = "#07684e",
    ink = "#18282a",
    soft = "#536564";
  let y = 0,
    page = 1;
  function font(size: number, bold = false) {
    c.font = (bold ? "600 " : "400 ") + size + 'px "IBM Plex Sans",sans-serif';
  }
  function write(
    text: string,
    x: number,
    top: number,
    size = 15,
    bold = false,
    color = ink,
    align: CanvasTextAlign = "left",
    max = right - left,
  ) {
    font(size, bold);
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(text, x, top, max);
  }
  function rule(at: number, color = "#dbe5e1") {
    c.fillStyle = color;
    c.fillRect(left, at, right - left, 1.5);
  }
  function wrap(text: string, width: number, size = 15, bold = false) {
    font(size, bold);
    const out: string[] = [];
    for (const line of text.split(/\r?\n/)) {
      let part = "";
      for (const word of line.split(/\s+/)) {
        if (part && c.measureText(part + " " + word).width > width) {
          out.push(part);
          part = "";
        }
        for (const char of (part ? " " : "") + word) {
          if (c.measureText(part + char).width > width) {
            out.push(part);
            part = "";
          }
          part += char;
        }
      }
      out.push(part);
    }
    return out;
  }
  function header() {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, h);
    if (image.naturalWidth) {
      const f = 50 / Math.max(image.naturalWidth, image.naturalHeight);
      c.drawImage(
        image,
        left,
        49,
        image.naturalWidth * f,
        image.naturalHeight * f,
      );
    }
    write(s.shop, left + 64, 72, 23, true, ink, "left", 389);
    write(s.phone, left + 64, 96, 14, false, soft, "left", 389);
    write("Quotation", right, 72, 24, true, green, "right");
    write(id + "  ·  " + dateLabel(d.date), right, 97, 14, true, ink, "right");
    rule(119, green);
    y = 139;
  }
  async function flush() {
    signal.throwIfAborted();
    rule(h - 64);
    write(id, left, h - 38, 13, true, soft);
    write("Page " + page++, right, h - 38, 13, false, soft, "right");
    const jpg = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("PDF page unavailable"))),
        "image/jpeg",
        0.94,
      ),
    );
    const photo = await pdf.embedJpg(await jpg.arrayBuffer());
    const sheet = pdf.addPage(PageSizes.A4);
    sheet.drawImage(photo, {
      x: 0,
      y: 0,
      width: sheet.getWidth(),
      height: sheet.getHeight(),
    });
  }
  function columns() {
    c.fillStyle = "#e9f4ee";
    c.fillRect(left, y, right - left, 36);
    write("#", left + 8, y + 23, 13, true);
    write("Part description", left + 46, y + 23, 13, true);
    for (const [label, x] of [
      ["Qty", 472],
      ["Rate", 581],
      ["Amount", right - 8],
    ] as const)
      write(label, x, y + 23, 13, true, ink, "right");
    y += 36;
  }
  async function room(size: number, table = false) {
    if (y + size < h - 78) return;
    await flush();
    header();
    if (table) columns();
  }
  async function paragraph(text: string, size = 14, color = soft) {
    if (!text.trim()) return;
    for (const part of wrap(text, right - left, size)) {
      await room(size + 7);
      write(part, left, y + size, size, false, color);
      y += size + 7;
    }
    y += 8;
  }
  header();
  await paragraph(s.address);
  if (d.customer.name || d.customer.phone)
    await paragraph(
      "Prepared for    " +
        [d.customer.name, d.customer.phone].filter(Boolean).join("  ·  "),
      16,
      ink,
    );
  if (d.preparer) await paragraph("Prepared by    " + preparers[d.preparer]);
  const totals: [string, string][] = [];
  if (bill.assembly || bill.gst || bill.discount)
    totals.push(["Subtotal", money(bill.subtotal)]);
  if (bill.assembly) totals.push(["Assembly", money(bill.assembly)]);
  if (bill.discount) totals.push(["Discount", "−" + money(bill.discount)]);
  if (bill.gst)
    totals.push(["GST (" + d.charges.gstRate + "%)", money(bill.gst)]);
  const closingHeight = 100 + totals.length * 25;
  y += 10;
  await room(84);
  columns();
  for (const [i, item] of bill.rows.entries()) {
    const lines = wrap(item.name, 306);
    for (let j = 0; j < lines.length; j += 35) {
      const batch = lines.slice(j, j + 35);
      const height = 20 * batch.length + 16;
      // Keep a final item with the price breakdown on multi-page quotes.
      const last =
        i === bill.rows.length - 1 && j + batch.length === lines.length;
      await room(
        height + (last && height + closingHeight < 860 ? closingHeight : 0),
        true,
      );
      if (!j) {
        write(String(i + 1), left + 8, y + 23, 14, false, soft);
        write(item.qty, 472, y + 23, 15, false, ink, "right", 50);
        write(money(item.price), 581, y + 23, 15, false, ink, "right", 101);
        write(
          money(item.amount),
          right - 8,
          y + 23,
          15,
          true,
          ink,
          "right",
          144,
        );
      }
      batch.forEach((part, k) => write(part, left + 46, y + 23 + k * 20));
      y += height;
      rule(y);
    }
  }
  await room(closingHeight);
  y += 22;
  for (const [key, value] of totals) {
    write(key, 430, y + 13, 15, false, soft);
    write(value, right - 8, y + 13, 15, true, ink, "right");
    y += 25;
  }
  c.fillStyle = green;
  c.fillRect(416, y, 324, 50);
  write("Total", 430, y + 32, 18, true, "#fff");
  write(money(bill.total), right - 10, y + 33, 23, true, "#fff", "right", 227);
  y += 78;
  await paragraph(d.customer.note, 15, ink);
  await paragraph(
    (+s.valid
      ? "Valid for " +
        s.valid +
        (+s.valid === 1 ? " day" : " days") +
        " from the quotation date. "
      : "") + s.terms,
  );
  await flush();
  canvas.width = canvas.height = 0;
  const bytes = await pdf.save();
  return new File([new Uint8Array(bytes)], id + ".pdf", {
    type: "application/pdf",
  });
}
