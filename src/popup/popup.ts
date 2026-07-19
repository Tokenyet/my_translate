import { BUILTIN_TRANSLATION_LANGUAGES, languageDisplayName } from '../shared/languages';
import { loadSecret, loadSyncState, saveSyncState } from '../shared/settings';
import type { DisplayMode, ProviderType, RuntimeMessage, SyncState } from '../shared/types';

const toggleButton = document.querySelector<HTMLButtonElement>('#toggle')!;
const providerType = document.querySelector<HTMLSelectElement>('#providerType')!;
const targetLanguage = document.querySelector<HTMLSelectElement>('#targetLanguage')!;
const displayMode = document.querySelector<HTMLSelectElement>('#displayMode')!;
const alwaysTranslate = document.querySelector<HTMLInputElement>('#alwaysTranslate')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const hostname = document.querySelector<HTMLParagraphElement>('#hostname')!;
const saveIndicator = document.querySelector<HTMLSpanElement>('#saveIndicator')!;
let currentHostname = '';
let state: SyncState;

localize();
populateTargetLanguages();
void initialize();

toggleButton.addEventListener('click', async () => {
  await sendToActive({ type: 'TOGGLE_TRANSLATION' });
  await refresh();
});
providerType.addEventListener('change', () => void saveQuickSettings(true));
targetLanguage.addEventListener('change', () => void saveQuickSettings());
displayMode.addEventListener('change', () => void saveQuickSettings());
alwaysTranslate.addEventListener('change', async () => {
  if (!currentHostname) return;
  await sendToActive({ type: 'SET_DOMAIN_RULE', hostname: currentHostname, enabled: alwaysTranslate.checked });
  state = await loadSyncState();
  await refresh();
});
document.querySelector('#options')!.addEventListener('click', () => chrome.runtime.openOptionsPage());

async function initialize(): Promise<void> {
  state = await loadSyncState();
  const secret = await loadSecret();
  populateProviders(secret.apiKey.length > 0);
  targetLanguage.value = state.translation.targetLanguage;
  displayMode.value = state.translation.displayMode;
  await refresh();
}

async function saveQuickSettings(requestPermission = false): Promise<void> {
  const nextProvider = providerType.value as ProviderType;
  if (requestPermission && nextProvider !== 'builtin' && !(await ensureEndpointPermission(state.provider.baseUrl))) {
    providerType.value = state.provider.type;
    showSaveIndicator(chrome.i18n.getMessage('permissionDenied'), true);
    return;
  }
  const latest = await loadSyncState();
  latest.provider.type = nextProvider;
  latest.translation.targetLanguage = targetLanguage.value;
  latest.translation.displayMode = displayMode.value as DisplayMode;
  await saveSyncState(latest);
  state = latest;
  await broadcastSettingsChanged();
  showSaveIndicator(chrome.i18n.getMessage('saved'));
  await refresh();
}

async function refresh(): Promise<void> {
  try {
    const page = await sendToActive({ type: 'GET_PAGE_STATE' }) as any;
    currentHostname = page.hostname;
    hostname.textContent = currentHostname;
    toggleButton.textContent = chrome.i18n.getMessage(page.enabled ? 'restorePage' : 'translatePage');
    displayMode.value = page.displayMode;
    alwaysTranslate.checked = page.alwaysTranslate;
    status.textContent = page.status === 'partial-error'
      ? `${chrome.i18n.getMessage('partialFailure', [String(page.failures)])}${page.lastError ? `：${page.lastError}` : ''}`
      : page.status === 'needs-action' ? page.lastError || chrome.i18n.getMessage('builtInNeedsAction') : '';
    status.className = page.status === 'partial-error' || page.status === 'needs-action' ? 'status error' : 'status';
    setPageControlsEnabled(true);
  } catch {
    status.textContent = chrome.i18n.getMessage('unsupportedPage');
    status.className = 'status error';
    setPageControlsEnabled(false);
  }
}

async function getActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  return (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
}

async function sendToActive(message: RuntimeMessage): Promise<unknown> {
  const tab = await getActiveTab();
  if (!tab?.id) throw new Error('No active tab');
  return chrome.tabs.sendMessage(tab.id, message);
}

function setPageControlsEnabled(enabled: boolean): void {
  toggleButton.disabled = !enabled; alwaysTranslate.disabled = !enabled;
}

function localize(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    const key = element.dataset.i18n!;
    const message = chrome.i18n.getMessage(key);
    if (message) element.textContent = message;
  });
}

function populateTargetLanguages(): void {
  const languages = [...BUILTIN_TRANSLATION_LANGUAGES].sort((a, b) => languageDisplayName(a).localeCompare(languageDisplayName(b)));
  for (const language of languages) targetLanguage.add(new Option(`${languageDisplayName(language)} (${language})`, language));
}

function populateProviders(hasApiKey: boolean): void {
  providerType.replaceChildren();
  const builtInAvailable = typeof Translator !== 'undefined';
  const builtInLabel = `${chrome.i18n.getMessage('providerBuiltinShort')}${builtInAvailable ? '' : ` (${chrome.i18n.getMessage('unavailableShort')})`}`;
  const builtInOption = new Option(builtInLabel, 'builtin');
  builtInOption.disabled = !builtInAvailable;
  providerType.add(builtInOption);
  if (hasApiKey) {
    const remoteType = state.provider.type === 'openai' || state.provider.type === 'compatible'
      ? state.provider.type
      : state.provider.baseUrl.includes('api.openai.com') ? 'openai' : 'compatible';
    providerType.add(new Option(remoteType === 'openai' ? 'OpenAI' : 'OpenAI-compatible', remoteType));
  }
  providerType.value = state.provider.type;
}

async function broadcastSettingsChanged(): Promise<void> {
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(tabs.filter((tab) => tab.id).map((tab) => chrome.tabs.sendMessage(tab.id!, { type: 'SETTINGS_CHANGED' } satisfies RuntimeMessage)));
}

async function ensureEndpointPermission(baseUrl: string): Promise<boolean> {
  try {
    const url = new URL(baseUrl);
    const origins = [`${url.protocol}//${url.host}/*`];
    return await chrome.permissions.contains({ origins }) || await chrome.permissions.request({ origins });
  } catch {
    return false;
  }
}

function showSaveIndicator(message: string, error = false): void {
  saveIndicator.textContent = message;
  saveIndicator.classList.toggle('error', error);
  window.setTimeout(() => { saveIndicator.textContent = ''; saveIndicator.classList.remove('error'); }, 1600);
}
