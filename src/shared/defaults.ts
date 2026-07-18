import type { SyncState } from './types';

export const PROMPT_VERSION = 'v2-context-items';

export const DEFAULT_SYNC_STATE: SyncState = {
  provider: {
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4.1-mini',
  },
  translation: {
    targetLanguage: 'Traditional Chinese (Taiwan)',
    displayMode: 'bilingual',
    concurrency: 4,
  },
  style: {
    colorMode: 'auto',
    bold: false,
    underline: false,
    textColor: '#1769aa',
    backgroundColor: '#eef7ff',
    borderStyle: 'none',
  },
  domainRules: {},
  iconPosition: { side: 'right', topRatio: 0.55 },
};
