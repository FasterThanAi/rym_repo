import PDFDocument from 'pdfkit';

const ACCENT = '#4f46e5';
const MUTED = '#6b7280';
const INK = '#111827';

/**
 * Renders a Summary document to a PDF. Returns the PDFDocument itself
 * (a standard Node Readable stream, already ended) — the caller pipes it
 * to the response. pdfkit buffers internally, so piping after .end() is
 * safe; the stream isn't actually flushed until something consumes it.
 * @param {import('../models/Summary.js').Summary} summary
 * @returns {PDFDocument}
 */
export function buildSummaryPdf(summary) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  doc.fontSize(20).fillColor(INK).font('Helvetica-Bold').text(summary.title || 'Untitled meeting');
  doc.moveDown(0.3);

  const metaParts = [
    new Date(summary.createdAt).toLocaleString(),
    summary.meta?.model,
    summary.sourceUrl || null,
  ].filter(Boolean);
  doc.fontSize(9).fillColor(MUTED).font('Helvetica').text(metaParts.join('  •  '));
  doc.moveDown(0.8);

  doc.strokeColor('#e5e7eb').moveTo(doc.x, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(1);

  section(doc, 'Summary');
  doc.fontSize(11).fillColor(INK).font('Helvetica').text(summary.summary, { align: 'left', lineGap: 3 });
  doc.moveDown(1);

  section(doc, 'Key Decisions');
  if (summary.keyDecisions?.length) {
    summary.keyDecisions.forEach((decision) => {
      doc.fontSize(11).fillColor(INK).font('Helvetica').text(`•  ${decision}`, { lineGap: 3 });
    });
  } else {
    doc.fontSize(11).fillColor(MUTED).font('Helvetica-Oblique').text('No decisions were recorded.');
  }
  doc.moveDown(1);

  section(doc, 'Action Items');
  if (summary.actionItems?.length) {
    actionItemsTable(doc, summary.actionItems);
  } else {
    doc.fontSize(11).fillColor(MUTED).font('Helvetica-Oblique').text('No action items were recorded.');
  }

  doc.end();
  return doc;
}

function section(doc, title) {
  doc.fontSize(13).fillColor(ACCENT).font('Helvetica-Bold').text(title);
  doc.moveDown(0.3);
}

function actionItemsTable(doc, items) {
  const startX = doc.x;
  const col = { task: 230, owner: 100, due: 90, priority: 75 };
  const colX = {
    task: startX,
    owner: startX + col.task,
    due: startX + col.task + col.owner,
    priority: startX + col.task + col.owner + col.due,
  };

  // Draw one row (header or data) at a fixed y so every cell aligns,
  // then advance the cursor by the tallest cell's height.
  function row({ task, owner, due, priority }, { bold = false, muted = false } = {}) {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
    doc.fontSize(bold ? 9 : 10);
    doc.fillColor(muted ? MUTED : INK);

    const y = doc.y;
    const heights = [
      doc.heightOfString(task, { width: col.task }),
      doc.heightOfString(owner, { width: col.owner }),
      doc.heightOfString(due, { width: col.due }),
      doc.heightOfString(priority, { width: col.priority }),
    ];
    doc.text(task, colX.task, y, { width: col.task });
    doc.text(owner, colX.owner, y, { width: col.owner });
    doc.text(due, colX.due, y, { width: col.due });
    doc.text(priority, colX.priority, y, { width: col.priority });
    doc.y = y + Math.max(...heights, doc.currentLineHeight()) + 6;
  }

  row({ task: 'TASK', owner: 'OWNER', due: 'DUE', priority: 'PRIORITY' }, { bold: true, muted: true });
  doc.strokeColor('#e5e7eb').moveTo(startX, doc.y).lineTo(545, doc.y).stroke();
  doc.y += 6;

  items.forEach((item) => {
    row({
      task: item.task,
      owner: item.owner || 'Unassigned',
      due: item.dueDate || '—',
      priority: item.priority,
    });
  });
}
