import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { buildPrompt, buildStreamingPreviewPrompt } from './prompt.js';

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

/** JSON schema handed to Gemini so it returns exactly this shape. */
const SUMMARY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    keyDecisions: { type: 'ARRAY', items: { type: 'STRING' } },
    actionItems: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          task: { type: 'STRING' },
          owner: { type: 'STRING' },
          dueDate: { type: 'STRING' },
          priority: { type: 'STRING', enum: ['high', 'medium', 'low'] },
        },
        required: ['task', 'owner', 'dueDate', 'priority'],
        propertyOrdering: ['task', 'owner', 'dueDate', 'priority'],
      },
    },
  },
  required: ['summary', 'keyDecisions', 'actionItems'],
  propertyOrdering: ['summary', 'keyDecisions', 'actionItems'],
};

/** Re-validates the model's JSON output; the model can still get this wrong. */
const summaryOutputSchema = z.object({
  summary: z.string().min(1),
  keyDecisions: z.array(z.string()),
  actionItems: z.array(
    z.object({
      task: z.string().min(1),
      owner: z.string(),
      dueDate: z.string(),
      priority: z.enum(['high', 'medium', 'low']),
    }),
  ),
});

/**
 * Maps SDK/HTTP failures to typed AppErrors so callers never see raw
 * Gemini/network errors leak to the client.
 * @param {unknown} err
 * @returns {AppError}
 */
function mapUpstreamError(err) {
  const status = err?.status ?? err?.code ?? err?.response?.status;

  if (err?.name === 'AbortError') {
    return AppError.serviceUnavailable('LLM_TIMEOUT', 'The AI took too long to respond.');
  }
  if (status === 401 || status === 403) {
    return AppError.internal('LLM_AUTH_FAILED', 'The AI service rejected our credentials.');
  }
  if (status === 429) {
    return AppError.serviceUnavailable('LLM_RATE_LIMITED', 'The AI is busy. Try again in a moment.', {
      retryAfter: err?.response?.headers?.['retry-after'] ?? null,
    });
  }
  return AppError.serviceUnavailable('LLM_UNAVAILABLE', "Couldn't reach the AI service.");
}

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

/** @param {string|undefined} text @returns {z.infer<typeof summaryOutputSchema>|null} */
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
