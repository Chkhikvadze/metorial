import { SlateAuth } from 'slates';
import { z } from 'zod';

const apiKey = z
  .string()
  .trim()
  .regex(/^[!-~]+$/);

export const auth = SlateAuth.create()
  .output(z.object({ token: apiKey }))
  .addTokenAuth({
    type: 'auth.token',
    key: 'api_key',
    name: 'API Key',
    inputSchema: z.object({
      apiKey: apiKey.describe('Desearch API key from https://console.desearch.ai')
    }),
    getOutput: async ({ input }) => ({ output: { token: input.apiKey } })
  });
