import { SlateTool } from 'slates';
import { z } from 'zod';
import { DesearchClient } from '../lib/client';
import { spec } from '../spec';

export const extractContent = SlateTool.create(spec, {
  name: 'Extract Web Content',
  key: 'extract_content',
  description: 'Extract readable text, Markdown, or HTML from a public web page.',
  tags: { readOnly: true }
})
  .input(
    z.object({
      url: z.url({ protocol: /^https?$/ }).describe('Public HTTP or HTTPS page URL'),
      format: z
        .enum(['text', 'markdown', 'html'])
        .optional()
        .describe('Output format. Defaults to text.')
    })
  )
  .output(
    z.object({
      content: z.string(),
      format: z.enum(['text', 'markdown', 'html'])
    })
  )
  .handleInvocation(async ({ auth, input }) => {
    const client = new DesearchClient(auth.token);
    const format = input.format ?? 'text';
    const response = await client.get('/web/extract', { url: input.url, format });
    const content = await client.readText(response);
    return { output: { content, format }, message: 'Extracted page content.' };
  })
  .build();
