import { describe, expect, it, vi } from 'vitest';
import { classifyProviderError, isTranslationModel, listProviderModels, parseTranslationPayload, sortTranslationModels, translateWithProvider, withRetry } from '../src/background/provider';

const provider = { type: 'openai' as const, baseUrl: 'https://api.openai.com/v1', model: 'test-model' };

describe('provider', () => {
  it('maps structured results and reports missing items', () => {
    const results = parseTranslationPayload('{"translations":[{"id":"a","text":"你好"}]}', [{ id: 'a', text: 'Hello' }, { id: 'b', text: 'World' }]);
    expect(results[0]).toMatchObject({ ok: true, translatedText: '你好' });
    expect(results[1]).toMatchObject({ ok: false });
  });
  it('extracts an OpenAI Responses result', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ output: [{ content: [{ type: 'output_text', text: '{"translations":[{"id":"a","text":"你好"}]}' }] }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const [result] = await translateWithProvider([{ id: 'a', text: 'Hello' }], 'Traditional Chinese', provider, 'key', fetcher as typeof fetch);
    expect(result.translatedText).toBe('你好');
  });
  it('sends neighboring items as separate IDs in one context request', async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const request = JSON.parse(String(init?.body));
      expect(request.text.format).toMatchObject({ type: 'json_schema', strict: true });
      const input = JSON.parse(request.input);
      expect(input.items.map((item: { id: string }) => item.id)).toEqual(['p1', 'p2']);
      expect(request.instructions).toContain('use the surrounding items');
      expect(request.instructions).toContain('Never merge');
      return new Response(JSON.stringify({ output_text: '{"translations":[{"id":"p1","text":"第一段"},{"id":"p2","text":"第二段"}]}' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    const results = await translateWithProvider([{ id: 'p1', text: 'First paragraph' }, { id: 'p2', text: 'Second paragraph' }], 'Traditional Chinese', provider, 'key', fetcher as typeof fetch);
    expect(results.map((result) => result.id)).toEqual(['p1', 'p2']);
  });
  it('translates on a compatible server without requiring JSON mode', async () => {
    const compatible = { ...provider, type: 'compatible' as const, baseUrl: 'https://proxy.example/v1/' };
    const items = [{ id: 'a', text: 'Hello' }, { id: 'b', text: 'World' }];
    const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(url).toBe('https://proxy.example/v1/chat/completions');
      const request = JSON.parse(String(init?.body));
      expect(request).not.toHaveProperty('response_format');
      expect(request.messages[0].content).toContain('Return only valid JSON');
      expect(JSON.parse(request.messages[1].content)).toEqual({ items });
      const content = JSON.stringify({ translations: [{ id: 'a', text: '你好' }] });
      return Response.json({ choices: [{ message: { content } }] });
    });
    const results = await translateWithProvider(items, 'Chinese', compatible, 'key', fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(results[0]).toMatchObject({ id: 'a', ok: true, translatedText: '你好' });
    expect(results[1]).toMatchObject({ id: 'b', ok: false });
  });
  it('classifies provider errors', () => {
    expect(classifyProviderError(401)).toContain('Authentication');
    expect(classifyProviderError(429)).toContain('rate limit');
    expect(classifyProviderError(503)).toContain('unavailable');
  });
  it('retries transient failures', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('temporary')).mockResolvedValue('ok');
    await expect(withRetry(task, [0])).resolves.toBe('ok');
    expect(task).toHaveBeenCalledTimes(2);
  });
  it('loads, filters, and prioritizes translation-capable models', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ data: [
      { id: 'text-embedding-3-large' },
      { id: 'gpt-5.6-sol' },
      { id: 'gpt-realtime-2' },
      { id: 'gpt-5.6-luna' },
      { id: 'gpt-4.1-mini' },
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await expect(listProviderModels(provider, 'key', fetcher as typeof fetch)).resolves.toEqual(['gpt-5.6-luna', 'gpt-5.6-sol', 'gpt-4.1-mini']);
    expect(isTranslationModel('gpt-realtime-2')).toBe(false);
    expect(sortTranslationModels(['gpt-5.6-sol', 'gpt-5.6-terra'])).toEqual(['gpt-5.6-terra', 'gpt-5.6-sol']);
  });
});
