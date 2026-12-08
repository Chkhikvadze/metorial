import { describeMcpCompatibleToolSchemas } from '@slates/test';
import { SlateContext, SlateLogger, SlateTool } from 'slates';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provider } from './index';

describeMcpCompatibleToolSchemas('Desearch tool schemas', provider.actions);

const apiKey = '<DESEARCH_API_KEY>';
const fetchMock = vi.fn<typeof fetch>();

async function invoke(key: string, input: unknown, token = apiKey) {
  const action = provider.actions.find(action => action.key === key);
  if (!(action instanceof SlateTool)) throw new Error(`Missing tool: ${key}`);
  const context = new SlateContext(
    {},
    action.inputSchema.parse(input),
    { token },
    provider.spec,
    new SlateLogger()
  );
  const result = await action.handleInvocation(context);
  return action.outputSchema.parse(result.output);
}

function expectRequest(path: string, method: 'GET' | 'POST', token = apiKey) {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [resource, options] = fetchMock.mock.calls[0]!;
  const url = new URL(String(resource));
  expect(url.origin).toBe('https://api.desearch.ai');
  expect(url.pathname).toBe(path);
  expect(options?.method).toBe(method);
  expect(options?.redirect).toBe('error');
  expect(options?.signal).toBeInstanceOf(AbortSignal);
  expect(new Headers(options?.headers).get('Authorization')).toBe(token);
  return { url, options };
}

beforeEach(() => {
  fetchMock.mockReset().mockRejectedValue(new Error('Unexpected outbound request'));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('Desearch provider', () => {
  it('registers four read-only tools and an API key auth method', () => {
    expect(provider.actions.map(action => action.key)).toEqual([
      'web_search',
      'ai_search',
      'extract_content',
      'x_search'
    ]);
    expect(provider.actions.every(action => action.tags?.readOnly)).toBe(true);
    expect(provider.spec.auth.authStack).toEqual([
      expect.objectContaining({ key: 'api_key', type: 'auth.token' })
    ]);
  });

  it('encodes web queries and preserves an explicit zero offset', async () => {
    const data = [{ title: 'Example', link: 'https://example.com/', snippet: 'A result' }];
    fetchMock.mockResolvedValueOnce(Response.json({ data }));
    await expect(invoke('web_search', { query: 'AI & search', start: 0 })).resolves.toEqual({
      data
    });
    const { url } = expectRequest('/web', 'GET');
    expect(Object.fromEntries(url.searchParams)).toEqual({ query: 'AI & search', start: '0' });
  });

  it('posts AI search options and retains the cited answer', async () => {
    const input = { query: 'Which page documents this?', count: 15, summary: true };
    const results = [
      { url: 'https://example.com/', title: 'Example', highlights: ['A passage'] }
    ];
    const summary = {
      text: 'A cited answer [1]',
      citations: [{ index: 1, url: 'https://example.com/', title: 'Example' }]
    };
    fetchMock.mockResolvedValueOnce(Response.json({ results, summary }));
    await expect(invoke('ai_search', input)).resolves.toEqual({ results, summary });
    const { options } = expectRequest('/search', 'POST');
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(options?.body))).toEqual(input);
  });

  it.each([
    ['text', 'Plain text'],
    ['markdown', '# Heading'],
    ['html', '<h1>Heading</h1>']
  ])('returns the original %s body from page extraction', async (format, content) => {
    const target = 'https://example.com/?path=one&part=two';
    fetchMock.mockResolvedValueOnce(new Response(content));
    await expect(invoke('extract_content', { url: target, format })).resolves.toEqual({
      content,
      format
    });
    const { url } = expectRequest('/web/extract', 'GET');
    expect(Object.fromEntries(url.searchParams)).toEqual({ url: target, format });
  });

  it('passes the X cursor through and returns the next cursor from the response header', async () => {
    const posts = [
      {
        id: '1',
        text: 'An example post',
        created_at: '2026-01-01T00:00:00Z',
        like_count: 1,
        reply_count: 0,
        retweet_count: 0,
        quote_count: 0,
        bookmark_count: 0
      }
    ];
    fetchMock.mockResolvedValueOnce(
      Response.json(posts, { headers: { 'x-desearch-next-cursor': 'next+/=' } })
    );
    const input = { query: '(#AI OR #LLM) agents', sort: 'Latest', cursor: 'first+/=' };
    await expect(invoke('x_search', input)).resolves.toEqual({ posts, nextCursor: 'next+/=' });
    const { url } = expectRequest('/twitter', 'GET');
    expect(Object.fromEntries(url.searchParams)).toEqual(input);
  });

  it('returns an empty X page when there are no posts', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]));
    await expect(invoke('x_search', { query: 'an uncommon term' })).resolves.toEqual({
      posts: []
    });
  });

  it('rejects out-of-range offsets and non-HTTP extraction URLs before making a request', async () => {
    await expect(invoke('web_search', { query: 'example', start: 101 })).rejects.toThrow();
    await expect(invoke('extract_content', { url: 'file:///example' })).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    401, 402, 429
  ])('sanitizes an HTTP %s rejection containing a canary key', async status => {
    const canary = crypto.randomUUID();
    fetchMock.mockResolvedValueOnce(Response.json({ error: canary }, { status }));
    const failure = invoke('web_search', { query: 'example' }, canary);
    await expect(failure).rejects.toThrow(`Desearch returned HTTP ${status}.`);
    const error = await failure.catch((error: Error) => error);
    expect(JSON.stringify(error)).not.toContain(canary);
    expect(String(error)).not.toContain(canary);
    expectRequest('/web', 'GET', canary);
  });

  it('sanitizes a transport failure containing a canary key', async () => {
    const canary = crypto.randomUUID();
    fetchMock.mockRejectedValueOnce(new Error(canary));
    const failure = invoke('web_search', { query: 'example' }, canary);
    await expect(failure).rejects.toThrow('Could not complete the Desearch request.');
    const error = await failure.catch((error: Error) => error);
    expect(JSON.stringify(error)).not.toContain(canary);
  });

  it('reports malformed JSON receipts without exposing the payload', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: [{ title: 'Missing link' }] }));
    await expect(invoke('web_search', { query: 'example' })).rejects.toThrow(
      'Desearch returned an unexpected response format.'
    );
  });
});
