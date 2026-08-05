import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { buildPrompt, buildStreamingPreviewPrompt } from './prompt.js';
import { summaryOutputSchema } from './schema.js';
import { mapUpstreamError } from './mapUpstreamError.js';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

/**
 * Calls Groq API with JSON mode output schema.
 */
async function callGroq({ rawNotes, title }) {
  const apiKey = env.GROQ_API_KEY || process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw AppError.internal('LLM_AUTH_FAILED', 'GROQ_API_KEY is not configured.');
  }

  const rawPrompt = buildPrompt({ rawNotes, title });
  const promptText = typeof rawPrompt === 'string' ? rawPrompt : JSON.stringify(rawPrompt);

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content:
            'You are an expert AI meeting notes summarizer. Always output strictly valid JSON matching the schema.',
        },
        { role: 'user', content: promptText },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const status = response.status;
    if (status === 401) throw AppError.internal('LLM_AUTH_FAILED', 'Groq API key is invalid.');
    if (status === 429)
      throw AppError.tooManyRequests(
        'LLM_RATE_LIMITED',
        'Groq rate limit exceeded. Please try again in a moment.',
      );
    throw new Error(errorData.error?.message || `Groq API returned ${status}`);
  }

  return response.json();
}

/**
 * Summarizes meeting notes via Groq LLM API.
 * @param {{ rawNotes: string, title?: string }} params
 */
export async function summarize({ rawNotes, title }) {
  const startedAt = performance.now();

  try {
    const data = await callGroq({ rawNotes, title });
    const contentText = data?.choices?.[0]?.message?.content;

    let parsed;
    try {
      parsed = summaryOutputSchema.parse(JSON.parse(contentText));
    } catch {
      throw AppError.internal('LLM_INVALID_OUTPUT', 'Groq AI returned invalid JSON structure.');
    }

    const latencyMs = Math.round(performance.now() - startedAt);
    return {
      ...parsed,
      meta: {
        model: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        latencyMs,
        inputTokens: data?.usage?.prompt_tokens ?? 0,
        outputTokens: data?.usage?.completion_tokens ?? 0,
      },
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw mapUpstreamError(err);
  }
}

/**
 * Streams summary preview via Groq API.
 * @param {{ rawNotes: string, title?: string }} params
 * @returns {AsyncGenerator<string>}
 */
export async function* summarizeStream({ rawNotes, title }) {
  const apiKey = env.GROQ_API_KEY || process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw AppError.internal('LLM_AUTH_FAILED', 'GROQ_API_KEY is not configured.');
  }

  const promptText = buildStreamingPreviewPrompt({ rawNotes, title });

  let response;
  try {
    response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: promptText }],
        stream: true,
        temperature: 0.2,
      }),
    });
  } catch (err) {
    throw mapUpstreamError(err);
  }

  if (!response.ok) {
    throw AppError.serviceUnavailable('LLM_UNAVAILABLE', 'Groq streaming service unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('data: ') && trimmed !== 'data: [DONE]') {
        try {
          const json = JSON.parse(trimmed.slice(6));
          const chunk = json?.choices?.[0]?.delta?.content;
          if (chunk) yield chunk;
        } catch {
          // ignore stream parse errors
        }
      }
    }
  }
}
