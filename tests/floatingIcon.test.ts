// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FloatingIcon } from '../src/content/floatingIcon';

describe('floating translation icon', () => {
  const originalFullscreenElement = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');

  afterEach(() => {
    document.documentElement.replaceChildren(document.createElement('head'), document.createElement('body'));
    if (originalFullscreenElement) Object.defineProperty(document, 'fullscreenElement', originalFullscreenElement);
    else Reflect.deleteProperty(document, 'fullscreenElement');
  });

  it('stays hidden while a page element is fullscreen and returns afterward', () => {
    let fullscreenElement: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenElement,
    });

    new FloatingIcon({ side: 'right', topRatio: 0.55 }, vi.fn(), vi.fn());
    const host = document.querySelector<HTMLElement>('[data-my-translate-root]')!;
    expect(host.hidden).toBe(false);

    fullscreenElement = document.createElement('video');
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(host.hidden).toBe(true);

    fullscreenElement = null;
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(host.hidden).toBe(false);
  });
});
