export const BUILTIN_TRANSLATION_LANGUAGES = [
  'ar', 'bg', 'bn', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fr', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'kn',
  'ko', 'lt', 'mr', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sv', 'ta', 'te', 'th', 'tr', 'uk', 'vi', 'zh',
  'zh-Hant',
] as const;

export function languageDisplayName(language: string, locale = chrome.i18n.getUILanguage()): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(language) || language;
  } catch {
    return language;
  }
}
