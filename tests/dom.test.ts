// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chunkUnits, collectTextUnits, isEligibleTextNode } from '../src/content/dom';
import { getSiteRule } from '../src/content/siteRules';

beforeEach(() => {
  document.body.innerHTML = '';
  vi.stubGlobal('getComputedStyle', () => ({ display: 'block', visibility: 'visible', opacity: '1' }));
});

describe('DOM text collection', () => {
  it('skips code, inputs, extension output, and blank text', () => {
    document.body.innerHTML = '<article><p>Hello world</p><code>const secret = 1</code><input value="ignore"><div data-my-translate-output>Ignore output</div></article>';
    const units = collectTextUnits();
    expect(units.map((unit) => unit.text)).toEqual(['Hello world']);
  });
  it('rejects a node in editable content', () => {
    document.body.innerHTML = '<div contenteditable="true">Editable words</div>';
    expect(isEligibleTextNode(document.querySelector('div')!.firstChild as Text)).toBe(false);
  });
  it('chunks by item count', () => {
    const fake = Array.from({ length: 5 }, (_, index) => ({ id: String(index), text: 'abc', element: document.body, elements: [document.body], nodes: [], layout: 'block' as const, role: 'paragraph' as const, contextElement: document.body }));
    expect(chunkUnits(fake, 2, 100).map((chunk) => chunk.length)).toEqual([2, 2, 1]);
  });
  it('keeps adjacent paragraphs separate while batching shared context', () => {
    document.body.innerHTML = '<article><p>This is the first sufficiently long paragraph for context.</p><p>This is the second sufficiently long paragraph for context.</p><p>This is the third sufficiently long paragraph for context.</p><h2>A heading boundary</h2></article>';
    const units = collectTextUnits();
    expect(units).toHaveLength(4);
    expect(units.slice(0, 3).map((unit) => unit.role)).toEqual(['paragraph', 'paragraph', 'paragraph']);
    expect(chunkUnits(units)).toHaveLength(1);
    expect(new Set(units.map((unit) => unit.id)).size).toBe(4);
  });
  it('uses the Reddit rule to select post content and exclude authors and timestamps', () => {
    document.body.innerHTML = '<main><nav>Navigation</nav><article data-testid="post-container"><a data-testid="post_author_link" href="/user/alice/">alice</a><time>3 days ago</time><h1>Context window limit</h1><div data-click-id="text"><p>First paragraph with enough context to translate naturally.</p><p>Second paragraph continues the same thought for the model.</p></div><button>Share</button></article></main>';
    const units = collectTextUnits(document.body, getSiteRule('www.reddit.com'));
    expect(units.map((unit) => unit.text)).toEqual([
      'Context window limit',
      'First paragraph with enough context to translate naturally.',
      'Second paragraph continues the same thought for the model.',
    ]);
    expect(units.map((unit) => unit.role)).toEqual(['heading', 'paragraph', 'paragraph']);
    expect(chunkUnits(units)).toHaveLength(1);
  });
  it('matches Reddit subdomains without matching sibling-looking domains', () => {
    expect(getSiteRule('old.reddit.com')?.id).toBe('reddit');
    expect(getSiteRule('notreddit.com')).toBeUndefined();
  });
});
