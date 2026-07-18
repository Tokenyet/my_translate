import type { DisplayMode, RuntimeMessage } from '../shared/types';

const toggleButton = document.querySelector<HTMLButtonElement>('#toggle')!;
const displayMode = document.querySelector<HTMLSelectElement>('#displayMode')!;
const alwaysTranslate = document.querySelector<HTMLInputElement>('#alwaysTranslate')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const hostname = document.querySelector<HTMLParagraphElement>('#hostname')!;
let currentHostname = '';

localize();
void refresh();

toggleButton.addEventListener('click', async () => {
  await sendToActive({ type: 'TOGGLE_TRANSLATION' });
  await refresh();
});
displayMode.addEventListener('change', async () => {
  await sendToActive({ type: 'SET_DISPLAY_MODE', mode: displayMode.value as DisplayMode });
  await refresh();
});
alwaysTranslate.addEventListener('change', async () => {
  if (!currentHostname) return;
  await sendToActive({ type: 'SET_DOMAIN_RULE', hostname: currentHostname, enabled: alwaysTranslate.checked });
  await refresh();
});
document.querySelector('#options')!.addEventListener('click', () => chrome.runtime.openOptionsPage());

async function refresh(): Promise<void> {
  try {
    const page = await sendToActive({ type: 'GET_PAGE_STATE' }) as any;
    currentHostname = page.hostname;
    hostname.textContent = currentHostname;
    toggleButton.textContent = chrome.i18n.getMessage(page.enabled ? 'restorePage' : 'translatePage');
    displayMode.value = page.displayMode;
    alwaysTranslate.checked = page.alwaysTranslate;
    status.textContent = page.status === 'partial-error' ? chrome.i18n.getMessage('partialFailure', [String(page.failures)]) : '';
    setEnabled(true);
  } catch {
    status.textContent = chrome.i18n.getMessage('unsupportedPage');
    status.className = 'status error';
    setEnabled(false);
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

function setEnabled(enabled: boolean): void {
  toggleButton.disabled = !enabled; displayMode.disabled = !enabled; alwaysTranslate.disabled = !enabled;
}

function localize(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    const key = element.dataset.i18n!;
    const message = chrome.i18n.getMessage(key);
    if (message) element.textContent = message;
  });
}
