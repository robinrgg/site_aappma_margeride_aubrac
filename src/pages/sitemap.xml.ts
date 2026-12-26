import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { especesDuTerritoire } from '../lib/territoire';
import { url } from '../lib/url';

const EXCLUES = new Set(['/404/', '/message-envoye/', '/message-non-envoye/']);

export const GET: APIRoute = async ({ site }) => {
  const fixes = Object.keys(import.meta.glob('./**/*.astro'))
    .filter((f) => !f.includes('['))
    .map((f) => f.replace(/^\./, '').replace(/\/index\.astro$/, '/').replace(/\.astro$/, '/'))
    .filter((p) => !EXCLUES.has(p));
  const publies = <T extends { id: string; data: { draft: boolean } }>(l: T[], base: string) => l.filter((e) => !e.data.draft).map((e) => `${base}${e.id}/`);
  const pages = [
    ...fixes,
    ...(await especesDuTerritoire()).map((e) => `/gestion-des-milieux/especes/${e.id}/`),
    ...publies(await getCollection('projets'), '/gestion-des-milieux/actions/'),
    ...publies(await getCollection('actualites'), '/actualites/'),
  ].sort();
  const xml = pages.map((p) => `<url><loc>${new URL(url(p), site)}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xml}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
