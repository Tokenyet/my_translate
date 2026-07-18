import { matchesAny, type ContentRole, type SiteRule } from './siteRules';

const BLOCK_TAGS = new Set(['P', 'DIV', 'LI', 'TD', 'TH', 'ARTICLE', 'SECTION', 'BLOCKQUOTE', 'FIGCAPTION', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']);
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'BUTTON', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO']);

export interface TextUnit {
  id: string;
  element: HTMLElement;
  elements: HTMLElement[];
  nodes: Text[];
  text: string;
  layout: 'block' | 'compact' | 'heading';
  role: ContentRole;
  contextElement: HTMLElement;
}

export function isEligibleTextNode(node: Text, rule?: SiteRule): boolean {
  const text = node.nodeValue?.replace(/\s+/g, ' ').trim() ?? '';
  if (text.length < 2 || !/\p{L}|\p{N}/u.test(text)) return false;
  const parent = node.parentElement;
  if (!parent || parent.closest('[data-my-translate-root], [data-my-translate-output]')) return false;
  if (parent.closest('[contenteditable="true"]')) return false;
  if (SKIP_TAGS.has(parent.tagName) || parent.closest(Array.from(SKIP_TAGS).join(','))) return false;
  if (parent.closest('nav,footer,[role="navigation"],[role="menu"]')) return false;
  if (matchesAny(parent, rule?.excludeSelectors)) return false;
  const style = getComputedStyle(parent);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

export function collectTextUnits(root: ParentNode = document.body, rule?: SiteRule): TextUnit[] {
  const roots = resolveScanRoots(root, rule);
  const grouped = new Map<HTMLElement, Text[]>();
  for (const scanRoot of roots) {
    const walker = document.createTreeWalker(scanRoot, NodeFilter.SHOW_TEXT);
    let current: Node | null;
    while ((current = walker.nextNode())) {
      const node = current as Text;
      if (!isEligibleTextNode(node, rule)) continue;
      const element = findNaturalContainer(node.parentElement!);
      const nodes = grouped.get(element) ?? [];
      if (!nodes.includes(node)) nodes.push(node);
      grouped.set(element, nodes);
    }
  }
  let index = 0;
  return Array.from(grouped, ([element, nodes]) => {
    const text = nodes.map((node) => node.nodeValue?.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ');
    const role = classifyRole(element, text, rule);
    return {
      id: `mt-${Date.now().toString(36)}-${index++}`,
      element,
      elements: [element],
      nodes,
      text,
      role,
      layout: role === 'heading' ? 'heading' : role === 'metadata' ? 'compact' : 'block',
      contextElement: findContextContainer(element, rule),
    } satisfies TextUnit;
  }).filter((unit) => unit.text.length >= 2 && !unit.elements.some((element) => element.dataset.myTranslateProcessed));
}

function findNaturalContainer(start: HTMLElement): HTMLElement {
  let current: HTMLElement | null = start;
  while (current?.parentElement && current !== document.body) {
    if (BLOCK_TAGS.has(current.tagName)) return current;
    current = current.parentElement;
  }
  return start;
}

function classifyRole(element: HTMLElement, text: string, rule?: SiteRule): ContentRole {
  for (const role of ['heading', 'paragraph', 'list-item', 'quote', 'metadata'] as const) {
    if (matchesAny(element, rule?.roleSelectors?.[role])) return role;
  }
  if (/^H[1-6]$/.test(element.tagName)) return 'heading';
  if (element.tagName === 'P') return 'paragraph';
  if (element.tagName === 'LI') return 'list-item';
  if (element.tagName === 'BLOCKQUOTE') return 'quote';
  if (element.matches('time,[datetime]') || (text.replace(/\s+/g, ' ').trim().length <= 32 && ['DIV', 'SPAN', 'A'].includes(element.tagName))) return 'metadata';
  return 'other';
}

function findContextContainer(element: HTMLElement, rule?: SiteRule): HTMLElement {
  for (const selector of rule?.contextSelectors ?? []) {
    try {
      const match = element.closest<HTMLElement>(selector);
      if (match) return match;
    } catch {
      // Ignore invalid user or future site selectors and continue with generic context.
    }
  }
  return element.closest<HTMLElement>('article,[role="article"],main,[role="main"],section') ?? element.parentElement ?? element;
}

function resolveScanRoots(root: ParentNode, rule?: SiteRule): ParentNode[] {
  const matches: Element[] = [];
  for (const selector of rule?.contentSelectors ?? []) {
    try { matches.push(...root.querySelectorAll(selector)); } catch { /* Ignore invalid selectors. */ }
  }
  const unique = Array.from(new Set(matches));
  const outermost = unique.filter((candidate) => !unique.some((other) => other !== candidate && other.contains(candidate)));
  if (outermost.length) return outermost;
  const generic = Array.from(root.querySelectorAll('main,[role="main"],article'))
    .filter((candidate) => (candidate.textContent?.trim().length ?? 0) >= 80);
  const genericOutermost = generic.filter((candidate) => !generic.some((other) => other !== candidate && other.contains(candidate)));
  return genericOutermost.length ? genericOutermost : [root];
}

export function chunkUnits(units: TextUnit[], maxItems = 12, maxChars = 6000): TextUnit[][] {
  const chunks: TextUnit[][] = [];
  let current: TextUnit[] = [];
  let length = 0;
  for (const unit of units) {
    const contextChanged = current.length > 0 && current[0].contextElement !== unit.contextElement;
    if (current.length && (contextChanged || current.length >= maxItems || length + unit.text.length > maxChars)) {
      chunks.push(current);
      current = [];
      length = 0;
    }
    current.push(unit);
    length += unit.text.length;
  }
  if (current.length) chunks.push(current);
  return chunks;
}
