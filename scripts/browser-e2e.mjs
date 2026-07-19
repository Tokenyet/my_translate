import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const browserPath = process.env.BROWSER_BIN || String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const extensionPath = resolve('dist');
const profilePath = await mkdtemp(join(tmpdir(), 'my-translate-e2e-'));
const pagePort = 9468;
let browser;
let server;
let browserError;
let browserStderr = '';

try {
  server = createServer((_request, response) => {
    const paragraphs = Array.from({ length: 42 }, (_, index) => `<p>English paragraph number ${index + 1} contains enough words for semantic translation grouping.</p>`).join('');
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(`<!doctype html><html><head><title>My Translate E2E</title></head><body style="background:#10181c;color:#d7dfe3"><main id="content"><h1 id="article-title">Original article title</h1><div id="metadata">3 days ago</div>${paragraphs}</main></body></html>`);
  });
  await new Promise((resolvePromise) => server.listen(pagePort, '127.0.0.1', resolvePromise));

  browser = spawn(browserPath, [
    `--user-data-dir=${profilePath}`,
    '--remote-debugging-pipe',
    '--no-first-run',
    '--disable-default-apps',
    `--disable-extensions-except=${extensionPath}`,
    `--load-extension=${extensionPath}`,
    `http://127.0.0.1:${pagePort}/`,
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  browser.once('error', (error) => { browserError = error; });
  browser.stderr.on('data', (chunk) => { browserStderr += chunk.toString(); });

  const browserCdp = connectCdpPipe(browser.stdio[3], browser.stdio[4]);
  try {
    await withTimeout(browserCdp.send('Browser.getVersion'), 10000, 'Edge CDP handshake');
  } catch (error) {
    throw new Error(`${error.message}\nBrowser exit: ${browser.exitCode}\nBrowser stderr: ${browserStderr.slice(-2000)}`);
  }
  let observedTargets = [];
  let initialTargets;
  try {
    initialTargets = await waitFor(async () => {
    if (browserError) throw browserError;
    if (browser.exitCode !== null) throw new Error(`browser exited ${browser.exitCode}`);
    const { targetInfos } = await browserCdp.send('Target.getTargets');
    observedTargets = targetInfos.map(({ type, url }) => ({ type, url }));
    const page = targetInfos.find((target) => target.type === 'page' && target.url.startsWith(`http://127.0.0.1:${pagePort}/`));
    const extensionPage = targetInfos.find((target) => target.type === 'page' && target.url.startsWith('chrome-extension://'));
    return page && extensionPage ? { page, extensionPage } : undefined;
    }, 15000, 'browser page and extension options page');
  } catch (error) {
    throw new Error(`${error.message}\nObserved targets: ${JSON.stringify(observedTargets)}\nBrowser stderr: ${browserStderr.slice(-2000)}`);
  }

  const extensionId = new URL(initialTargets.extensionPage.url).hostname;
  const extensionSession = await browserCdp.send('Target.attachToTarget', { targetId: initialTargets.extensionPage.targetId, flatten: true });
  const extensionPage = browserCdp.session(extensionSession.sessionId);
  await extensionPage.send('Runtime.enable');
  await waitFor(() => extensionPage.evaluate(`Boolean(document.querySelector('#targetLanguage')?.value)`), 5000, 'options initialization');
  await extensionPage.evaluate(`Promise.all([
    chrome.storage.local.set({ providerSecret: { apiKey: 'temporary-e2e-key' } }),
    chrome.storage.sync.set({ syncState: {
      provider: {type:'openai',baseUrl:'https://api.openai.com/v1',model:'gpt-4.1-mini'},
      translation: {targetLanguage:'zh-Hant',displayMode:'bilingual',concurrency:4}
    } })
  ]).then(async () => {
    chrome.permissions.contains=async () => true;
    document.querySelector('#apiKey').value='temporary-e2e-key';
    document.querySelector('#providerType').value='openai';
    document.querySelector('#providerType').dispatchEvent(new Event('change'));
    const tabs=await chrome.tabs.query({});
    await Promise.allSettled(tabs.filter(tab=>tab.id).map(tab=>chrome.tabs.sendMessage(tab.id,{type:'SETTINGS_CHANGED'})));
    return chrome.runtime.sendMessage({type:'CLEAR_CACHE'});
  })`, true);
  await waitFor(() => extensionPage.evaluate(`document.querySelector('#providerType').value === 'openai' && !document.querySelector('#refreshModels').disabled`), 5000, 'OpenAI test provider selection');

  const workerTarget = await waitFor(async () => {
    const { targetInfos } = await browserCdp.send('Target.getTargets');
    return targetInfos.find((target) => target.type === 'service_worker' && target.url.startsWith(`chrome-extension://${extensionId}/`));
  }, 10000, 'extension service worker');
  const pageSession = await browserCdp.send('Target.attachToTarget', { targetId: initialTargets.page.targetId, flatten: true });
  const workerSession = await browserCdp.send('Target.attachToTarget', { targetId: workerTarget.targetId, flatten: true });
  const page = browserCdp.session(pageSession.sessionId);
  const worker = browserCdp.session(workerSession.sessionId);
  await page.send('Runtime.enable');
  await worker.send('Runtime.enable');

  await worker.evaluate(`
    chrome.storage.local.set({ providerSecret: { apiKey: 'temporary-e2e-key' } });
    globalThis.__e2eStats = { active: 0, peak: 0, calls: 0, batchSizes: [], ids: [] };
    globalThis.fetch = async (_url, init) => {
      if (String(_url).endsWith('/models')) {
        return new Response(JSON.stringify({data: [{id:'gpt-5.6-sol'}, {id:'gpt-5.6-luna'}, {id:'gpt-realtime-2'}]}), {status: 200, headers: {'Content-Type':'application/json'}});
      }
      const stats = globalThis.__e2eStats;
      stats.active += 1; stats.calls += 1; stats.peak = Math.max(stats.peak, stats.active);
      await new Promise(resolve => setTimeout(resolve, 120));
      const body = JSON.parse(init.body);
      const items = JSON.parse(body.input).items;
      stats.batchSizes.push(items.length);
      stats.ids.push(...items.map(item => item.id));
      stats.active -= 1;
      const text = JSON.stringify({ translations: items.map(item => ({ id: item.id, text: '譯：' + item.text })) });
      return new Response(JSON.stringify({ output: [{ content: [{ type: 'output_text', text }] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
  `);

  await extensionPage.evaluate(`document.querySelector('#refreshModels').click()`, false, true);
  try {
  await waitFor(() => extensionPage.evaluate(`Array.from(document.querySelector('#model').options).some(option => option.value === 'gpt-5.6-luna')`), 5000, 'model dropdown refresh');
  } catch (error) {
    const modelDebug = await extensionPage.evaluate(`({options:Array.from(document.querySelector('#model')?.options||[]).map(option=>option.value),status:document.querySelector('#connectionStatus')?.textContent,keyLength:document.querySelector('#apiKey')?.value.length})`);
    throw new Error(`${error.message}: ${JSON.stringify(modelDebug)}`);
  }
  console.log('[e2e] model dropdown ready');

  await waitFor(() => page.evaluate(`Boolean(document.querySelector('[data-my-translate-root]'))`), 10000, 'floating icon');
  const hiddenTransform = await page.evaluate(`getComputedStyle(document.querySelector('[data-my-translate-root]').shadowRoot.querySelector('button')).transform`);
  assert(hiddenTransform !== 'none' && !hiddenTransform.endsWith(', 0, 0)'), `floating icon was not half hidden: ${hiddenTransform}`);
  await moveToFloatingIcon(page);
  await waitFor(() => page.evaluate(`getComputedStyle(document.querySelector('[data-my-translate-root]').shadowRoot.querySelector('button')).transform === 'matrix(1, 0, 0, 1, 0, 0)'`), 2000, 'floating icon hover reveal');

  await dragFloatingIcon(page, 8, 210);
  await waitFor(() => page.evaluate(`document.querySelector('[data-my-translate-root]').dataset.side === 'left'`), 2000, 'left edge snap');
  const savedLeft = await worker.evaluate(`chrome.storage.sync.get('syncState').then(({syncState}) => syncState.iconPosition)`, true);
  assert(savedLeft.side === 'left', 'dragged icon position was not saved');
  await dragFloatingIcon(page, 1000, 350);
  await waitFor(() => page.evaluate(`document.querySelector('[data-my-translate-root]').dataset.side === 'right'`), 2000, 'right edge snap');

  await page.evaluate(`globalThis.__e2eIconEvents=[]; const host=document.querySelector('[data-my-translate-root]'); for(const type of ['pointerdown','pointerup','click']) host.addEventListener(type,()=>globalThis.__e2eIconEvents.push(type))`);
  await clickFloatingIcon(page);
  await waitFor(() => page.evaluate(`document.querySelectorAll('[data-my-translate-output]').length === 44`), 10000, 'initial translations');
  console.log('[e2e] contextual paragraph translations ready');
  const initial = await page.evaluate(`Array.from(document.querySelectorAll('[data-my-translate-output]')).every(node => node.textContent.startsWith('譯：'))`);
  assert(initial, 'initial translations did not contain mock provider output');
  const layoutChecks = await page.evaluate(`({titleInside:document.querySelector('#article-title > [data-my-translate-output]')?.parentElement.id==='article-title',metadataDisplay:getComputedStyle(document.querySelector('#metadata > [data-my-translate-output]')).display,translatedParagraphs:Array.from(document.querySelectorAll('#content > p')).filter(p=>p.querySelector('[data-my-translate-output]')).length})`);
  assert(layoutChecks.titleInside, 'heading translation escaped its heading layout');
  assert(layoutChecks.metadataDisplay === 'inline-flex', `metadata translation was not inline: ${layoutChecks.metadataDisplay}`);
  assert(layoutChecks.translatedParagraphs === 42, `expected 42 separately restored paragraphs, observed ${layoutChecks.translatedParagraphs}`);
  const adaptiveStyle = await page.evaluate(`(() => {const style=getComputedStyle(document.querySelector('[data-my-translate-output]'));return {color:style.color,background:style.backgroundColor,borderLeft:style.borderLeftColor}})()`);
  assert(adaptiveStyle.color === 'rgb(168, 216, 245)', `dark theme text color was not adaptive: ${adaptiveStyle.color}`);
  assert(adaptiveStyle.background !== 'rgb(238, 247, 255)', `legacy light background remained on dark theme: ${adaptiveStyle.background}`);
  const screenshot = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await mkdir(resolve('artifacts'), { recursive: true });
  await writeFile(resolve('artifacts/adaptive-dark-theme-e2e.png'), Buffer.from(screenshot.data, 'base64'));
  const stats = await worker.evaluate(`globalThis.__e2eStats`);
  assert(stats.peak >= 2, `expected parallel requests, observed peak ${stats.peak}`);
  assert(stats.calls === 4, `expected four context batches, observed ${stats.calls}`);
  assert(stats.batchSizes.some(size => size > 1), `expected multi-item context batches: ${stats.batchSizes}`);
  assert(new Set(stats.ids).size === 44, 'paragraph IDs were merged or duplicated before translation');

  await page.evaluate(`document.querySelector('#content').insertAdjacentHTML('beforeend', '<p id="dynamic">Dynamically inserted paragraph.</p>')`);
  await waitFor(() => page.evaluate(`document.querySelector('#dynamic > [data-my-translate-output]')?.textContent === '譯：Dynamically inserted paragraph.'`), 10000, 'dynamic translation');
  console.log('[e2e] dynamic translation ready');

  await clickFloatingIcon(page);
  try {
    await waitFor(() => page.evaluate(`document.querySelectorAll('[data-my-translate-output]').length === 0`), 5000, 'page restoration');
  } catch (error) {
    const debug = await page.evaluate(`({outputs: document.querySelectorAll('[data-my-translate-output]').length, events: globalThis.__e2eIconEvents, hostRect: (() => {const r=document.querySelector('[data-my-translate-root]').getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}})()})`);
    throw new Error(`${error.message}: ${JSON.stringify(debug)}`);
  }
  const restored = await page.evaluate(`document.querySelector('#dynamic')?.textContent === 'Dynamically inserted paragraph.'`);
  assert(restored, 'original text was not restored');
  console.log('[e2e] restoration ready');

  await worker.evaluate(`chrome.storage.sync.get('syncState').then(({syncState}) => chrome.storage.sync.set({syncState: {...syncState, domainRules: {'127.0.0.1': {hostname: '127.0.0.1', alwaysTranslate: true}}}}))`, true);
  await page.send('Page.reload', { ignoreCache: true });
  await waitFor(() => page.evaluate(`document.querySelectorAll('[data-my-translate-output]').length === 44`), 10000, 'hostname auto-translation');
  console.log('[e2e] hostname auto-translation ready');

  const popupTarget = await browserCdp.send('Target.createTarget', { url: `chrome-extension://${extensionId}/src/popup/popup.html` });
  const popupSession = await browserCdp.send('Target.attachToTarget', { targetId: popupTarget.targetId, flatten: true });
  const popup = browserCdp.session(popupSession.sessionId);
  await popup.send('Runtime.enable');
  await popup.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 620, deviceScaleFactor: 1, mobile: false });
  await waitFor(() => popup.evaluate(`document.querySelector('#providerType')?.value === 'openai' && document.querySelector('#targetLanguage')?.value === 'zh-Hant'`), 5000, 'popup quick settings initialization');
  const popupState = await popup.evaluate(`({
    providerOptions: Array.from(document.querySelector('#providerType').options).map(option => option.value),
    rootBackground: getComputedStyle(document.documentElement).backgroundColor,
    cardBackground: getComputedStyle(document.querySelector('.card')).backgroundColor
  })`);
  assert(popupState.providerOptions.includes('builtin') && popupState.providerOptions.includes('openai'), `popup provider options were incomplete: ${popupState.providerOptions}`);
  assert(popupState.rootBackground === 'rgb(11, 16, 23)', `popup did not use its dark theme: ${popupState.rootBackground}`);
  await popup.evaluate(`document.querySelector('#hostname').textContent='127.0.0.1'`);
  const popupScreenshot = await popup.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(resolve('artifacts/popup-dark-e2e.png'), Buffer.from(popupScreenshot.data, 'base64'));
  await popup.evaluate(`document.querySelector('#targetLanguage').value='ja';document.querySelector('#targetLanguage').dispatchEvent(new Event('change'))`, false, true);
  await waitFor(() => worker.evaluate(`chrome.storage.sync.get('syncState').then(({syncState}) => syncState.translation.targetLanguage === 'ja')`, true), 5000, 'popup target language save');
  await popup.evaluate(`document.querySelector('#targetLanguage').value='zh-Hant';document.querySelector('#targetLanguage').dispatchEvent(new Event('change'))`, false, true);
  await waitFor(() => worker.evaluate(`chrome.storage.sync.get('syncState').then(({syncState}) => syncState.translation.targetLanguage === 'zh-Hant')`, true), 5000, 'popup target language restoration');
  console.log('[e2e] popup quick settings and dark theme ready');

  console.log(JSON.stringify({
    browser: browserPath,
    extensionId,
    initialTranslations: 44,
    separatelyRenderedParagraphs: 42,
    multiItemContextBatches: stats.batchSizes,
    headingTranslationPlacement: true,
    inlineMetadataTranslation: true,
    dynamicTranslation: true,
    restoration: true,
    exactHostnameAutoTranslation: true,
    floatingIconHoverReveal: true,
    floatingIconDragAndSnap: true,
    modelDropdownFromApi: true,
    adaptiveDarkTheme: true,
    popupQuickProviderSwitch: true,
    popupQuickTargetSwitch: true,
    popupDarkTheme: true,
    providerCalls: stats.calls,
    peakParallelRequests: stats.peak,
  }, null, 2));
  await browserCdp.send('Browser.close').catch(() => undefined);
} finally {
  if (browser?.pid) {
    await new Promise((resolvePromise) => {
      const killer = spawn('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      killer.once('close', resolvePromise);
      killer.once('error', resolvePromise);
    });
  }
  if (server) await new Promise((resolvePromise) => server.close(resolvePromise));
  await removeWithRetry(profilePath);
}

async function clickFloatingIcon(cdp) {
  const point = await cdp.evaluate(`(() => { const host = document.querySelector('[data-my-translate-root]'); const rect = host.getBoundingClientRect(); return {x: host.dataset.side === 'left' ? rect.left + 8 : rect.right - 8, y: rect.top + rect.height / 2}; })()`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
}

async function moveToFloatingIcon(cdp) {
  const point = await cdp.evaluate(`(() => { const host = document.querySelector('[data-my-translate-root]'); const rect = host.getBoundingClientRect(); return {x: host.dataset.side === 'left' ? rect.left + 8 : rect.right - 8, y: rect.top + rect.height / 2}; })()`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y });
}

async function dragFloatingIcon(cdp, targetX, targetY) {
  const point = await cdp.evaluate(`(() => { const host = document.querySelector('[data-my-translate-root]'); const rect = host.getBoundingClientRect(); return {x: host.dataset.side === 'left' ? rect.left + 8 : rect.right - 8, y: rect.top + rect.height / 2}; })()`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: targetX, y: targetY, button: 'left', buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: targetX, y: targetY, button: 'left', clickCount: 1 });
}

