import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { buildPrompt, buildStreamingPreviewPrompt } from './prompt.js';
import { SUMMARY_SCHEMA, summaryOutputSchema } from './schema.js';
import { mapUpstreamError } from './mapUpstreamError.js';

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

/**
 * Calls Gemini once with the given temperature and returns the raw response object.
 * @param {{ rawNotes: string, title?: string, temperature: number, signal: AbortSignal }} args
 */
async function callGemini({ rawNotes, title, temperature, signal }) {
  return ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: buildPrompt({ rawNotes, title }),
    config: {
      temperature,
      responseMimeType: 'application/json',
      responseSchema: SUMMARY_SCHEMA,
    },
    // Not all SDK versions accept signal in config; harmless if ignored.
    ...(signal ? { abortSignal: signal } : {}),
  });
}

/**
 * Summarizes raw meeting notes into { summary, keyDecisions, actionItems }.
 * Retries once at temperature 0 if the model's JSON fails to parse or validate.
 * Throws a typed AppError on any unrecoverable failure.
 *
 * @param {{ rawNotes: string, title?: string }} params
 * @returns {Promise<{
 *   summary: string,
 *   keyDecisions: string[],
 *   actionItems: { task: string, owner: string, dueDate: string, priority: 'high'|'medium'|'low' }[],
 *   meta: { model: string, latencyMs: number, inputTokens: number, outputTokens: number }
 * }>}
 */
export async function summarize({ rawNotes, title }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  const startedAt = performance.now();

  try {
    let response;
    try {
      response = await callGemini({ rawNotes, title, temperature: 0.2, signal: controller.signal });
    } catch (err) {
      throw mapUpstreamError(err);
    }

    let parsed = tryParseAndValidate(response?.text);

    if (!parsed) {
      // One retry at temperature 0 — the model occasionally emits near-JSON.
      let retryResponse;
      try {
        retryResponse = await callGemini({ rawNotes, title, temperature: 0, signal: controller.signal });
      } catch (err) {
        throw mapUpstreamError(err);
      }
      parsed = tryParseAndValidate(retryResponse?.text);
      response = retryResponse;
      if (!parsed) {
        throw AppError.internal('LLM_INVALID_OUTPUT', 'The AI returned an unexpected response shape.');
      }
    }

    const latencyMs = Math.round(performance.now() - startedAt);
    return {
      ...parsed,
      meta: {
        model: env.GEMINI_MODEL,
        latencyMs,
        inputTokens: response?.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: response?.usageMetadata?.candidatesTokenCount ?? 0,
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

/** @param {string|undefined} text @returns {import('zod').infer<typeof summaryOutputSchema>|null} */
function tryParseAndValidate(text) {
  if (!text) return null;
  try {
    const json = JSON.parse(text);
    return summaryOutputSchema.parse(json);
  } catch {
    return null;
  }
}

/**
 * Streams a plain-prose summary preview from Gemini WITHOUT a response
 * schema (structured output and streaming are mutually exclusive in the
 * current API — see buildStreamingPreviewPrompt for why this uses a
 * different, simpler prompt than summarize()). This is a live-typing
 * preview only; the caller should follow up with summarize() once the
 * stream ends to get the reliable structured result to persist.
 * @param {{ rawNotes: string, title?: string }} params
 * @returns {AsyncGenerator<string>}
 */
export async function* summarizeStream({ rawNotes, title }) {
  let stream;
  try {
    stream = await ai.models.generateContentStream({
      model: env.GEMINI_MODEL,
      contents: buildStreamingPreviewPrompt({ rawNotes, title }),
      config: { temperature: 0.2 },
    });
  } catch (err) {
    throw mapUpstreamError(err);
  }

  for await (const chunk of stream) {
    if (chunk?.text) yield chunk.text;
  }
}
