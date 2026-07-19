import { PROMPT_VERSION } from './defaults';
import { CACHE_KEY } from './settings';
import type { ProviderPublicConfig } from './types';

export type TranslationCache = Record<string, { text: string; savedAt: number }>;

export async function makeCacheKey(
  text: string,
  targetLanguage: string,
  provider: ProviderPublicConfig,
): Promise<string> {
  const providerIdentity = provider.type === 'builtin' ? [provider.type] : [provider.type, provider.baseUrl, provider.model];
  const input = JSON.stringify([PROMPT_VERSION, text, 'auto', targetLanguage, ...providerIdentity]);
  const bytes = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function loadCache(): Promise<TranslationCache> {
  const result = await chrome.storage.local.get(CACHE_KEY);
  const cache = result[CACHE_KEY];
  return cache && typeof cache === 'object' ? (cache as TranslationCache) : {};
}

export async function saveCache(cache: TranslationCache): Promise<void> {
  const entries = Object.entries(cache);
  if (entries.length > 5000) {
    entries.sort((a, b) => b[1].savedAt - a[1].savedAt);
    cache = Object.fromEntries(entries.slice(0, 5000));
  }
  await chrome.storage.local.set({ [CACHE_KEY]: cache });
}
