import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  LLM_PROVIDER: z.enum(['gemini', 'openai', 'groq']).default('gemini'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
  GROQ_API_KEY: z.string().optional().default(''),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  ALLOWED_EXTENSION_IDS: z.string().optional().default(''),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('\n✖ Invalid or missing environment variables:\n');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  console.error('\nCheck server/.env against server/.env.example and try again.\n');
  process.exit(1);
}

/**
 * Frozen, validated environment configuration.
 * This is the ONLY place in the codebase that should read `process.env`.
 * @type {Readonly<z.infer<typeof envSchema>>}
 */
export const env = Object.freeze(parsed.data);
