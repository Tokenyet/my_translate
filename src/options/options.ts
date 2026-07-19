import { CACHE_KEY } from '../shared/settings';
import { DEFAULT_SYNC_STATE } from '../shared/defaults';
import { loadSecret, loadSyncState, saveSecret, saveSyncState } from '../shared/settings';
import type { BorderStyle, ColorMode, DisplayMode, ProviderType, RuntimeMessage, SyncState } from '../shared/types';
import { applyStyle } from '../content/renderer';
import { BUILTIN_TRANSLATION_LANGUAGES, languageDisplayName } from '../shared/languages';
import { BuiltInTranslator } from '../content/builtinTranslator';

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const form = $('#settingsForm') as HTMLFormElement;
let state: SyncState;
let savedModel = '';

localize();
populateTargetLanguages();
void load();

form.addEventListener('submit', async (event) => { event.preventDefault(); await save(); });
$('#showKey').addEventListener('click', () => {
  const input = $('#apiKey') as HTMLInputElement;
  input.type = input.type === 'password' ? 'text' : 'password';
  $('#showKey').textContent = chrome.i18n.getMessage(input.type === 'password' ? 'show' : 'hide');
});
$('#providerType').addEventListener('change', updateProviderVisibility);
$('#testConnection').addEventListener('click', async () => {
  const status = $('#connectionStatus'); status.textContent = chrome.i18n.getMessage('testing'); status.className = 'status';
  try {
    if ((($('#providerType') as HTMLSelectElement).value as ProviderType) === 'builtin') {
      const translator = new BuiltInTranslator();
      const [result] = await translator.translate(
        [{ id: 'test', text: 'Hello' }],
        ($('#targetLanguage') as HTMLSelectElement).value,
        'en',
        ({ stage, percent }) => {
          status.textContent = stage === 'downloading'
            ? chrome.i18n.getMessage('downloadingLanguageModel', [String(percent ?? 0)])
            : chrome.i18n.getMessage('testing');
        },
      );
      translator.destroy();
      if (!result.ok || !result.translatedText) throw new Error(chrome.i18n.getMessage(result.error || 'builtInFailed'));
      await save(false);
      status.textContent = `${chrome.i18n.getMessage('builtInReady')}: ${result.translatedText}`; status.className = 'status success';
      return;
    }
    await save(false);
    const result = await chrome.runtime.sendMessage({ type: 'TEST_CONNECTION' } satisfies RuntimeMessage);
    if (!result?.ok) throw new Error(result?.error || 'Connection failed');
    status.textContent = `${chrome.i18n.getMessage('connectionSuccess')}: ${result.translatedText}`; status.className = 'status success';
  } catch (error) { status.textContent = error instanceof Error ? error.message : String(error); status.className = 'status error'; }
});
$('#refreshModels').addEventListener('click', () => void refreshModels(true));
$('#model').addEventListener('change', updateCustomModelVisibility);
$('#clearCache').addEventListener('click', async () => { await chrome.storage.local.remove(CACHE_KEY); await chrome.runtime.sendMessage({ type: 'CLEAR_CACHE' } satisfies RuntimeMessage); await updateCacheStats(); });
$('#resetStyle').addEventListener('click', () => { state.style = structuredClone(DEFAULT_SYNC_STATE.style); fillStyle(); updatePreview(); });
$('#resetAll').addEventListener('click', async () => {
  if (!confirm(chrome.i18n.getMessage('resetConfirm'))) return;
  await chrome.storage.sync.clear(); await chrome.storage.local.clear(); await chrome.runtime.sendMessage({ type: 'CLEAR_CACHE' } satisfies RuntimeMessage); await load();
});
['colorMode', 'bold', 'underline', 'textColor', 'backgroundColor', 'borderStyle'].forEach((id) => $(`#${id}`).addEventListener('input', updatePreview));

