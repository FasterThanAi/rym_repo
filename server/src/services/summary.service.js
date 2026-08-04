import { Summary } from '../models/Summary.js';
import { AppError } from '../utils/AppError.js';
import { getProvider } from './llm/index.js';

/** Shared by createSummary and streamSummary so the persisted shape stays identical. */
async function persist({ deviceId, rawNotes, title, sourceUrl, sourceType, result }) {
  return Summary.create({
    deviceId,
    title: title || 'Untitled meeting',
    sourceUrl: sourceUrl || '',
    sourceType: sourceType || 'manual',
    rawNotes,
    summary: result.summary,
    keyDecisions: result.keyDecisions,
    actionItems: result.actionItems,
    meta: result.meta,
  });
}



/**
 * Generates a summary via the configured LLM provider and persists it.
 * @param {{ deviceId: string, rawNotes: string, title?: string, sourceUrl?: string, sourceType?: string }} input
 */
export async function createSummary({ deviceId, rawNotes, title, sourceUrl, sourceType }) {
  const result = await getProvider().summarize({ rawNotes, title });
  return persist({ deviceId, rawNotes, title, sourceUrl, sourceType, result });
}

/**
 * Streams a prose preview of the summary (see prompt.js /
 * buildStreamingPreviewPrompt for why this is prose-only, not JSON), then
 * makes one schema-enforced summarize() call for the reliable structured
 * result and persists that. Yields { type: 'chunk', text } during the
 * stream and a final { type: 'done', summary } once persisted.
 * @param {{ deviceId: string, rawNotes: string, title?: string, sourceUrl?: string, sourceType?: string }} input
 */
/** Stream summary generator using Gemini LLM provider. */
export async function* streamSummary({ deviceId, rawNotes, title, sourceUrl, sourceType }) {
  const provider = getProvider();

  for await (const chunk of provider.summarizeStream({ rawNotes, title })) {
    yield { type: 'chunk', text: chunk };
  }

  const result = await provider.summarize({ rawNotes, title });
  const doc = await persist({ deviceId, rawNotes, title, sourceUrl, sourceType, result });
  yield { type: 'done', summary: doc };
}

/**
 * Lists a device's summaries, newest first, with pagination and optional
 * full-text search across title/summary/rawNotes.
 * @param {{ deviceId: string, q?: string, page: number, limit: number }} params
 */
export async function listSummaries({ deviceId, q, page, limit }) {
  const filter = { deviceId };
  const skip = (page - 1) * limit;

  let query;
  let sort;
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { summary: { $regex: escaped, $options: 'i' } },
      { rawNotes: { $regex: escaped, $options: 'i' } },
    ];
    query = Summary.find(filter);
    sort = { createdAt: -1 };
  } else {
    query = Summary.find(filter);
    sort = { createdAt: -1 };
  }

  const [items, total] = await Promise.all([
    query.sort(sort).skip(skip).limit(limit),
    Summary.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Fetches a single summary. Throws 404 both when the doc is missing AND
 * when it belongs to another device — existence is never leaked across
 * devices.
 * @param {{ deviceId: string, id: string }} params
 */
export async function getSummaryById({ deviceId, id }) {
  const doc = await Summary.findOne({ _id: id, deviceId });
  if (!doc) throw AppError.notFound('SUMMARY_NOT_FOUND', 'Summary not found.');
  return doc;
}

/**
 * Toggles the `done` flag on one action item within a summary.
 * @param {{ deviceId: string, id: string, index: number, done: boolean }} params
 */
export async function toggleActionItem({ deviceId, id, index, done }) {
  const doc = await getSummaryById({ deviceId, id });
  if (!doc.actionItems[index]) {
    throw AppError.notFound('ACTION_ITEM_NOT_FOUND', 'Action item not found.');
  }
  doc.actionItems[index].done = done;
  await doc.save();
  return doc;
}

/**
 * Deletes a summary. Same not-found-vs-not-yours behavior as getSummaryById.
 * @param {{ deviceId: string, id: string }} params
 */
export async function removeSummary({ deviceId, id }) {
  const doc = await Summary.findOneAndDelete({ _id: id, deviceId });
  if (!doc) throw AppError.notFound('SUMMARY_NOT_FOUND', 'Summary not found.');
  return doc;
}
