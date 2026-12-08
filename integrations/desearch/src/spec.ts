import { SlateSpecification } from 'slates';
import { auth } from './auth';
import { config } from './config';

export const spec = SlateSpecification.create({
  key: 'desearch',
  name: 'Desearch',
  description: 'Search the web and X, extract web page content, and generate cited answers.',
  metadata: {},
  config,
  auth
});
