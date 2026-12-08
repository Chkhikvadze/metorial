import { createApiServiceError } from 'slates';
import type { z } from 'zod';

type Query = Record<string, string | number | undefined>;

export class DesearchClient {
  constructor(private readonly apiKey: string) {}

  get(path: '/web' | '/web/extract' | '/twitter', query: Query) {
    const url = new URL(path, 'https://api.desearch.ai');
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return this.request(url);
  }

  postSearch(input: object) {
    return this.request(new URL('https://api.desearch.ai/search'), JSON.stringify(input));
  }

  async readJson<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
    const payload: unknown = await response.json().catch(() => {
      throw createApiServiceError('Desearch returned an unreadable JSON response.');
    });
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw createApiServiceError('Desearch returned an unexpected response format.');
    }
    return parsed.data;
  }

  async readText(response: Response) {
    return response.text().catch(() => {
      throw createApiServiceError('Desearch returned an unreadable page.');
    });
  }

  private async request(url: URL, body?: string): Promise<Response> {
    const headers = new Headers({ Authorization: this.apiKey });
    if (body !== undefined) headers.set('Content-Type', 'application/json');

    const response = await fetch(url, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(60_000)
    }).catch(() => {
      throw createApiServiceError('Could not complete the Desearch request.');
    });

    if (!response.ok) {
      // Upstream error bodies and transport errors may include request credentials.
      await response.body?.cancel().catch(() => undefined);
      throw createApiServiceError(`Desearch returned HTTP ${response.status}.`, {
        upstreamStatus: response.status
      });
    }

    return response;
  }
}
