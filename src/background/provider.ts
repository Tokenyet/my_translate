import type { ProviderPublicConfig, TranslationItem, TranslationItemResult } from '../shared/types';

interface ProviderError extends Error { status?: number }

export async function listProviderModels(
  provider: ProviderPublicConfig,
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<string[]> {
  if (!apiKey) throw providerError('API key is missing', 401);
  const response = await fetcher(`${provider.baseUrl.replace(/\/$/, '')}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw providerError(classifyProviderError(response.status, message), response.status);
  }
  const payload = await response.json();
  const ids = Array.isArray(payload?.data)
    ? payload.data.map((model: any) => model?.id).filter((id: unknown): id is string => typeof id === 'string')
    : [];
  return sortTranslationModels(ids.filter(isTranslationModel));
}

const preferredTranslationModels = ['gpt-5.6-luna', 'gpt-5.6-terra', 'gpt-5.6-sol', 'gpt-5.6', 'gpt-5.4-mini', 'gpt-4.1-mini', 'gpt-4o-mini'];

export function isTranslationModel(id: string): boolean {
  if (!/^(gpt-|o[134](?:-|$)|chatgpt-)/i.test(id)) return false;
  return !/(audio|realtime|transcri|tts|image|search|computer|codex|embedding|moderation)/i.test(id);
}

export function sortTranslationModels(ids: string[]): string[] {
  return [...new Set(ids)].sort((a, b) => {
    const aRank = preferredTranslationModels.indexOf(a);
    const bRank = preferredTranslationModels.indexOf(b);
    if (aRank !== -1 || bRank !== -1) return (aRank === -1 ? 999 : aRank) - (bRank === -1 ? 999 : bRank);
    return b.localeCompare(a, undefined, { numeric: true });
  });
}

export async function translateWithProvider(
  items: TranslationItem[],
  targetLanguage: string,
  provider: ProviderPublicConfig,
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<TranslationItemResult[]> {
  if (!apiKey) throw providerError('API key is missing', 401);
  const endpoint = provider.type === 'openai'
    ? `${provider.baseUrl.replace(/\/$/, '')}/responses`
    : `${provider.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const instruction = `Translate each item into ${targetLanguage}. Detect the source language automatically. The ordered items come from one nearby webpage context: use the surrounding items to resolve meaning, but translate every item independently. Never merge, split, reorder, omit, or invent items. Preserve names, numbers, paragraph structure, and inline punctuation. Return only valid JSON with shape {"translations":[{"id":"...","text":"..."}]}. Include exactly one result for every input id and preserve each id exactly.`;
  const body = provider.type === 'openai'
    ? {
        model: provider.model,
        instructions: instruction,
        input: JSON.stringify({ items }),
        text: { format: { type: 'json_schema', name: 'translations', strict: true, schema: responseSchema } },
      }
    : {
        model: provider.model,
        messages: [
          { role: 'system', content: instruction },
          { role: 'user', content: JSON.stringify({ items }) },
        ],
        response_format: { type: 'json_object' },
      };
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw providerError(classifyProviderError(response.status, message), response.status);
  }
  const payload = await response.json();
  const text = provider.type === 'openai' ? extractResponsesText(payload) : payload?.choices?.[0]?.message?.content;
  if (typeof text !== 'string') throw providerError('The provider returned no translation text');
  return parseTranslationPayload(text, items);
}

const responseSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['translations'],
  properties: {
    translations: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'text'],
        properties: { id: { type: 'string' }, text: { type: 'string' } },
      },
    },
  },
};

function extractResponsesText(payload: any): string | undefined {
  if (typeof payload?.output_text === 'string') return payload.output_text;
  for (const output of payload?.output ?? []) {
    for (const content of output?.content ?? []) {
      if (typeof content?.text === 'string') return content.text;
    }
  }
  return undefined;
}

export function parseTranslationPayload(text: string, items: TranslationItem[]): TranslationItemResult[] {
  let parsed: any;
  try { parsed = JSON.parse(text); } catch { throw providerError('The provider returned invalid JSON'); }
  const translations = Array.isArray(parsed?.translations) ? parsed.translations : [];
  const byId = new Map(translations.map((item: any) => [String(item?.id), item?.text]));
  return items.map((item) => {
    const translated = byId.get(item.id);
    return typeof translated === 'string' && translated.trim()
      ? { id: item.id, ok: true, translatedText: translated.trim() }
      : { id: item.id, ok: false, error: 'Missing translation result' };
  });
}

export function classifyProviderError(status: number, detail = ''): string {
  if (status === 401 || status === 403) return 'Authentication failed. Check the API key and endpoint permission.';
  if (status === 404) return 'Endpoint or model was not found.';
  if (status === 429) return 'The provider rate limit was reached.';
  if (status >= 500) return 'The translation provider is temporarily unavailable.';
  return detail.slice(0, 200) || `Translation request failed (${status}).`;
}

function providerError(message: string, status?: number): ProviderError {
  const error = new Error(message) as ProviderError;
  error.status = status;
  return error;
}

export async function withRetry<T>(task: () => Promise<T>, delays = [500, 1500]): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    try { return await task(); } catch (error) {
      lastError = error;
      const status = (error as ProviderError)?.status;
      const retryable = status === 429 || status === undefined || (status >= 500 && status <= 599);
      if (!retryable || attempt === delays.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
  throw lastError;
}
