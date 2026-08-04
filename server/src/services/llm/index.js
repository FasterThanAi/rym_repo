import { env } from '../../config/env.js';
import * as geminiProvider from './gemini.provider.js';

/**
 * Provider registry. Add openai.provider.js / groq.provider.js here later —
 * every consumer of the LLM layer goes through getProvider(), never imports
 * a concrete provider module directly, so swapping providers is a one-line
 * env change (LLM_PROVIDER=openai) rather than a code change.
 */
const providers = {
  gemini: geminiProvider,
};

/** @returns {typeof geminiProvider} */
export function getProvider() {
  const provider = providers[env.LLM_PROVIDER];
  if (!provider) {
    throw new Error(
      `Unknown LLM_PROVIDER "${env.LLM_PROVIDER}". Available: ${Object.keys(providers).join(', ')}`,
    );
  }
  return provider;
}
