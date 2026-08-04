import * as summaryService from '../services/summary.service.js';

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