async function load(): Promise<void> {
  state = await loadSyncState();
  const secret = await loadSecret();
  ($('#providerType') as HTMLSelectElement).value = state.provider.type;
  ($('#baseUrl') as HTMLInputElement).value = state.provider.baseUrl;
  savedModel = state.provider.model;
  populateModels([], savedModel);
  ($('#apiKey') as HTMLInputElement).value = secret.apiKey;
  ($('#targetLanguage') as HTMLInputElement).value = state.translation.targetLanguage;
  ($('#displayMode') as HTMLSelectElement).value = state.translation.displayMode;
  ($('#concurrency') as HTMLInputElement).value = String(state.translation.concurrency);
  fillStyle(); updatePreview(); updateProviderVisibility(); await updateCacheStats();
  if (secret.apiKey && state.provider.type !== 'builtin') await refreshModels(false);
}

async function save(showStatus = true): Promise<void> {
  const baseUrl = ($('#baseUrl') as HTMLInputElement).value.trim();
  const providerType = ($('#providerType') as HTMLSelectElement).value as ProviderType;
  if (providerType !== 'builtin') await requestEndpointPermission(baseUrl);
  state.provider = { type: providerType, baseUrl, model: selectedModel() };
  state.translation = { targetLanguage: ($('#targetLanguage') as HTMLInputElement).value.trim(), displayMode: ($('#displayMode') as HTMLSelectElement).value as DisplayMode, concurrency: Number(($('#concurrency') as HTMLInputElement).value) };
  readStyle();
  await saveSyncState(state);
  await saveSecret({ apiKey: ($('#apiKey') as HTMLInputElement).value });
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(tabs.filter((tab) => tab.id).map((tab) => chrome.tabs.sendMessage(tab.id!, { type: 'SETTINGS_CHANGED' } satisfies RuntimeMessage)));
  if (showStatus) { const status = $('#saveStatus'); status.textContent = chrome.i18n.getMessage('saved'); status.className = 'status success'; setTimeout(() => { status.textContent = ''; }, 1800); }
}

async function requestEndpointPermission(baseUrl: string): Promise<void> {
  const url = new URL(baseUrl);
  const origin = `${url.protocol}//${url.host}/*`;
  if (!(await chrome.permissions.contains({ origins: [origin] })) && !(await chrome.permissions.request({ origins: [origin] }))) throw new Error(chrome.i18n.getMessage('permissionDenied'));
}

function fillStyle(): void {
  ($('#colorMode') as HTMLSelectElement).value = state.style.colorMode;
  ($('#bold') as HTMLInputElement).checked = state.style.bold;
  ($('#underline') as HTMLInputElement).checked = state.style.underline;
  ($('#textColor') as HTMLInputElement).value = state.style.textColor;
  ($('#backgroundColor') as HTMLInputElement).value = state.style.backgroundColor;
  ($('#borderStyle') as HTMLSelectElement).value = state.style.borderStyle;
}

function readStyle(): void {
  state.style = { colorMode: ($('#colorMode') as HTMLSelectElement).value as ColorMode, bold: ($('#bold') as HTMLInputElement).checked, underline: ($('#underline') as HTMLInputElement).checked, textColor: ($('#textColor') as HTMLInputElement).value, backgroundColor: ($('#backgroundColor') as HTMLInputElement).value, borderStyle: ($('#borderStyle') as HTMLSelectElement).value as BorderStyle };
}

function updatePreview(): void {
  readStyle();
  const custom = state.style.colorMode === 'custom';
  ($('#textColor') as HTMLInputElement).disabled = !custom;
  ($('#backgroundColor') as HTMLInputElement).disabled = !custom;
  const light = $('#previewLight').firstElementChild as HTMLElement;
  const dark = $('#previewDark').firstElementChild as HTMLElement;
  applyStyle(light, state.style, $('#previewLight'));
  applyStyle(dark, state.style, $('#previewDark'));
}

