import { Slate } from 'slates';
import { spec } from './spec';
import { aiSearch, extractContent, webSearch, xSearch } from './tools';

export const provider = Slate.create({
  spec,
  tools: [webSearch, aiSearch, extractContent, xSearch],
  triggers: []
});
