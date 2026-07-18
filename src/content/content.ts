import { loadSyncState, saveSyncState, shouldAutoTranslate } from '../shared/settings';
import type { PageStatus, RuntimeMessage, SyncState, TranslationResult } from '../shared/types';
import { collectTextUnits, chunkUnits, type TextUnit } from './dom';
import { FloatingIcon } from './floatingIcon';
import { TranslationRenderer } from './renderer';
import { getSiteRule } from './siteRules';

let state: SyncState;
let enabled = false;
let status: PageStatus = 'idle';
let failures = 0;
let observer: MutationObserver | undefined;
let scanTimer: number | undefined;
const renderer = new TranslationRenderer();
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
  if (message.type === 'GET_PAGE_STATE') return { enabled, status, failures, hostname: location.hostname, displayMode: state.translation.displayMode, alwaysTranslate: Boolean(state.domainRules[location.hostname]?.alwaysTranslate) };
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
    state = await loadSyncState(); if (enabled) { stop(); await start(); } return { ok: true };
  }
  return { ok: false };
}

async function toggle(): Promise<unknown> { return enabled ? stop() : start(); }

async function start(): Promise<{ ok: boolean }> {
  if (enabled) return { ok: true };
  enabled = true; failures = 0; setStatus('loading');
  await translateUnits(unitsForCurrentMode());
  if (!enabled) return { ok: true };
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
  renderer.restoreAll(); failures = 0; setStatus('idle');
  return { ok: true };
}

async function translateUnits(units: TextUnit[]): Promise<void> {
  if (!units.length) return;
  await Promise.all(chunkUnits(units).map((chunk) => translateChunk(chunk)));
  setStatus(failures ? 'partial-error' : 'active');
}

async function translateChunk(chunk: TextUnit[]): Promise<void> {
    if (!enabled) return;
    chunk.forEach((unit) => { unit.element.dataset.myTranslateProcessed = 'pending'; });
    try {
      const requestId = crypto.randomUUID();
      const response = await chrome.runtime.sendMessage({ type: 'TRANSLATE_BATCH', requestId, targetLanguage: state.translation.targetLanguage, items: chunk.map(({ id, text }) => ({ id, text })) }) as TranslationResult;
      const byId = new Map(response.results.map((result) => [result.id, result]));
      for (const unit of chunk) {
        const result = byId.get(unit.id);
        if (result?.ok && result.translatedText) renderer.render(unit, result.translatedText, state.translation.displayMode, state.style);
        else { failures += 1; delete unit.element.dataset.myTranslateProcessed; }
      }
    } catch {
      failures += chunk.length;
      chunk.forEach((unit) => { delete unit.element.dataset.myTranslateProcessed; });
    }
}

function setStatus(next: PageStatus): void { status = next; icon?.setStatus(next, failures); }

function unitsForCurrentMode(): TextUnit[] {
  return collectTextUnits(document.body, getSiteRule(location.hostname));
}

async function updateIconPosition(position: SyncState['iconPosition']): Promise<void> {
  state.iconPosition = position; await saveSyncState(state);
}
