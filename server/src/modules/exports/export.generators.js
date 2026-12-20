import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { csvEscape, toCsv } from '../reports/reports.service.js';

const BUSINESS_NAME = process.env.BUSINESS_NAME || 'Inventory Management System';

function formatFilterSummary(filters = {}) {
  const parts = Object.entries(filters)
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '' && v !== 'all')
    .map(([k, v]) => `${k}: ${v}`);
  return parts.length ? parts.join(' | ') : 'None';
}

export function generateCsvBuffer(columns, rows) {
  return Buffer.from(toCsv(columns, rows), 'utf8');
}

export async function generateXlsxBuffer({ title, filters = {}, columns, rows, summary = null }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = BUSINESS_NAME;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(title.slice(0, 31));

  // Title banner
  sheet.mergeCells(1, 1, 1, Math.max(columns.length, 1));
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = `${BUSINESS_NAME} — ${title}`;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FF1E293B' } };

  sheet.mergeCells(2, 1, 2, Math.max(columns.length, 1));
  const metaCell = sheet.getCell(2, 1);
  metaCell.value = `Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC | Filters: ${formatFilterSummary(filters)}`;
  metaCell.font = { size: 9, color: { argb: 'FF64748B' } };

  // Header row (row 4)
  const headerRow = sheet.getRow(4);
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.label;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
    cell.alignment = { vertical: 'middle', horizontal: col.type === 'currency' || col.type === 'number' ? 'right' : 'left' };
  });
  headerRow.height = 22;

  // Data rows
  rows.forEach((row) => {
    const dataRow = sheet.addRow(
      columns.map((col) => {
        const val = row[col.key];
        if (val === null || val === undefined) return '';
        if (col.type === 'currency' || col.type === 'number') return Number(val);
        return String(val);
      })
    );
    columns.forEach((col, idx) => {
      if (col.type === 'currency') {
        dataRow.getCell(idx + 1).numFmt = '$#,##0.00';
      } else if (col.type === 'number') {
        dataRow.getCell(idx + 1).numFmt = '#,##0';
      }
    });
  });

  // Summary section
  if (summary && Object.keys(summary).length > 0) {
    sheet.addRow([]);
    const sumHeader = sheet.addRow(['Summary']);
    sumHeader.font = { bold: true };
    for (const [key, val] of Object.entries(summary)) {
      const r = sheet.addRow([key.replace(/([A-Z])/g, ' $1'), typeof val === 'number' ? val : String(val)]);
      if (typeof val === 'number' && !key.toLowerCase().includes('count')) {
        r.getCell(2).numFmt = '$#,##0.00';
      }
    }
  }

  // Auto-size columns
  columns.forEach((col, idx) => {
    const maxLen = Math.max(
      col.label.length,
      ...rows.slice(0, 50).map((r) => String(r[col.key] ?? '').length)
    );
    sheet.getColumn(idx + 1).width = Math.min(Math.max(maxLen + 4, 12), 40);
  });

  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function generatePdfBuffer({ title, filters = {}, columns, rows, summary = null }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: 40,
      size: columns.length > 6 ? 'A4' : 'A4',
      layout: columns.length > 6 ? 'landscape' : 'portrait',
      bufferPages: true,
    });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colWidth = pageWidth / Math.max(columns.length, 1);

    // Header
    doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text(BUSINESS_NAME);
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#2563eb').text(title);
    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor('#64748b')
      .text(`Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`);
    doc.text(`Filters: ${formatFilterSummary(filters)}`);
    doc.moveDown(0.8);

    const drawTableHeader = (y) => {
      doc.rect(doc.page.margins.left, y, pageWidth, 20).fill('#2563eb');
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#ffffff');
      columns.forEach((col, i) => {
        doc.text(
          col.label,
          doc.page.margins.left + i * colWidth + 4,
          y + 6,
          { width: colWidth - 8, ellipsis: true, align: col.type === 'currency' ? 'right' : 'left' }
        );
      });
      return y + 20;
    };

    let y = drawTableHeader(doc.y);

    if (rows.length === 0) {
      doc.fontSize(9).font('Helvetica').fillColor('#64748b').text('No records found.', doc.page.margins.left, y + 10);
      y += 28;
    } else {
      rows.forEach((row, rIdx) => {
        if (y > doc.page.height - doc.page.margins.bottom - 40) {
          doc.addPage();
          y = drawTableHeader(doc.page.margins.top);
        }
        if (rIdx % 2 === 1) {
          doc.rect(doc.page.margins.left, y, pageWidth, 18).fill('#f8fafc');
        }
        doc.fontSize(7.5).font('Helvetica').fillColor('#1e293b');
        columns.forEach((col, i) => {
          let val = row[col.key] ?? '';
          if (col.type === 'currency' && val !== '') {
            val = `$${Number(val).toFixed(2)}`;
          }
          doc.text(String(val), doc.page.margins.left + i * colWidth + 4, y + 5, {
            width: colWidth - 8,
            ellipsis: true,
            align: col.type === 'currency' ? 'right' : 'left',
          });
        });
        y += 18;
      });
    }

    if (summary && Object.keys(summary).length > 0) {
      y += 12;
      if (y > doc.page.height - doc.page.margins.bottom - 60) {
        doc.addPage();
        y = doc.page.margins.top;
      }
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#0f172a').text('Summary', doc.page.margins.left, y);
      y += 14;
      doc.fontSize(8.5).font('Helvetica').fillColor('#334155');
      for (const [key, val] of Object.entries(summary)) {
        const label = key.replace(/([A-Z])/g, ' $1');
        const display =
          typeof val === 'number' && !key.toLowerCase().includes('count')
            ? `$${val.toFixed(2)}`
            : String(val);
        doc.text(`${label}: ${display}`, doc.page.margins.left, y);
        y += 12;
      }
    }

    // Add page numbers to every page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc
        .fontSize(8)
        .fillColor('#94a3b8')
        .text(
          `Page ${i + 1} of ${range.count}`,
          doc.page.margins.left,
          doc.page.height - doc.page.margins.bottom + 8,
          { width: pageWidth, align: 'center' }
        );
    }

    doc.end();
  });
}

