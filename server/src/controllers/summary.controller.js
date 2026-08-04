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

export async function streamSummary(req, res) {
  const { rawNotes, title, sourceUrl, sourceType } = req.body;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx-style proxy buffering
  res.flushHeaders();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  function send(event) {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  }

  try {
    const events = summaryService.streamSummary({
      deviceId: req.deviceId,
      rawNotes,
      title,
      sourceUrl,
      sourceType,
    });
    for await (const event of events) {
      // The popup closing doesn't cancel the in-flight Gemini call (the SDK
      // doesn't expose that here), but it stops us wasting writes on a dead
      // connection once it does resolve.
      if (clientClosed) break;
      send(event);
    }
  } catch (err) {
    if (!clientClosed) {
      send({
        type: 'error',
        code: err.code ?? 'LLM_UNAVAILABLE',
        message: err.message ?? 'Something went wrong while streaming.',
      });
    }
  } finally {
    res.end();
  }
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
