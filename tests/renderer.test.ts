// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { resolveAdaptiveColors, TranslationRenderer } from '../src/content/renderer';
import { DEFAULT_SYNC_STATE } from '../src/shared/defaults';

describe('translation renderer', () => {
  it('renders bilingual text and restores without duplicates', () => {
    document.body.innerHTML = '<p>Hello <strong>world</strong></p>';
    const p = document.querySelector('p')!;
    const nodes = [p.firstChild as Text, p.querySelector('strong')!.firstChild as Text];
    const renderer = new TranslationRenderer();
    renderer.render({ id: '1', element: p, elements: [p], nodes, text: 'Hello world', layout: 'block', role: 'paragraph', contextElement: p }, '你好世界', 'bilingual', DEFAULT_SYNC_STATE.style);
    expect(document.querySelectorAll('[data-my-translate-output]')).toHaveLength(1);
    expect(p.querySelector('[data-my-translate-output]')).not.toBeNull();
    renderer.restoreAll();
    expect(document.body.textContent).toContain('Hello world');
    expect(document.querySelector('[data-my-translate-output]')).toBeNull();
  });
  it('replaces and restores original nodes', () => {
    document.body.innerHTML = '<p>Hello <strong>world</strong></p>';
    const p = document.querySelector('p')!;
    const nodes = [p.firstChild as Text, p.querySelector('strong')!.firstChild as Text];
    const renderer = new TranslationRenderer();
    renderer.render({ id: '1', element: p, elements: [p], nodes, text: 'Hello world', layout: 'block', role: 'paragraph', contextElement: p }, '你好世界', 'replace', DEFAULT_SYNC_STATE.style);
    expect(p.textContent).toBe('你好世界');
    const output = p.querySelector<HTMLElement>('[data-my-translate-output]')!;
    expect(output.style.color).toBe('rgb(20, 95, 145)');
    renderer.restoreAll();
    expect(p.textContent).toBe('Hello world');
  });
  it('adapts colors to dark and light surfaces', () => {
    document.body.innerHTML = '<section id="dark" style="background-color: rgb(16, 24, 28)"><p>Dark text</p></section><section id="light" style="background-color: rgb(250, 250, 250)"><p>Light text</p></section>';
    expect(resolveAdaptiveColors(document.querySelector('#dark p')!)).toMatchObject({ dark: true, text: '#a8d8f5' });
    expect(resolveAdaptiveColors(document.querySelector('#light p')!)).toMatchObject({ dark: false, text: '#145f91' });
  });
  it('keeps heading translations inside the heading layout', () => {
    document.body.innerHTML = '<main style="display:grid"><h1>Original title</h1><p>Body content stays next.</p></main>';
    const heading = document.querySelector('h1')!;
    const node = heading.firstChild as Text;
    const renderer = new TranslationRenderer();
    renderer.render({ id: 'title', element: heading, elements: [heading], nodes: [node], text: 'Original title', layout: 'heading', role: 'heading', contextElement: document.querySelector('main')! }, '翻譯標題', 'bilingual', DEFAULT_SYNC_STATE.style);
    const output = heading.querySelector<HTMLElement>('[data-my-translate-output]')!;
    expect(output.parentElement).toBe(heading);
    expect(output.style.display).toBe('block');
    expect(heading.nextElementSibling?.tagName).toBe('P');
  });
  it('renders short metadata translations inline', () => {
    document.body.innerHTML = '<div>3 days ago</div>';
    const metadata = document.querySelector('div')!;
    const node = metadata.firstChild as Text;
    const renderer = new TranslationRenderer();
    renderer.render({ id: 'meta', element: metadata, elements: [metadata], nodes: [node], text: '3 days ago', layout: 'compact', role: 'metadata', contextElement: document.body }, '3 天前', 'bilingual', DEFAULT_SYNC_STATE.style);
    expect(metadata.querySelector<HTMLElement>('[data-my-translate-output]')!.style.display).toBe('inline-flex');
  });
});