export async function generateDocumentPdfBuffer({ kind, docNumber, date, partyLabel, party, items, totals, status, paymentStatus, notes }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4', bufferPages: true });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    doc.fontSize(20).font('Helvetica-Bold').fillColor('#0f172a').text(kind.toUpperCase());
    doc.fontSize(10).font('Helvetica').fillColor('#64748b').text(BUSINESS_NAME);
    doc.moveUp(2);
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#2563eb').text(docNumber, { align: 'right' });
    doc.fontSize(9).font('Helvetica').fillColor('#475569').text(`Date: ${date}`, { align: 'right' });
    doc.text(`Status: ${status} | Payment: ${paymentStatus}`, { align: 'right' });

    doc.moveDown(1.5);
    doc.moveTo(45, doc.y).lineTo(45 + pageWidth, doc.y).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.8);

    doc.fontSize(8).font('Helvetica-Bold').fillColor('#64748b').text(partyLabel.toUpperCase());
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text(party?.name || '—');
    doc.fontSize(9).font('Helvetica').fillColor('#334155');
    if (party?.companyName) doc.text(party.companyName);
    if (party?.address) doc.text(party.address);
    if (party?.phone) doc.text(`Phone: ${party.phone}`);
    if (party?.email) doc.text(`Email: ${party.email}`);
    if (party?.gstin) doc.text(`GSTIN: ${party.gstin}`);

    doc.moveDown(1.2);

    const cols = [
      { label: 'Item', width: pageWidth * 0.36, align: 'left' },
      { label: 'Qty', width: pageWidth * 0.12, align: 'right' },
      { label: 'Rate', width: pageWidth * 0.14, align: 'right' },
      { label: 'Disc', width: pageWidth * 0.12, align: 'right' },
      { label: 'Tax', width: pageWidth * 0.12, align: 'right' },
      { label: 'Amount', width: pageWidth * 0.14, align: 'right' },
    ];

    let y = doc.y;
    doc.rect(45, y, pageWidth, 22).fill('#1e293b');
    let x = 45;
    doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#ffffff');
    for (const c of cols) {
      doc.text(c.label, x + 4, y + 7, { width: c.width - 8, align: c.align });
      x += c.width;
    }
    y += 22;

    doc.fontSize(8.5).font('Helvetica').fillColor('#1e293b');
    items.forEach((it, idx) => {
      if (idx % 2 === 1) doc.rect(45, y, pageWidth, 20).fill('#f8fafc');
      let cx = 45;
      const vals = [
        `${it.name} (${it.sku})`,
        `${it.quantity} ${it.unit || 'pcs'}`,
        `$${Number(it.rate).toFixed(2)}`,
        `$${Number(it.discount || 0).toFixed(2)}`,
        `$${Number(it.taxAmount || 0).toFixed(2)}`,
        `$${Number(it.lineTotal).toFixed(2)}`,
      ];
      vals.forEach((v, i) => {
        doc.fillColor('#1e293b').text(v, cx + 4, y + 6, { width: cols[i].width - 8, align: cols[i].align, ellipsis: true });
        cx += cols[i].width;
      });
      y += 20;
    });

    y += 14;
    const sumX = 45 + pageWidth * 0.58;
    const sumW = pageWidth * 0.42;
    const summaryLines = [
      ['Discount', totals.totalDiscount],
      ['Subtotal', totals.subtotal],
      ['Tax', totals.totalTax],
      ['Grand Total', totals.grandTotal, true],
      ['Paid', totals.paidAmount],
      ['Balance Due', totals.dueAmount, true],
    ];
    for (const [lbl, amount, bold] of summaryLines) {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 9).fillColor('#0f172a');
      doc.text(lbl, sumX, y, { width: sumW * 0.55 });
      doc.text(`$${Number(amount || 0).toFixed(2)}`, sumX + sumW * 0.55, y, { width: sumW * 0.45, align: 'right' });
      y += bold ? 18 : 14;
    }

    if (notes) {
      doc.moveDown(2);
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#64748b').text('NOTES', 45);
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text(notes, 45, doc.y, { width: pageWidth });
    }

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc.fontSize(8).fillColor('#94a3b8').text(`Page ${i + 1} of ${range.count}`, 45, doc.page.height - 35, {
        width: pageWidth,
        align: 'center',
      });
    }

    doc.end();
  });
}

export { csvEscape };
