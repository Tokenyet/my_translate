import { DEFAULT_SYNC_STATE } from './defaults';
import type { ProviderSecretConfig, SyncState } from './types';

export const SYNC_STATE_KEY = 'syncState';
export const SECRET_KEY = 'providerSecret';
export const CACHE_KEY = 'translationCache';

export function normalizeSyncState(input: unknown): SyncState {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<SyncState>;
  const provider = raw.provider ?? DEFAULT_SYNC_STATE.provider;
  const translation = raw.translation ?? DEFAULT_SYNC_STATE.translation;
  const style = raw.style ?? DEFAULT_SYNC_STATE.style;
  const position = raw.iconPosition ?? DEFAULT_SYNC_STATE.iconPosition;
  return {
    provider: {
      type: provider.type === 'compatible' || provider.type === 'openai' ? provider.type : 'builtin',
      baseUrl: normalizeBaseUrl(provider.baseUrl),
      model: provider.model?.trim() || DEFAULT_SYNC_STATE.provider.model,
    },
    translation: {
      targetLanguage: normalizeTargetLanguage(translation.targetLanguage),
      displayMode: translation.displayMode === 'replace' ? 'replace' : 'bilingual',
      concurrency: Math.min(8, Math.max(1, Number(translation.concurrency) || 4)),
    },
    style: {
      colorMode: style.colorMode === 'custom' ? 'custom' : 'auto',
      bold: Boolean(style.bold),
      underline: Boolean(style.underline),
      textColor: validColor(style.textColor, DEFAULT_SYNC_STATE.style.textColor),
      backgroundColor: validColor(style.backgroundColor, DEFAULT_SYNC_STATE.style.backgroundColor),
      borderStyle: style.borderStyle === 'solid' || style.borderStyle === 'dashed' ? style.borderStyle : 'none',
    },
    domainRules: raw.domainRules && typeof raw.domainRules === 'object' ? raw.domainRules : {},
    iconPosition: {
      side: position.side === 'left' ? 'left' : 'right',
      topRatio: Math.min(0.9, Math.max(0.1, Number(position.topRatio) || 0.55)),
    },
  };
}

export function normalizeTargetLanguage(value: string | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) return DEFAULT_SYNC_STATE.translation.targetLanguage;
  const legacyNames: Record<string, string> = {
    'Traditional Chinese (Taiwan)': 'zh-Hant',
    'Traditional Chinese': 'zh-Hant',
    'Simplified Chinese': 'zh',
    English: 'en',
    Japanese: 'ja',
    Korean: 'ko',
  };
  if (legacyNames[trimmed]) return legacyNames[trimmed];
  try {
    return Intl.getCanonicalLocales(trimmed)[0] || DEFAULT_SYNC_STATE.translation.targetLanguage;
  } catch {
    return DEFAULT_SYNC_STATE.translation.targetLanguage;
  }
}

function validColor(value: string | undefined, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

export function normalizeBaseUrl(value: string | undefined): string {
  const fallback = DEFAULT_SYNC_STATE.provider.baseUrl;
  try {
    const parsed = new URL(value || fallback);
    if (!['https:', 'http:'].includes(parsed.protocol)) return fallback;
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return fallback;
  }
}

export async function loadSyncState(): Promise<SyncState> {
  const stored = await chrome.storage.sync.get(SYNC_STATE_KEY);
  return normalizeSyncState(stored[SYNC_STATE_KEY]);
}

export async function saveSyncState(state: SyncState): Promise<void> {
  await chrome.storage.sync.set({ [SYNC_STATE_KEY]: normalizeSyncState(state) });
}

export async function loadSecret(): Promise<ProviderSecretConfig> {
  const stored = await chrome.storage.local.get(SECRET_KEY);
  const value = stored[SECRET_KEY] as Partial<ProviderSecretConfig> | undefined;
  return { apiKey: value?.apiKey?.trim() || '' };
}

export async function saveSecret(secret: ProviderSecretConfig): Promise<void> {
  await chrome.storage.local.set({ [SECRET_KEY]: { apiKey: secret.apiKey.trim() } });
}

export function shouldAutoTranslate(state: SyncState, hostname: string): boolean {
  return state.domainRules[hostname]?.alwaysTranslate === true;
}
