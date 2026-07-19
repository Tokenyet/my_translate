export type DisplayMode = 'replace' | 'bilingual';
export type BorderStyle = 'none' | 'solid' | 'dashed';
export type ColorMode = 'auto' | 'custom';
export type ProviderType = 'builtin' | 'openai' | 'compatible';

export interface ProviderPublicConfig {
  type: ProviderType;
  baseUrl: string;
  model: string;
}

export interface ProviderSecretConfig {
  apiKey: string;
}

export interface TranslationSettings {
  targetLanguage: string;
  displayMode: DisplayMode;
  concurrency: number;
}

export interface TranslationStyle {
  colorMode: ColorMode;
  bold: boolean;
  underline: boolean;
  textColor: string;
  backgroundColor: string;
  borderStyle: BorderStyle;
}

export interface DomainRule {
  hostname: string;
  alwaysTranslate: boolean;
}

export interface IconPosition {
  side: 'left' | 'right';
  topRatio: number;
}

export interface SyncState {
  provider: ProviderPublicConfig;
  translation: TranslationSettings;
  style: TranslationStyle;
  domainRules: Record<string, DomainRule>;
  iconPosition: IconPosition;
}

export interface TranslationItem {
  id: string;
  text: string;
}

export interface TranslationRequest {
  type: 'TRANSLATE_BATCH';
  requestId: string;
  items: TranslationItem[];
  targetLanguage: string;
}

export interface TranslationItemResult {
  id: string;
  ok: boolean;
  translatedText?: string;
  skipped?: boolean;
  error?: string;
}

export interface TranslationResult {
  type: 'TRANSLATE_RESULT';
  requestId: string;
  results: TranslationItemResult[];
}

export type PageStatus = 'idle' | 'loading' | 'downloading' | 'active' | 'partial-error' | 'needs-action';

export type RuntimeMessage =
  | TranslationRequest
  | { type: 'TOGGLE_TRANSLATION' }
  | { type: 'SET_PAGE_ENABLED'; enabled: boolean }
  | { type: 'GET_PAGE_STATE' }
  | { type: 'SET_DISPLAY_MODE'; mode: DisplayMode }
  | { type: 'SET_DOMAIN_RULE'; hostname: string; enabled: boolean }
  | { type: 'SET_ICON_POSITION'; position: IconPosition }
  | { type: 'SETTINGS_CHANGED' }
  | { type: 'CLEAR_CACHE' }
  | { type: 'LIST_MODELS' }
  | { type: 'TEST_CONNECTION' };
