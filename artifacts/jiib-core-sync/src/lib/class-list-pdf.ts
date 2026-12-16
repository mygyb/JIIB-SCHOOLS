// Class lists as a PDF: one section per class with name, house and parent phone, under the school header, with a J-SCHOOLS footer.
import { badgeImage, fit, type Doc, type MarksheetHeader } from './marksheet-pdf';

export type ClassListLearner = { name: string; house: string; parentPhone: string };
export type ClassList = { className: string; learners: ClassListLearner[] };

const PAGE_W = 210, PAGE_H = 297, MARGIN = 14, FOOT_Y = 288, ROW_H = 7.6, HEAD_H = 9;
const NAVY: [number, number, number] = [26, 43, 92];

export async function buildClassListPdf(lists: ClassList[], header: MarksheetHeader): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc: Doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const badge = await badgeImage(header.logoUrl);
  const printed = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const termText = [header.termLabel, header.year].filter(Boolean).join(' · ');
  const tableW = PAGE_W - MARGIN * 2;
  const noW = 12, houseW = 38, phoneW = 42, nameW = tableW - noW - houseW - phoneW;
  const firstStart = 66, laterStart = 28, bottom = FOOT_Y - 9;
  const firstRows = Math.floor((bottom - firstStart - HEAD_H) / ROW_H);
  const laterRows = Math.floor((bottom - laterStart - HEAD_H) / ROW_H);

  const tableHead = (y: number) => {
    doc.setFillColor(...NAVY); doc.rect(MARGIN, y, tableW, HEAD_H, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(255);
    doc.text('NO.', MARGIN + noW / 2, y + 5.9, { align: 'center' });
    doc.text('LEARNER NAME', MARGIN + noW + 3, y + 5.9);
    doc.text('HOUSE', MARGIN + noW + nameW + 3, y + 5.9);
    doc.text('PARENT PHONE', MARGIN + noW + nameW + houseW + 3, y + 5.9);
    doc.setTextColor(0);
    return y + HEAD_H;
  };
  const footer = (page: number, pages: number) => {
    doc.setDrawColor(200); doc.setLineWidth(0.2); doc.line(MARGIN, FOOT_Y - 4.5, PAGE_W - MARGIN, FOOT_Y - 4.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...NAVY);
    doc.text('Printed from J-SCHOOLS', MARGIN, FOOT_Y);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(110);
    doc.text(`Page ${page} of ${pages}`, PAGE_W / 2, FOOT_Y, { align: 'center' });
    doc.text(printed, PAGE_W - MARGIN, FOOT_Y, { align: 'right' });
    doc.setTextColor(0);
  };

  let first = true;
  for (const list of lists) {
    const total = list.learners.length;
    const pages = total <= firstRows ? 1 : 1 + Math.ceil((total - firstRows) / laterRows);
    let index = 0;
    for (let page = 1; page <= pages; page += 1) {
      if (!first || page > 1) doc.addPage();
      first = false;
      let y: number;
      if (page === 1) {
        doc.setFillColor(...NAVY); doc.rect(0, 0, PAGE_W, 4, 'F');
        if (badge) doc.addImage(badge, 'PNG', MARGIN, 11, 22, 22);
        doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
        doc.text(fit(doc, header.schoolName.toUpperCase(), PAGE_W - MARGIN * 2 - 50), PAGE_W / 2, 19, { align: 'center' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(70);
        if (header.address) doc.text(fit(doc, header.address, PAGE_W - MARGIN * 2 - 50), PAGE_W / 2, 25, { align: 'center' });
        if (header.motto) { doc.setFont('helvetica', 'italic'); doc.text(fit(doc, `"${header.motto}"`, PAGE_W - MARGIN * 2 - 50), PAGE_W / 2, 30.5, { align: 'center' }); }
        doc.setDrawColor(...NAVY); doc.setLineWidth(0.7); doc.line(MARGIN, 37, PAGE_W - MARGIN, 37);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...NAVY);
        doc.text('CLASS LIST', PAGE_W / 2, 46, { align: 'center' });
        doc.setFillColor(243, 245, 250); doc.setDrawColor(215, 220, 232); doc.setLineWidth(0.2);
        doc.roundedRect(MARGIN, 51, tableW, 10, 2, 2, 'FD');
        doc.setFontSize(10); doc.setTextColor(30);
        doc.text(`Class: ${list.className}`, MARGIN + 4, 57.4);
        doc.text(`Term: ${termText}`, PAGE_W / 2, 57.4, { align: 'center' });
        doc.text(`Learners: ${total}`, PAGE_W - MARGIN - 4, 57.4, { align: 'right' });
        y = tableHead(firstStart);
      } else {
        doc.setFillColor(...NAVY); doc.rect(0, 0, PAGE_W, 3, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(30);
        doc.text(fit(doc, header.schoolName.toUpperCase(), 110), MARGIN, 13);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(80);
        doc.text(`Class list · ${list.className} · ${termText}`, PAGE_W - MARGIN, 13, { align: 'right' });
        doc.setDrawColor(...NAVY); doc.setLineWidth(0.4); doc.line(MARGIN, 16, PAGE_W - MARGIN, 16);
        y = tableHead(laterStart);
      }
      for (const learner of list.learners.slice(index, index + (page === 1 ? firstRows : laterRows))) {
        index += 1;
        if (index % 2 === 0) { doc.setFillColor(246, 248, 251); doc.rect(MARGIN, y, tableW, ROW_H, 'F'); }
        doc.setDrawColor(222, 226, 234); doc.setLineWidth(0.15); doc.line(MARGIN, y + ROW_H, MARGIN + tableW, y + ROW_H);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(30);
        doc.text(String(index), MARGIN + noW / 2, y + 5.2, { align: 'center' });
        doc.text(fit(doc, learner.name, nameW - 5), MARGIN + noW + 3, y + 5.2);
        doc.text(fit(doc, learner.house || '-', houseW - 5), MARGIN + noW + nameW + 3, y + 5.2);
        doc.text(fit(doc, learner.parentPhone || '-', phoneW - 5), MARGIN + noW + nameW + houseW + 3, y + 5.2);
        y += ROW_H;
      }
      doc.setDrawColor(...NAVY); doc.setLineWidth(0.4); doc.line(MARGIN, y, MARGIN + tableW, y);
      footer(page, pages);
    }
  }
  void PAGE_H;
  return doc.output('blob');
}
