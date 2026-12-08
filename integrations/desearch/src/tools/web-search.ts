import { SlateTool } from 'slates';
import { z } from 'zod';
import { DesearchClient } from '../lib/client';
import { spec } from '../spec';

const output = z.object({
  data: z.array(
    z.object({
      title: z.string(),
      link: z.string(),
      snippet: z.string()
    })
  )
});

export const webSearch = SlateTool.create(spec, {
  name: 'Web Search',
  key: 'web_search',
  description: 'Search the web for links, titles, and snippets.',
  tags: { readOnly: true }
})
  .input(
    z.object({
      query: z.string().regex(/\S/).describe('Search terms'),
      start: z
        .number()
        .int()
        .min(0)
        .max(100)
        .optional()
        .describe('Number of results to skip, from 0 to 100. Defaults to 0.')
    })
  )
  .output(output)
  .handleInvocation(async ({ auth, input }) => {
    const client = new DesearchClient(auth.token);
    const response = await client.get('/web', input);
    const result = await client.readJson(response, output);
    return { output: result, message: `Found ${result.data.length} web results.` };
  })
  .build();
