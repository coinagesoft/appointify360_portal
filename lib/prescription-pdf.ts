import "server-only";

import type { PrescriptionRecord } from "@/components/admin/types";

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 46;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const NAVY = "0.06 0.16 0.35";
const BLUE = "0.08 0.36 0.82";
const MUTED = "0.35 0.42 0.52";
const BORDER = "0.82 0.87 0.93";

function pdfText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[\r\n\t]+/g, " ");
}

function wrap(value: string, maxChars: number) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxChars) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

type PdfPage = { commands: string[]; y: number };

export function createPrescriptionPdfBase64(prescription: PrescriptionRecord) {
  const letterhead = prescription.letterhead;
  const clinicName = letterhead?.clinicName?.trim() || "Clinic";
  const doctorName = letterhead?.doctorName?.trim() || prescription.doctorName || "Clinic doctor";
  const pages: PdfPage[] = [];

  const text = (page: PdfPage, value: string, x: number, y: number, size = 10, font = "F1", color = NAVY) => {
    page.commands.push(`BT ${color} rg /${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfText(value)}) Tj ET`);
  };
  const line = (page: PdfPage, x1: number, y1: number, x2: number, y2: number, color = BORDER) => {
    page.commands.push(`${color} RG 0.7 w ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const rect = (page: PdfPage, x: number, y: number, width: number, height: number, color: string) => {
    page.commands.push(`${color} rg ${x} ${y} ${width} ${height} re f`);
  };

  const createPage = (continued = false) => {
    const page: PdfPage = { commands: [], y: 0 };
    pages.push(page);
    rect(page, 0, PAGE_HEIGHT - 112, PAGE_WIDTH, 112, NAVY);
    text(page, clinicName, MARGIN, PAGE_HEIGHT - 43, 18, "F2", "1 1 1");
    text(page, doctorName, MARGIN, PAGE_HEIGHT - 64, 10, "F2", "0.86 0.91 1");
    let detailY = PAGE_HEIGHT - 82;
    for (const detail of [letterhead?.qualification, letterhead?.address, letterhead?.phone ? `Phone: ${letterhead.phone}` : ""].filter(Boolean)) {
      for (const detailLine of wrap(String(detail), 86)) {
        if (detailY > PAGE_HEIGHT - 106) text(page, detailLine, MARGIN, detailY, 8, "F1", "0.86 0.91 1");
        detailY -= 10;
      }
    }
    if (continued) text(page, "PRESCRIPTION - CONTINUED", MARGIN, PAGE_HEIGHT - 137, 9, "F2", BLUE);
    page.y = continued ? PAGE_HEIGHT - 160 : PAGE_HEIGHT - 141;
    return page;
  };

  let page = createPage();
  const ensureSpace = (height: number) => {
    if (page.y - height < 70) page = createPage(true);
  };
  const sectionTitle = (title: string) => {
    ensureSpace(26);
    text(page, title.toUpperCase(), MARGIN, page.y, 9, "F2", BLUE);
    page.y -= 15;
  };
  const paragraph = (label: string, value: string, maxChars = 94) => {
    const lines = wrap(value, maxChars);
    ensureSpace(lines.length * 14 + 17);
    text(page, label, MARGIN, page.y, 9, "F2", MUTED);
    page.y -= 14;
    for (const row of lines) {
      text(page, row, MARGIN, page.y, 10, "F1", NAVY);
      page.y -= 14;
    }
    page.y -= 5;
  };

  text(page, "PRESCRIPTION", MARGIN, page.y, 17, "F2");
  const date = prescription.date || "";
  text(page, date, PAGE_WIDTH - MARGIN - Math.min(150, date.length * 6), page.y + 2, 10, "F1", MUTED);
  page.y -= 26;

  const patientBoxY = page.y - 56;
  rect(page, MARGIN, patientBoxY, CONTENT_WIDTH, 58, "0.95 0.97 1");
  const col2 = MARGIN + CONTENT_WIDTH / 2 + 8;
  text(page, "PATIENT", MARGIN + 10, patientBoxY + 41, 8, "F2", MUTED);
  text(page, prescription.patientName || "Patient", MARGIN + 10, patientBoxY + 25, 11, "F2");
  const patientMeta = [prescription.patientAge ? `Age ${prescription.patientAge}` : "", prescription.patientGender || ""].filter(Boolean).join("  |  ");
  if (patientMeta) text(page, patientMeta, MARGIN + 10, patientBoxY + 10, 8, "F1", MUTED);
  text(page, "CONTACT", col2, patientBoxY + 41, 8, "F2", MUTED);
  text(page, prescription.patientPhone || "-", col2, patientBoxY + 25, 10, "F1");
  if (prescription.patientEmail) text(page, prescription.patientEmail, col2, patientBoxY + 10, 8, "F1", MUTED);
  page.y = patientBoxY - 25;

  if (prescription.diagnosis?.trim()) paragraph("Diagnosis", prescription.diagnosis);

  sectionTitle("Medicines");
  for (const [index, medicine] of prescription.medicines.entries()) {
    const name = `${index + 1}. ${medicine.name}${medicine.potency ? ` (${medicine.potency})` : ""}`;
    const details = [
      `Dose: ${medicine.dosageSchedule || "As directed"}`,
      `Timing: ${medicine.timing || "As directed"}`,
      `Duration: ${medicine.duration || "-"}`,
      `Quantity: ${medicine.quantity || "-"}`,
    ].join("   |   ");
    const detailLines = wrap(details, 91);
    const instructionLines = medicine.instructions ? wrap(`Instructions: ${medicine.instructions}`, 91) : [];
    const blockHeight = 22 + detailLines.length * 13 + instructionLines.length * 13 + 13;
    ensureSpace(blockHeight);
    text(page, name, MARGIN, page.y, 11, "F2");
    page.y -= 16;
    for (const row of detailLines) {
      text(page, row, MARGIN + 12, page.y, 9, "F1", MUTED);
      page.y -= 13;
    }
    for (const row of instructionLines) {
      text(page, row, MARGIN + 12, page.y, 9, "F1", MUTED);
      page.y -= 13;
    }
    page.y -= 8;
    line(page, MARGIN, page.y, PAGE_WIDTH - MARGIN, page.y);
    page.y -= 15;
  }

  if (prescription.dietAdvice?.trim()) paragraph("Advice", prescription.dietAdvice);
  if (prescription.followUpInstructions?.trim()) paragraph("Follow-up", prescription.followUpInstructions);
  if (prescription.followUpDate?.trim()) paragraph("Follow-up date", prescription.followUpDate);

  pages.forEach((current, index) => {
    line(current, MARGIN, 48, PAGE_WIDTH - MARGIN, 48);
    text(current, letterhead?.footer?.trim() || "Please contact the clinic if you have questions about this prescription.", MARGIN, 33, 7, "F1", MUTED);
    const pageLabel = `${index + 1} / ${pages.length}`;
    text(current, pageLabel, PAGE_WIDTH - MARGIN - 34, 33, 7, "F1", MUTED);
  });

  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${5 + index * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  for (let index = 0; index < pages.length; index++) {
    const pageObject = 5 + index * 2;
    const streamObject = pageObject + 1;
    const commands = pages[index].commands.join("\n");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObject} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(commands, "latin1")} >>\nstream\n${commands}\nendstream`);
  }

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "latin1").toString("base64");
}
