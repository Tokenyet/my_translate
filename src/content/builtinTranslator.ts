import type { TranslationItem, TranslationItemResult } from '../shared/types';

export type BuiltInProgress = { stage: 'downloading' | 'translating'; percent?: number };

type ProgressListener = (progress: BuiltInProgress) => void;

export class BuiltInTranslator {
  private detectorPromise: Promise<LanguageDetector> | undefined;
  private translatorPromises = new Map<string, Promise<Translator>>();
  private progressListeners = new Set<ProgressListener>();

  async translate(
    items: TranslationItem[],
    targetLanguage: string,
    sourceLanguageHint = '',
    onProgress?: ProgressListener,
  ): Promise<TranslationItemResult[]> {
    if (onProgress) this.progressListeners.add(onProgress);
    try {
      if (typeof Translator === 'undefined') {
        return failed(items, 'builtInUnavailable');
      }
      const sourceLanguage = await this.detectLanguage(items, sourceLanguageHint);
      if (sameLanguage(sourceLanguage, targetLanguage)) {
        return items.map((item) => ({ id: item.id, ok: true, skipped: true }));
      }
      const translator = await this.getTranslator(sourceLanguage, targetLanguage);
      this.notify({ stage: 'translating' });
      const results: TranslationItemResult[] = [];
      for (const item of items) {
        try {
          const translatedText = (await translator.translate(item.text)).trim();
          results.push(translatedText
            ? { id: item.id, ok: true, translatedText }
            : { id: item.id, ok: false, error: 'builtInFailed' });
        } catch (error) {
          results.push({ id: item.id, ok: false, error: builtInErrorCode(error) });
        }
      }
      return results;
    } catch (error) {
      return failed(items, builtInErrorCode(error));
    } finally {
      if (onProgress) this.progressListeners.delete(onProgress);
    }
  }

  destroy(): void {
    if (this.detectorPromise) void this.detectorPromise.then((detector) => detector.destroy()).catch(() => undefined);
    for (const translator of this.translatorPromises.values()) {
      void translator.then((instance) => instance.destroy()).catch(() => undefined);
    }
    this.detectorPromise = undefined;
    this.translatorPromises.clear();
  }

  private async detectLanguage(items: TranslationItem[], sourceLanguageHint: string): Promise<string> {
    const hint = normalizeSourceLanguage(sourceLanguageHint);
    if (typeof LanguageDetector === 'undefined') {
      if (hint) return hint;
      throw new DOMException('Language detection is unavailable.', 'NotSupportedError');
    }
    try {
      const detector = await this.getDetector();
      const sample = items.map((item) => item.text).join('\n').slice(0, 4000);
      const [result] = await detector.detect(sample);
      const detected = normalizeSourceLanguage(result?.detectedLanguage);
      if (detected && (Number(result?.confidence) >= 0.25 || !hint)) return detected;
      if (hint) return hint;
      if (detected) return detected;
    } catch (error) {
      if (hint && error instanceof DOMException && error.name === 'NotSupportedError') return hint;
      throw error;
    }
    throw new DOMException('The page language could not be detected.', 'NotSupportedError');
  }

  private getDetector(): Promise<LanguageDetector> {
    this.detectorPromise ??= this.createDetector().catch((error) => {
      this.detectorPromise = undefined;
      throw error;
    });
    return this.detectorPromise;
  }

  private async createDetector(): Promise<LanguageDetector> {
    const availability = await LanguageDetector.availability();
    if (availability === 'unavailable') throw new DOMException('Language detection is unavailable.', 'NotSupportedError');
    return LanguageDetector.create({ monitor: (monitor) => this.monitorDownloads(monitor) });
  }

  private getTranslator(sourceLanguage: string, targetLanguage: string): Promise<Translator> {
    const key = `${sourceLanguage}->${targetLanguage}`;
    let promise = this.translatorPromises.get(key);
    if (!promise) {
      promise = this.createTranslator(sourceLanguage, targetLanguage).catch((error) => {
        this.translatorPromises.delete(key);
        throw error;
      });
      this.translatorPromises.set(key, promise);
    }
    return promise;
  }

  private async createTranslator(sourceLanguage: string, targetLanguage: string): Promise<Translator> {
    const options = { sourceLanguage, targetLanguage };
    const availability = await Translator.availability(options);
    if (availability === 'unavailable') throw new DOMException('This language pair is unavailable.', 'NotSupportedError');
    return Translator.create({ ...options, monitor: (monitor) => this.monitorDownloads(monitor) });
  }

  private monitorDownloads(monitor: CreateMonitor): void {
    monitor.addEventListener('downloadprogress', (event) => {
      this.notify({ stage: 'downloading', percent: Math.round(event.loaded * 100) });
    });
  }

  private notify(progress: BuiltInProgress): void {
    for (const listener of this.progressListeners) listener(progress);
  }
}

export function builtInErrorCode(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return 'builtInNeedsAction';
    if (error.name === 'NetworkError') return 'builtInDownloadFailed';
    if (error.name === 'NotSupportedError') return 'builtInUnavailable';
  }
  return 'builtInFailed';
}

function normalizeSourceLanguage(language: string | undefined): string {
  if (!language) return '';
  try {
    const canonical = Intl.getCanonicalLocales(language)[0];
    if (canonical.toLowerCase().startsWith('zh-hant')) return 'zh-Hant';
    return canonical.split('-')[0];
  } catch {
    return '';
  }
}

function sameLanguage(sourceLanguage: string, targetLanguage: string): boolean {
  return sourceLanguage.toLowerCase() === targetLanguage.toLowerCase();
}

function failed(items: TranslationItem[], error: string): TranslationItemResult[] {
  return items.map((item) => ({ id: item.id, ok: false, error }));
}
