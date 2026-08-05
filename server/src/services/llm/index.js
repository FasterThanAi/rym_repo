import { env } from '../../config/env.js';
import * as geminiProvider from './gemini.provider.js';
import * as groqProvider from './groq.provider.js';

/**
 * Provider registry supporting Gemini & Groq LLM providers.
 */
const providers = {
  gemini: geminiProvider,
  groq: groqProvider,
};

export function getProvider() {
  const selected = env.LLM_PROVIDER;
  if (selected === 'groq' || (env.GROQ_API_KEY && (!env.GEMINI_API_KEY || env.LLM_PROVIDER === 'groq'))) {
    return groqProvider;
  }
  const provider = providers[selected];
  if (!provider) {
    throw new Error(
      `Unknown LLM_PROVIDER "${selected}". Available: ${Object.keys(providers).join(', ')}`,
    );
  }
  return provider;
}
