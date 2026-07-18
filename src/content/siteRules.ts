export type ContentRole = 'heading' | 'paragraph' | 'list-item' | 'quote' | 'metadata' | 'other';

export interface SiteRule {
  id: string;
  domains: string[];
  contentSelectors?: string[];
  excludeSelectors?: string[];
  contextSelectors?: string[];
  roleSelectors?: Partial<Record<ContentRole, string[]>>;
}

const REDDIT_RULE: SiteRule = {
  id: 'reddit',
  domains: ['reddit.com'],
  contentSelectors: [
    'shreddit-post h1',
    'shreddit-post [slot="text-body"]',
    'shreddit-comment [slot="comment"]',
    '[data-testid="post-container"] h1',
    '[data-testid="post-container"] [data-click-id="text"]',
    '[data-testid="comment"] [data-testid="comment"]',
    'main article h1',
    'main article [data-testid="post-content"]',
    'main article p',
  ],
  excludeSelectors: [
    'header',
    'nav',
    'time',
    '[role="navigation"]',
    '[data-testid*="author"]',
    '[data-testid*="timestamp"]',
    '[slot="authorName"]',
    '[slot="postMeta"]',
    'a[href*="/user/"]',
    'a[href*="/r/"]',
    'button',
    '[role="button"]',
  ],
  contextSelectors: [
    'shreddit-post',
    'shreddit-comment',
    '[data-testid="post-container"]',
    '[data-testid="comment"]',
    'article',
  ],
  roleSelectors: {
    heading: ['h1', 'h2', '[slot="title"]'],
    paragraph: ['[slot="text-body"] p', '[slot="comment"] p', '[data-click-id="text"] p'],
  },
};

export const SITE_RULES: readonly SiteRule[] = [REDDIT_RULE];

export function getSiteRule(hostname: string): SiteRule | undefined {
  const normalized = hostname.toLowerCase().replace(/^www\./, '');
  return SITE_RULES.find((rule) => rule.domains.some((domain) => normalized === domain || normalized.endsWith(`.${domain}`)));
}

export function matchesAny(element: Element, selectors: readonly string[] | undefined): boolean {
  if (!selectors?.length) return false;
  return selectors.some((selector) => {
    try {
      return element.matches(selector) || Boolean(element.closest(selector));
    } catch {
      return false;
    }
  });
}
