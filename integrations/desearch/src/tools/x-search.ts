import { SlateTool } from 'slates';
import { z } from 'zod';
import { DesearchClient } from '../lib/client';
import { spec } from '../spec';

const posts = z.array(
  z.object({
    id: z.string(),
    text: z.string(),
    url: z.string().nullish(),
    created_at: z.string(),
    user: z
      .object({ id: z.string(), username: z.string(), name: z.string().nullish() })
      .nullish(),
    like_count: z.number().int(),
    reply_count: z.number().int(),
    retweet_count: z.number().int(),
    quote_count: z.number().int(),
    bookmark_count: z.number().int()
  })
);

export const xSearch = SlateTool.create(spec, {
  name: 'X Search',
  key: 'x_search',
  description: 'Search public posts on X and return a pagination cursor when available.',
  tags: { readOnly: true }
})
  .input(
    z.object({
      query: z
        .string()
        .regex(/\S/)
        .max(512)
        .describe('X search query. The 512-character limit includes parentheses and filters.'),
      sort: z.enum(['Top', 'Latest']).optional().describe('Sort order. Defaults to Top.'),
      user: z.string().optional().describe('Limit results to an X username.'),
      cursor: z
        .string()
        .min(1)
        .optional()
        .describe('Previous nextCursor. Keep the other inputs identical.')
    })
  )
  .output(z.object({ posts, nextCursor: z.string().optional() }))
  .handleInvocation(async ({ auth, input }) => {
    const client = new DesearchClient(auth.token);
    const response = await client.get('/twitter', input);
    const results = await client.readJson(response, posts);
    const nextCursor = response.headers.get('x-desearch-next-cursor') ?? undefined;
    return {
      output: { posts: results, nextCursor },
      message: `Found ${results.length} posts.`
    };
  })
  .build();
