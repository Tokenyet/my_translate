const supportedLanguages = new Set(['en', 'zh-TW']);
const params = new URLSearchParams(window.location.search);
const requestedLanguage = params.get('lang');
const storedLanguage = window.localStorage.getItem('my-translate-site-language');
const browserLanguage = navigator.languages?.some((language) => language.toLowerCase().startsWith('zh')) ? 'zh-TW' : 'en';
const language = supportedLanguages.has(requestedLanguage)
  ? requestedLanguage
  : supportedLanguages.has(storedLanguage)
    ? storedLanguage
    : browserLanguage;

document.documentElement.lang = language;
window.localStorage.setItem('my-translate-site-language', language);

for (const panel of document.querySelectorAll('[data-lang-panel]')) {
  panel.hidden = panel.getAttribute('data-lang-panel') !== language;
}
for (const link of document.querySelectorAll('[data-language]')) {
  const active = link.getAttribute('data-language') === language;
  link.classList.toggle('active', active);
  if (active) link.setAttribute('aria-current', 'true');
}
