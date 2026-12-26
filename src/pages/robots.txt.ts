import type { APIRoute } from 'astro';
import { reglages } from '../lib/territoire';
import { url } from '../lib/url';

export const GET: APIRoute = ({ site }) =>
  new Response(reglages.brouillon
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nDisallow: ${url('/admin/')}\nDisallow: ${url('/api/')}\nSitemap: ${new URL(url('/sitemap.xml'), site)}\n`);
