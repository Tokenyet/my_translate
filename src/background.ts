import { loadCache, makeCacheKey, saveCache } from './shared/cache';
import { AsyncQueue } from './shared/queue';
import { loadSecret, loadSyncState } from './shared/settings';
import type { RuntimeMessage, TranslationItemResult, TranslationRequest, TranslationResult } from './shared/types';
import { listProviderModels, translateWithProvider, withRetry } from './background/provider';

const queue = new AsyncQueue(4);
let cachePromise: ReturnType<typeof loadCache> | undefined;

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') await chrome.runtime.openOptionsPage();
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type === 'TRANSLATE_BATCH') {
    handleTranslation(message).then(sendResponse).catch((error) => {
      sendResponse({ type: 'TRANSLATE_RESULT', requestId: message.requestId, results: message.items.map((item) => ({ id: item.id, ok: false, error: errorMessage(error) })) });
    });
    return true;
  }
  if (message.type === 'TEST_CONNECTION') {
    testConnection().then(sendResponse).catch((error) => sendResponse({ ok: false, error: errorMessage(error) }));
    return true;
  }
  if (message.type === 'LIST_MODELS') {
    listModels().then(sendResponse).catch((error) => sendResponse({ ok: false, error: errorMessage(error), models: [] }));
    return true;
  }
  if (message.type === 'CLEAR_CACHE') {
    cachePromise = Promise.resolve({});
    sendResponse({ ok: true });
    return false;
  }
  return false;
});

async function handleTranslation(request: TranslationRequest): Promise<TranslationResult> {
  const state = await loadSyncState();
  const secret = await loadSecret();
  queue.setConcurrency(state.translation.concurrency);
  return queue.run(async () => {
    cachePromise ??= loadCache();
    const cache = await cachePromise;
    const results: TranslationItemResult[] = [];
    const misses: Array<{ item: TranslationRequest['items'][number]; key: string }> = [];
    for (const item of request.items) {
      const key = await makeCacheKey(item.text, request.targetLanguage, state.provider);
      if (cache[key]) results.push({ id: item.id, ok: true, translatedText: cache[key].text });
      else misses.push({ item, key });
    }
    if (misses.length) {
      const fresh = await withRetry(() => translateWithProvider(misses.map(({ item }) => item), request.targetLanguage, state.provider, secret.apiKey));
      for (const result of fresh) {
        results.push(result);
        const match = misses.find(({ item }) => item.id === result.id);
        if (result.ok && result.translatedText && match) cache[match.key] = { text: result.translatedText, savedAt: Date.now() };
      }
      await saveCache(cache);
    }
    const byId = new Map(results.map((item) => [item.id, item]));
    return { type: 'TRANSLATE_RESULT', requestId: request.requestId, results: request.items.map((item) => byId.get(item.id) ?? { id: item.id, ok: false, error: 'No result' }) };
  });
}

async function testConnection(): Promise<{ ok: boolean; translatedText?: string }> {
  const state = await loadSyncState();
  const secret = await loadSecret();
  const [result] = await withRetry(() => translateWithProvider([{ id: 'test', text: 'Hello' }], state.translation.targetLanguage, state.provider, secret.apiKey), [400]);
  if (!result.ok) throw new Error(result.error);
  return { ok: true, translatedText: result.translatedText };
}

async function listModels(): Promise<{ ok: true; models: string[] }> {
  const state = await loadSyncState();
  const secret = await loadSecret();
  return { ok: true, models: await listProviderModels(state.provider, secret.apiKey) };
}

function errorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === 'TimeoutError') return 'The request timed out.';
  return error instanceof Error ? error.message : 'Unknown translation error.';
}
