/* global chrome, document, LanguageDetector, Translator */
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer';

const extensionPath = resolve('dist');
const pagePort = 9469;
const downloadModels = process.argv.includes('--download');
const modelTimeout = Number(process.env.BUILTIN_MODEL_TIMEOUT_MS || 300000);
let browser;
let server;

try {
  server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end('<!doctype html><html lang="en"><head><title>On-device translation test</title></head><body><main><h1>On-device translation test</h1><p>This paragraph verifies that Chrome translates webpage text locally.</p><p>The extension should not require an API key.</p></main></body></html>');
  });
  await new Promise((resolvePromise) => server.listen(pagePort, '127.0.0.1', resolvePromise));

  browser = await puppeteer.launch({
    headless: false,
    pipe: true,
    enableExtensions: [extensionPath],
    protocolTimeout: 360000,
    userDataDir: resolve('artifacts/chrome-builtin-e2e-profile'),
    args: ['--no-first-run', '--disable-default-apps'],
  });
  const workerTarget = await browser.waitForTarget(
    (target) => target.type() === 'service_worker' && target.url().startsWith('chrome-extension://'),
    { timeout: 15000 },
  );
  const worker = await workerTarget.worker();
  const optionsUrl = await worker.evaluate(() => chrome.runtime.getURL('src/options/options.html'));

  const options = await browser.newPage();
  await options.goto(optionsUrl);
  await options.waitForFunction(() => document.querySelector('#targetLanguage')?.value === 'zh-Hant');
  const defaults = await options.evaluate(() => ({
    provider: document.querySelector('#providerType')?.value,
    target: document.querySelector('#targetLanguage')?.value,
    remoteHidden: document.querySelector('#remoteProviderFields')?.classList.contains('hidden'),
    apiKey: document.querySelector('#apiKey')?.value,
  }));
  assert(defaults.provider === 'builtin', `expected built-in default, got ${defaults.provider}`);
  assert(defaults.target === 'zh-Hant', `expected zh-Hant target, got ${defaults.target}`);
  assert(defaults.remoteHidden, 'remote provider fields were visible by default');
  assert(defaults.apiKey === '', 'default mode unexpectedly contained an API key');

  const capabilities = await options.evaluate(async () => ({
    languageDetector: typeof LanguageDetector !== 'undefined',
    translator: typeof Translator !== 'undefined',
    detectorAvailability: typeof LanguageDetector === 'undefined' ? 'unavailable' : await LanguageDetector.availability(),
    translatorAvailability: typeof Translator === 'undefined'
      ? 'unavailable'
      : await Translator.availability({ sourceLanguage: 'en', targetLanguage: 'zh-Hant' }),
  }));
  assert(capabilities.languageDetector, 'Chrome Language Detector API was missing');
  assert(capabilities.translator, 'Chrome Translator API was missing');
  const environmentUnavailable = capabilities.translatorAvailability === 'unavailable';

  if (!downloadModels) {
    console.log(JSON.stringify({
      browser: await browser.version(),
      provider: defaults.provider,
      targetLanguage: defaults.target,
      remoteFieldsHidden: defaults.remoteHidden,
      apiKeyRequired: false,
      ...capabilities,
      pageLanguageFallback: capabilities.detectorAvailability === 'unavailable',
      liveTranslationAttempted: false,
      skipped: environmentUnavailable,
      skipReason: environmentUnavailable ? 'Chrome for Testing did not expose downloadable on-device language models.' : undefined,
    }, null, 2));
  } else {
    assert(!environmentUnavailable, 'Chrome on-device language models were unavailable in this test environment');
    await options.click('#testConnection');
    await waitForConnectionResult(options, modelTimeout);
    const readiness = await options.$eval('#connectionStatus', (element) => element.textContent || '');

    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${pagePort}/`);
    await page.waitForSelector('[data-my-translate-root]');
    const point = await page.$eval('[data-my-translate-root]', (host) => {
      const rect = host.getBoundingClientRect();
      return { x: host.getAttribute('data-side') === 'left' ? rect.left + 8 : rect.right - 8, y: rect.top + rect.height / 2 };
    });
    await page.mouse.click(point.x, point.y);
    await page.waitForFunction(() => document.querySelectorAll('[data-my-translate-output]').length === 3, { timeout: 120000 });
    const outputs = await page.$$eval('[data-my-translate-output]', (nodes) => nodes.map((node) => node.textContent || ''));
    assert(outputs.every((text) => text && text !== 'On-device translation test'), `unexpected output: ${outputs}`);

    console.log(JSON.stringify({
      browser: await browser.version(),
      provider: defaults.provider,
      targetLanguage: defaults.target,
      remoteFieldsHidden: defaults.remoteHidden,
      apiKeyRequired: false,
      readiness,
      translatedUnits: outputs.length,
      outputs,
    }, null, 2));
  }
} finally {
  await browser?.close();
  if (server) await new Promise((resolvePromise) => server.close(resolvePromise));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForConnectionResult(page, timeout) {
  const startedAt = Date.now();
  let previous = '';
  while (Date.now() - startedAt < timeout) {
    const status = await page.$eval('#connectionStatus', (element) => ({
      text: element.textContent || '',
      className: element.className,
    }));
    if (status.text !== previous) {
      console.log(`Built-in translator status: ${status.text || '(empty)'}`);
      previous = status.text;
    }
    if (status.className.includes('error')) throw new Error(status.text || 'On-device translation failed');
    if (status.className.includes('success')) return;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 500));
  }
  throw new Error(`On-device translation did not become ready within ${timeout}ms. Last status: ${previous || '(empty)'}`);
}
