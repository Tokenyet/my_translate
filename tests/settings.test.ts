import { describe, expect, it } from 'vitest';
import { normalizeBaseUrl, normalizeSyncState, normalizeTargetLanguage, shouldAutoTranslate } from '../src/shared/settings';

describe('settings normalization', () => {
  it('clamps concurrency and icon position', () => {
    const state = normalizeSyncState({ translation: { targetLanguage: 'Japanese', displayMode: 'replace', concurrency: 99 }, iconPosition: { side: 'left', topRatio: -2 } });
    expect(state.translation.concurrency).toBe(8);
    expect(state.iconPosition).toEqual({ side: 'left', topRatio: 0.1 });
  });
  it('uses the built-in translator and a BCP 47 target by default', () => {
    const state = normalizeSyncState({});
    expect(state.provider.type).toBe('builtin');
    expect(state.translation.targetLanguage).toBe('zh-Hant');
  });
  it('migrates legacy language names to BCP 47 tags', () => {
    expect(normalizeTargetLanguage('Traditional Chinese (Taiwan)')).toBe('zh-Hant');
    expect(normalizeTargetLanguage('Japanese')).toBe('ja');
    expect(normalizeTargetLanguage('not a language tag!')).toBe('zh-Hant');
  });
  it('normalizes endpoint trailing slash and rejects non-http protocols', () => {
    expect(normalizeBaseUrl('https://example.com/v1/')).toBe('https://example.com/v1');
    expect(normalizeBaseUrl('file:///secret')).toBe('https://api.openai.com/v1');
  });
  it('matches auto-translate rules by exact hostname only', () => {
    const state = normalizeSyncState({ domainRules: { 'docs.example.com': { hostname: 'docs.example.com', alwaysTranslate: true } } });
    expect(shouldAutoTranslate(state, 'docs.example.com')).toBe(true);
    expect(shouldAutoTranslate(state, 'www.example.com')).toBe(false);
    expect(shouldAutoTranslate(state, 'example.com')).toBe(false);
  });
  it('migrates old styles to automatic colors and preserves custom mode', () => {
    expect(normalizeSyncState({ style: { bold: false } }).style.colorMode).toBe('auto');
    expect(normalizeSyncState({ style: { colorMode: 'custom' } }).style.colorMode).toBe('custom');
  });
});
