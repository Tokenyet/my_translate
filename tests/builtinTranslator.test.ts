import { afterEach, describe, expect, it, vi } from 'vitest';
import { BuiltInTranslator, builtInErrorCode } from '../src/content/builtinTranslator';

const builtInGlobals = globalThis as typeof globalThis & {
  LanguageDetector?: typeof LanguageDetector;
  Translator?: typeof Translator;
};
const originalDetector = builtInGlobals.LanguageDetector;
const originalTranslator = builtInGlobals.Translator;

afterEach(() => {
  Object.assign(globalThis, { LanguageDetector: originalDetector, Translator: originalTranslator });
  vi.restoreAllMocks();
});

describe('built-in translator', () => {
  it('detects one source language and translates every item independently', async () => {
    const detect = vi.fn().mockResolvedValue([{ detectedLanguage: 'en', confidence: 0.99 }]);
    const translate = vi.fn(async (text: string) => `譯：${text}`);
    installBuiltInMocks(detect, translate);
    const service = new BuiltInTranslator();
    const results = await service.translate([{ id: 'a', text: 'Hello' }, { id: 'b', text: 'World' }], 'zh-Hant');
    expect(detect).toHaveBeenCalledWith('Hello\nWorld');
    expect(results).toEqual([
      { id: 'a', ok: true, translatedText: '譯：Hello' },
      { id: 'b', ok: true, translatedText: '譯：World' },
    ]);
    expect(translate).toHaveBeenCalledTimes(2);
  });

  it('skips content already written in the target language', async () => {
    installBuiltInMocks(vi.fn().mockResolvedValue([{ detectedLanguage: 'ja', confidence: 0.95 }]), vi.fn());
    const results = await new BuiltInTranslator().translate([{ id: 'a', text: 'こんにちは' }], 'ja');
    expect(results).toEqual([{ id: 'a', ok: true, skipped: true }]);
  });

  it('reports unsupported browsers without throwing', async () => {
    Object.assign(globalThis, { LanguageDetector: undefined, Translator: undefined });
    await expect(new BuiltInTranslator().translate([{ id: 'a', text: 'Hello' }], 'zh-Hant'))
      .resolves.toEqual([{ id: 'a', ok: false, error: 'builtInUnavailable' }]);
  });

  it('uses the page language when the detector model is unavailable', async () => {
    const translate = vi.fn(async (text: string) => `譯：${text}`);
    class DetectorMock {
      static availability = vi.fn().mockResolvedValue('unavailable');
    }
    class TranslatorMock {
      static availability = vi.fn().mockResolvedValue('available');
      static create = vi.fn().mockResolvedValue({ translate, destroy: vi.fn() });
    }
    Object.assign(globalThis, { LanguageDetector: DetectorMock, Translator: TranslatorMock });
    await expect(new BuiltInTranslator().translate([{ id: 'a', text: 'Hello' }], 'zh-Hant', 'en-US'))
      .resolves.toEqual([{ id: 'a', ok: true, translatedText: '譯：Hello' }]);
  });

  it('classifies user activation and download failures', () => {
    expect(builtInErrorCode(new DOMException('', 'NotAllowedError'))).toBe('builtInNeedsAction');
    expect(builtInErrorCode(new DOMException('', 'NetworkError'))).toBe('builtInDownloadFailed');
  });

  it('retries session creation after a user-activation failure', async () => {
    const detect = vi.fn().mockResolvedValue([{ detectedLanguage: 'en', confidence: 0.99 }]);
    const translate = vi.fn(async (text: string) => `譯：${text}`);
    class DetectorMock {
      static availability = vi.fn().mockResolvedValue('available');
      static create = vi.fn()
        .mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
        .mockResolvedValue({ detect, destroy: vi.fn() });
    }
    class TranslatorMock {
      static availability = vi.fn().mockResolvedValue('available');
      static create = vi.fn().mockResolvedValue({ translate, destroy: vi.fn() });
    }
    Object.assign(globalThis, { LanguageDetector: DetectorMock, Translator: TranslatorMock });
    const service = new BuiltInTranslator();
    await expect(service.translate([{ id: 'a', text: 'Hello' }], 'zh-Hant'))
      .resolves.toEqual([{ id: 'a', ok: false, error: 'builtInNeedsAction' }]);
    await expect(service.translate([{ id: 'a', text: 'Hello' }], 'zh-Hant'))
      .resolves.toEqual([{ id: 'a', ok: true, translatedText: '譯：Hello' }]);
  });
});

function installBuiltInMocks(detect: ReturnType<typeof vi.fn>, translate: ReturnType<typeof vi.fn>): void {
  class DetectorMock {
    static availability = vi.fn().mockResolvedValue('available');
    static create = vi.fn().mockResolvedValue({ detect, destroy: vi.fn() });
  }
  class TranslatorMock {
    static availability = vi.fn().mockResolvedValue('available');
    static create = vi.fn().mockResolvedValue({ translate, destroy: vi.fn() });
  }
  Object.assign(globalThis, { LanguageDetector: DetectorMock, Translator: TranslatorMock });
}