async function waitFor(task, timeout, label) {
  const deadline = Date.now() + timeout;
  let lastError;
  while (Date.now() < deadline) {
    try { const value = await task(); if (value) return value; } catch (error) { lastError = error; }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

function withTimeout(promise, timeout, label) {
  return new Promise((resolvePromise, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${label}`)), timeout);
    promise.then(
      (value) => { clearTimeout(timer); resolvePromise(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function removeWithRetry(path) {
  let lastError;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try { await rm(path, { recursive: true, force: true }); return; } catch (error) { lastError = error; }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 200));
  }
  throw lastError;
}

function connectCdpPipe(input, output) {
  let id = 0;
  const pending = new Map();
  let buffer = Buffer.alloc(0);
  const rejectPending = (error) => {
    for (const pendingRequest of pending.values()) pendingRequest.reject(error);
    pending.clear();
  };
  output.on('error', (error) => rejectPending(error));
  output.on('close', () => rejectPending(new Error('Edge CDP pipe closed')));
  output.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    let separator;
    while ((separator = buffer.indexOf(0)) >= 0) {
      const raw = buffer.subarray(0, separator).toString('utf8');
      buffer = buffer.subarray(separator + 1);
      if (!raw) continue;
      const message = JSON.parse(raw);
      if (!message.id || !pending.has(message.id)) continue;
      const { resolve: resolvePromise, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolvePromise(message.result);
    }
  });
  const client = {
    send(method, params = {}, sessionId) {
      const messageId = ++id;
      return new Promise((resolvePromise, reject) => {
        pending.set(messageId, { resolve: resolvePromise, reject });
        input.write(`${JSON.stringify({ id: messageId, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
      });
    },
    session(sessionId) {
      return {
        send: (method, params = {}) => client.send(method, params, sessionId),
        async evaluate(expression, awaitPromise = false, userGesture = false) {
          const result = await client.send('Runtime.evaluate', { expression, awaitPromise, userGesture, returnByValue: true }, sessionId);
          if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
          return result.result.value;
        },
      };
    },
  };
  return client;
}
