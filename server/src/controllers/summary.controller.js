import * as summaryService from '../services/summary.service.js';
import { buildSummaryPdf } from '../services/pdf.service.js';

function slugify(title) {
  const base = (title || 'meeting-summary')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return base || 'meeting-summary';
}

export async function create(req, res) {
  const { rawNotes, title, sourceUrl, sourceType } = req.body;
  const doc = await summaryService.createSummary({
    deviceId: req.deviceId,
    rawNotes,
    title,
    sourceUrl,
    sourceType,
  });
  res.status(201).json({ success: true, data: doc });
}

export async function list(req, res) {
  const { q, page, limit } = req.query;
  const { items, pagination } = await summaryService.listSummaries({
    deviceId: req.deviceId,
    q,
    page,
    limit,
  });
  res.json({ success: true, data: items, pagination });
}

export async function getById(req, res) {
  const doc = await summaryService.getSummaryById({ deviceId: req.deviceId, id: req.params.id });
  res.json({ success: true, data: doc });
}

export async function toggleActionItem(req, res) {
  const { id, index } = req.params;
  const { done } = req.body;
  const doc = await summaryService.toggleActionItem({
    deviceId: req.deviceId,
    id,
    index,
    done,
  });
  res.json({ success: true, data: doc });
}

export async function remove(req, res) {
  await summaryService.removeSummary({ deviceId: req.deviceId, id: req.params.id });
  res.status(204).send();
}

export async function exportPdf(req, res) {
  const doc = await summaryService.getSummaryById({ deviceId: req.deviceId, id: req.params.id });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${slugify(doc.title)}.pdf"`);

  const pdfStream = buildSummaryPdf(doc);
  pdfStream.on('error', (err) => {
    // A failure mid-write must not hang the response — end it if headers
    // are already sent, or fall through to the error handler if not.
    if (res.headersSent) {
      res.end();
    } else {
      req.log?.error?.({ err }, 'pdf generation failed');
      res.status(500).json({ success: false, error: { code: 'PDF_GENERATION_FAILED', message: 'Could not generate PDF.' } });
    }
  });
  pdfStream.pipe(res);
}
