import type { DisplayMode, TranslationStyle } from '../shared/types';
import type { TextUnit } from './dom';

interface OriginalRecord {
  unit: TextUnit;
  values: string[];
  output?: HTMLElement;
}

export class TranslationRenderer {
  private records = new Map<HTMLElement, OriginalRecord>();

  render(unit: TextUnit, translatedText: string, mode: DisplayMode, style: TranslationStyle): void {
    if (!this.records.has(unit.element)) {
      this.records.set(unit.element, { unit, values: unit.nodes.map((node) => node.nodeValue ?? '') });
    }
    const record = this.records.get(unit.element)!;
    this.clearOutput(record);
    this.restoreNodes(record);
    if (mode === 'replace') {
      const output = document.createElement('span');
      output.dataset.myTranslateOutput = 'true';
      output.dataset.myTranslateLayout = 'compact';
      output.lang = 'zh-Hant';
      output.textContent = translatedText;
      applyStyle(output, style, unit.element);
      unit.nodes[0].parentNode?.insertBefore(output, unit.nodes[0]);
      for (const node of unit.nodes) node.nodeValue = '';
      record.output = output;
    } else {
      const output = document.createElement('span');
      output.dataset.myTranslateOutput = 'true';
      output.dataset.myTranslateLayout = unit.layout;
      output.lang = 'zh-Hant';
      output.textContent = translatedText;
      applyStyle(output, style, unit.element);
      unit.element.appendChild(output);
      record.output = output;
    }
    for (const element of unit.elements) element.dataset.myTranslateProcessed = 'true';
  }

  restoreAll(): void {
    for (const record of this.records.values()) {
      this.restoreNodes(record);
      this.clearOutput(record);
      for (const element of record.unit.elements) delete element.dataset.myTranslateProcessed;
    }
    this.records.clear();
  }

  private restoreNodes(record: OriginalRecord): void {
    record.unit.nodes.forEach((node, index) => { node.nodeValue = record.values[index] ?? ''; });
  }

  private clearOutput(record: OriginalRecord): void {
    record.output?.remove();
    record.output = undefined;
  }
}

export function applyStyle(element: HTMLElement, style: TranslationStyle, reference: HTMLElement = element): void {
  const layout = element.dataset.myTranslateLayout;
  const isInline = layout === 'compact';
  const isHeading = layout === 'heading';
  const palette = style.colorMode === 'auto' ? resolveAdaptiveColors(reference) : undefined;
  element.style.display = isInline ? 'inline-flex' : 'block';
  element.style.fontWeight = style.bold ? '700' : 'inherit';
  element.style.textDecoration = style.underline ? 'underline' : 'none';
  element.style.color = palette?.text ?? style.textColor;
  element.style.backgroundColor = palette?.background ?? style.backgroundColor;
  element.style.border = style.borderStyle === 'none' ? 'none' : `1px ${style.borderStyle} currentColor`;
  element.style.borderLeft = palette && !isInline && style.borderStyle === 'none' ? `3px solid ${palette.accent}` : element.style.borderLeft;
  element.style.borderRadius = palette || style.borderStyle !== 'none' ? '6px' : '0';
  element.style.padding = isInline ? '0.08em 0.32em' : palette || style.borderStyle !== 'none' ? '5px 9px' : '2px 0';
  element.style.margin = isInline ? '0 0 0 0.4em' : isHeading ? '0.32em 0 0' : '5px 0 9px';
  element.style.fontSize = isHeading ? '0.72em' : isInline ? '0.88em' : 'inherit';
  element.style.lineHeight = isHeading ? '1.35' : '1.55';
  element.style.whiteSpace = 'pre-wrap';
}

export interface AdaptiveColors { text: string; background: string; accent: string; dark: boolean }

export function resolveAdaptiveColors(reference: HTMLElement): AdaptiveColors {
  const surface = findSurfaceColor(reference);
  const dark = relativeLuminance(surface) < 0.42;
  return dark
    ? { text: '#a8d8f5', background: 'rgba(78, 167, 224, 0.10)', accent: '#4ea7e0', dark: true }
    : { text: '#145f91', background: 'rgba(23, 105, 170, 0.06)', accent: '#3b83b5', dark: false };
}

function findSurfaceColor(start: HTMLElement): [number, number, number] {
  let current: HTMLElement | null = start;
  while (current) {
    const parsed = parseCssColor(getComputedStyle(current).backgroundColor);
    if (parsed && parsed[3] > 0.05) return [parsed[0], parsed[1], parsed[2]];
    current = current.parentElement;
  }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? [18, 18, 18] : [255, 255, 255];
}

function parseCssColor(value: string): [number, number, number, number] | undefined {
  const match = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] === undefined ? 1 : Number(match[4])];
}

function relativeLuminance([red, green, blue]: [number, number, number]): number {
  const channels = [red, green, blue].map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
