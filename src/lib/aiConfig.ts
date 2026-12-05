import { prisma } from './db';

/**
 * Runtime AI configuration.
 *
 * The assistant's provider, model and API key can live in two places:
 *
 *   1. Environment variables (AI_PROVIDER / AI_MODEL / AI_API_KEY / AI_BASE_URL)
 *   2. The `Setting` table, written from /admin/ai
 *
 * The database wins, because rotating a leaked key should not require a
 * redeploy. Env vars remain the fallback so a fresh deployment still works
 * before an admin ever opens the panel.
 *
 * Nothing here is ever sent to the browser in clear text: the admin API only
 * returns a masked preview of the key.
 */

export type AiProviderId =
  | 'openai'
  | 'groq'
  | 'openrouter'
  | 'deepseek'
  | 'together'
  | 'gemini'
  | 'custom';

export const AI_PRESETS: Record<
  Exclude<AiProviderId, 'custom'>,
  { baseUrl: string; model: string; label: string; keyHint: string }
> = {
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    label: 'OpenAI',
    keyHint: 'sk-...'
  },
  groq: {
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    label: 'Groq',
    keyHint: 'gsk_...'
  },
  openrouter: {
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    label: 'OpenRouter',
    keyHint: 'sk-or-v1-...'
  },
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    label: 'DeepSeek',
    keyHint: 'sk-...'
  },
  together: {
    baseUrl: 'https://api.together.xyz/v1',
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    label: 'Together',
    keyHint: '...'
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-3.5-flash',
    label: 'Google Gemini',
    keyHint: 'AIza...'
  }
};

export type ResolvedAiConfig = {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  key: string;
  label: string;
  /** Where the active key came from — surfaced in the admin panel. */
  source: 'database' | 'env' | 'none';
};

const KEYS = {
  provider: 'ai.provider',
  model: 'ai.model',
  baseUrl: 'ai.baseUrl',
  apiKey: 'ai.apiKey'
} as const;

type Cache = { at: number; value: ResolvedAiConfig };
let cache: Cache | null = null;
const TTL_MS = 30_000;

/** Drop the cache so the next request re-reads the database immediately. */
export function invalidateAiConfig() {
  cache = null;
}

/**
 * Values that look like a secret but are not one. Vercel shows a real secret as
 * "[SENSITIVE]" in some views, and that placeholder once ended up in an env var
 * here; treating it as a key would make the assistant fail with a confusing 401
 * instead of saying it is not configured.
 */
function isPlaceholder(v: string): boolean {
  if (!v) return true;
  return /^\[.*\]$/.test(v) || /^<.*>$/.test(v) || /^(sensitive|changeme|change-me|todo|none|null|xxx+)$/i.test(v);
}

function str(v: unknown): string {
  const value = typeof v === 'string' ? v.trim() : '';
  return isPlaceholder(value) ? '' : value;
}

/**
 * Model ids the key can actually use, straight from the provider. Used when an
 * admin saves a model name: a typo here otherwise shows up much later as a
 * silent "the assistant did not answer".
 * Returns null when the list cannot be fetched (network, unsupported provider).
 */
export async function providerModels(provider: AiProviderId, baseUrl: string, key: string): Promise<string[] | null> {
  if (!key || provider !== 'gemini') return null;
  try {
    const res = await fetch(`${baseUrl}/models?pageSize=100`, {
      headers: { 'x-goog-api-key': key },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { models?: { name?: string }[] };
    return (json.models ?? [])
      .map((m) => (m.name || '').replace(/^models\//, ''))
      .filter(Boolean);
  } catch {
    return null;
  }
}

function normaliseProvider(raw: string): AiProviderId {
  const v = raw.toLowerCase();
  if (v in AI_PRESETS) return v as AiProviderId;
  if (v === 'custom') return 'custom';
  return 'openai';
}

/**
 * Reads the effective configuration. Never throws: a database outage simply
 * falls back to environment variables so the assistant keeps answering.
 */
export async function loadAiConfig(): Promise<ResolvedAiConfig> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;

  let rowProvider = '';
  let rowModel = '';
  let rowBaseUrl = '';
  let rowKey = '';

  try {
    const rows = await prisma.setting.findMany({
      where: { key: { in: Object.values(KEYS) } }
    });
    for (const row of rows) {
      const value = str(row.value);
      if (row.key === KEYS.provider) rowProvider = value;
      else if (row.key === KEYS.model) rowModel = value;
      else if (row.key === KEYS.baseUrl) rowBaseUrl = value;
      else if (row.key === KEYS.apiKey) rowKey = value;
    }
  } catch {
    // Database unreachable — fall through to env.
  }

  const envProvider = str(process.env.AI_PROVIDER);
  const envModel = str(process.env.AI_MODEL);
  const envBaseUrl = str(process.env.AI_BASE_URL);
  const envKey = str(process.env.AI_API_KEY) || str(process.env.OPENAI_API_KEY);

  const provider = normaliseProvider(rowProvider || envProvider);
  const key = rowKey || envKey;
  const source: ResolvedAiConfig['source'] = rowKey ? 'database' : envKey ? 'env' : 'none';

  const preset = provider === 'custom' ? null : AI_PRESETS[provider];
  const model = rowModel || envModel || preset?.model || 'gpt-4o-mini';
  const baseUrl = (
    rowBaseUrl ||
    envBaseUrl ||
    preset?.baseUrl ||
    'https://api.openai.com/v1'
  ).replace(/\/+$/, '');

  const label = provider === 'custom' ? 'AI' : AI_PRESETS[provider].label;

  const value: ResolvedAiConfig = { provider, model, baseUrl, key, label, source };
  cache = { at: Date.now(), value };
  return value;
}

/** Masked preview for the admin UI, e.g. `AQ.Ab8R…3iAVw`. */
export function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 12) return '•'.repeat(key.length);
  return `${key.slice(0, 6)}…${key.slice(-6)}`;
}
