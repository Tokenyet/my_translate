import { loadSyncState, saveSyncState, shouldAutoTranslate } from '../shared/settings';
import { loadCache, makeCacheKey, saveCache } from '../shared/cache';
import type { PageStatus, RuntimeMessage, SyncState, TranslationItemResult, TranslationResult } from '../shared/types';
import { BuiltInTranslator } from './builtinTranslator';
import { collectTextUnits, chunkUnits, type TextUnit } from './dom';
import { FloatingIcon } from './floatingIcon';
import { TranslationRenderer } from './renderer';
import { getSiteRule } from './siteRules';

let state: SyncState;
let enabled = false;
let status: PageStatus = 'idle';
let failures = 0;
let processed = 0;
let lastError = '';
let observer: MutationObserver | undefined;
let scanTimer: number | undefined;
const renderer = new TranslationRenderer();
const skippedElements = new Set<Element>();
let builtInTranslator = new BuiltInTranslator();
let icon: FloatingIcon;

void initialize();

async function initialize(): Promise<void> {
  state = await loadSyncState();
  icon = new FloatingIcon(state.iconPosition, () => void toggle(), (position) => void updateIconPosition(position));
  icon.setStatus('idle');
  chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
    handleMessage(message).then(sendResponse).catch((error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }));
    return true;
  });
  if (shouldAutoTranslate(state, location.hostname)) await start();
}

async function handleMessage(message: RuntimeMessage): Promise<unknown> {
  if (message.type === 'TOGGLE_TRANSLATION') return toggle();
  if (message.type === 'SET_PAGE_ENABLED') return message.enabled ? start() : stop();
  if (message.type === 'GET_PAGE_STATE') return { enabled, status, failures, lastError, hostname: location.hostname, displayMode: state.translation.displayMode, alwaysTranslate: Boolean(state.domainRules[location.hostname]?.alwaysTranslate) };
  if (message.type === 'SET_DISPLAY_MODE') {
    state.translation.displayMode = message.mode; await saveSyncState(state);
    if (enabled) { stop(); await start(); }
    return { ok: true };
  }
  if (message.type === 'SET_DOMAIN_RULE') {
    state.domainRules[message.hostname] = { hostname: message.hostname, alwaysTranslate: message.enabled };
    await saveSyncState(state); return { ok: true };
  }
  if (message.type === 'SETTINGS_CHANGED') {
    const previousProvider = state.provider.type;
    const previousTarget = state.translation.targetLanguage;
    state = await loadSyncState();
    if (previousProvider !== state.provider.type || previousTarget !== state.translation.targetLanguage) {
      builtInTranslator.destroy(); builtInTranslator = new BuiltInTranslator();
    }
    if (enabled) { stop(); await start(); } return { ok: true };
  }
  return { ok: false };
}

async function toggle(): Promise<unknown> { return enabled ? stop() : start(); }

async function start(): Promise<{ ok: boolean }> {
  if (enabled) return { ok: true };
  enabled = true; failures = 0; processed = 0; lastError = ''; setStatus('loading');
  await translateUnits(unitsForCurrentMode());
  if (!enabled) return { ok: true };
  if (!processed && failures) {
    enabled = false; setStatus('needs-action'); return { ok: false };
  }
  observer = new MutationObserver(() => {
    window.clearTimeout(scanTimer);
    scanTimer = window.setTimeout(() => { if (enabled) void translateUnits(unitsForCurrentMode()); }, 350);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  setStatus(failures ? 'partial-error' : 'active');
  return { ok: true };
}

function stop(): { ok: boolean } {
  enabled = false; observer?.disconnect(); observer = undefined; window.clearTimeout(scanTimer);
  renderer.restoreAll();
  for (const element of skippedElements) delete (element as HTMLElement).dataset.myTranslateProcessed;
  skippedElements.clear(); failures = 0; processed = 0; lastError = ''; setStatus('idle');
  return { ok: true };
}

async function translateUnits(units: TextUnit[]): Promise<void> {
  if (!units.length) return;
  const chunks = chunkUnits(units);
  if (state.provider.type === 'builtin') {
    for (const chunk of chunks) await translateChunk(chunk);
  } else {
    await Promise.all(chunks.map((chunk) => translateChunk(chunk)));
  }
  setStatus(failures ? 'partial-error' : 'active');
}

async function translateChunk(chunk: TextUnit[]): Promise<void> {
    if (!enabled) return;
    chunk.forEach((unit) => { unit.element.dataset.myTranslateProcessed = 'pending'; });
    try {
      const results = state.provider.type === 'builtin'
        ? await translateBuiltInChunk(chunk)
        : (await translateRemoteChunk(chunk)).results;
      const byId = new Map(results.map((result) => [result.id, result]));
      for (const unit of chunk) {
        const result = byId.get(unit.id);
        if (result?.ok && result.skipped) {
          unit.elements.forEach((element) => { element.dataset.myTranslateProcessed = 'true'; skippedElements.add(element); });
          processed += 1;
        } else if (result?.ok && result.translatedText) {
          renderer.render(unit, result.translatedText, state.translation.displayMode, state.style); processed += 1;
        } else {
          failures += 1; lastError ||= localizeError(result?.error); delete unit.element.dataset.myTranslateProcessed;
        }
      }
    } catch (error) {
      lastError ||= error instanceof Error ? error.message : String(error);
      failures += chunk.length;
      chunk.forEach((unit) => { delete unit.element.dataset.myTranslateProcessed; });
    }
}

async function translateRemoteChunk(chunk: TextUnit[]): Promise<TranslationResult> {
  const requestId = crypto.randomUUID();
  return chrome.runtime.sendMessage({ type: 'TRANSLATE_BATCH', requestId, targetLanguage: state.translation.targetLanguage, items: chunk.map(({ id, text }) => ({ id, text })) }) as Promise<TranslationResult>;
}

async function translateBuiltInChunk(chunk: TextUnit[]): Promise<TranslationItemResult[]> {
  const cache = await loadCache();
  const results: TranslationItemResult[] = [];
  const misses: Array<{ item: { id: string; text: string }; key: string }> = [];
  for (const { id, text } of chunk) {
    const key = await makeCacheKey(text, state.translation.targetLanguage, state.provider);
    if (cache[key]) results.push({ id, ok: true, translatedText: cache[key].text });
    else misses.push({ item: { id, text }, key });
  }
  if (misses.length) {
    const fresh = await builtInTranslator.translate(
      misses.map(({ item }) => item),
      state.translation.targetLanguage,
      document.documentElement.lang,
      ({ stage }) => setStatus(stage === 'downloading' ? 'downloading' : 'loading'),
    );
    for (const result of fresh) {
      results.push(result);
      const match = misses.find(({ item }) => item.id === result.id);
      if (result.ok && result.translatedText && match) cache[match.key] = { text: result.translatedText, savedAt: Date.now() };
    }
    await saveCache(cache);
  }
  return results;
}

function localizeError(error: string | undefined): string {
  if (!error) return chrome.i18n.getMessage('translationFailed');
  return chrome.i18n.getMessage(error) || error;
}

function setStatus(next: PageStatus): void { status = next; icon?.setStatus(next, failures); }

function unitsForCurrentMode(): TextUnit[] {
  return collectTextUnits(document.body, getSiteRule(location.hostname));
}

async function updateIconPosition(position: SyncState['iconPosition']): Promise<void> {
  state.iconPosition = position; await saveSyncState(state);
}
