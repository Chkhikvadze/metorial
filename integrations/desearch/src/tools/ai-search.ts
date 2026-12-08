import { SlateTool } from 'slates';
import { z } from 'zod';
import { DesearchClient } from '../lib/client';
import { spec } from '../spec';

const output = z.object({
  results: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      published_date: z.string().nullish(),
      highlights: z.array(z.string()).nullish(),
      page_text: z.string().nullish()
    })
  ),
  summary: z
    .object({
      text: z.string(),
      citations: z
        .array(z.object({ index: z.number().int(), url: z.string(), title: z.string() }))
        .optional()
    })
    .nullish()
});

export const aiSearch = SlateTool.create(spec, {
  name: 'AI Search',
  key: 'ai_search',
  description: 'Find ranked web pages with relevant passages and an optional cited answer.',
  tags: { readOnly: true }
})
  .input(
    z.object({
      query: z.string().regex(/\S/).max(2000).describe('Search query or question'),
      mode: z
        .enum(['fast', 'balanced'])
        .optional()
        .describe('Search mode. Defaults to balanced.'),
      count: z
        .union([z.literal(10), z.literal(15), z.literal(20)])
        .optional()
        .describe('Requested number of results. Defaults to 10.'),
      page_text: z
        .boolean()
        .optional()
        .describe('Include full page text in addition to passages.'),
      summary: z.boolean().optional().describe('Generate a cited answer. Defaults to false.')
    })
  )
  .output(output)
  .handleInvocation(async ({ auth, input }) => {
    const client = new DesearchClient(auth.token);
    const response = await client.postSearch(input);
    const result = await client.readJson(response, output);
    return { output: result, message: `Found ${result.results.length} ranked pages.` };
  })
  .build();