async function updateCacheStats(): Promise<void> {
  const result = await chrome.storage.local.get(CACHE_KEY);
  const cache = result[CACHE_KEY] && typeof result[CACHE_KEY] === 'object' ? result[CACHE_KEY] : {};
  const bytes = new Blob([JSON.stringify(cache)]).size;
  $('#cacheStats').textContent = chrome.i18n.getMessage('cacheStats', [String(Object.keys(cache).length), formatBytes(bytes)]);
}

function formatBytes(bytes: number): string { return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`; }

function localize(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => { const message = chrome.i18n.getMessage(element.dataset.i18n!); if (message) element.textContent = message; });
  document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]').forEach((element) => { const message = chrome.i18n.getMessage(element.dataset.i18nPlaceholder!); if (message) element.placeholder = message; });
}

async function refreshModels(showResult: boolean): Promise<void> {
  if ((($('#providerType') as HTMLSelectElement).value as ProviderType) === 'builtin') return;
  const button = $('#refreshModels') as HTMLButtonElement;
  const status = $('#connectionStatus');
  button.disabled = true;
  if (showResult) { status.textContent = chrome.i18n.getMessage('loadingModels'); status.className = 'status'; }
  try {
    await save(false);
    const result = await chrome.runtime.sendMessage({ type: 'LIST_MODELS' } satisfies RuntimeMessage);
    if (!result?.ok) throw new Error(result?.error || chrome.i18n.getMessage('modelLoadFailed'));
    populateModels(result.models, state.provider.model);
    savedModel = selectedModel();
    if (showResult) { status.textContent = chrome.i18n.getMessage('modelsLoaded', [String(result.models.length)]); status.className = 'status success'; }
  } catch (error) {
    populateModels([], savedModel || state.provider.model);
    if (showResult) { status.textContent = error instanceof Error ? error.message : String(error); status.className = 'status error'; }
  } finally { button.disabled = false; }
}

function updateProviderVisibility(): void {
  const builtin = ($('#providerType') as HTMLSelectElement).value === 'builtin';
  const remoteFields = $('#remoteProviderFields');
  remoteFields.classList.toggle('hidden', builtin);
  remoteFields.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input,select,button').forEach((control) => { control.disabled = builtin; });
  $('#concurrencyField').classList.toggle('hidden', builtin);
  ($('#concurrency') as HTMLInputElement).disabled = builtin;
  $('#providerHint').textContent = chrome.i18n.getMessage(builtin ? 'providerBuiltinHint' : 'providerRemoteHint');
  const testButton = $('#testConnection');
  testButton.textContent = chrome.i18n.getMessage(builtin ? 'prepareBuiltIn' : 'testConnection');
}

function populateTargetLanguages(): void {
  const select = $('#targetLanguage') as HTMLSelectElement;
  const languages = [...BUILTIN_TRANSLATION_LANGUAGES].sort((a, b) => languageDisplayName(a).localeCompare(languageDisplayName(b)));
  for (const language of languages) select.add(new Option(`${languageDisplayName(language)} (${language})`, language));
}

function populateModels(models: string[], current: string): void {
  const select = $('#model') as HTMLSelectElement;
  select.replaceChildren();
  const values = current && !models.includes(current) ? [current, ...models] : models;
  for (const model of values) select.add(new Option(model, model));
  select.add(new Option(chrome.i18n.getMessage('customModel'), '__custom__'));
  select.value = current && values.includes(current) ? current : '__custom__';
  const custom = $('#customModel') as HTMLInputElement;
  custom.value = current && !values.includes(current) ? current : '';
  updateCustomModelVisibility();
}

function updateCustomModelVisibility(): void {
  const custom = $('#customModel') as HTMLInputElement;
  const isCustom = ($('#model') as HTMLSelectElement).value === '__custom__';
  custom.classList.toggle('hidden', !isCustom);
  custom.required = isCustom;
}

function selectedModel(): string {
  const selected = ($('#model') as HTMLSelectElement).value;
  return (selected === '__custom__' ? ($('#customModel') as HTMLInputElement).value : selected).trim();
}
