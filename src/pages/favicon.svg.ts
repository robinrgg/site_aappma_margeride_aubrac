import type { APIRoute } from 'astro';
import { reglages } from '../lib/territoire';

// Icône d'onglet utilisée tant que territoire/logo.* n'est pas fourni : initiales de l'association sur sa couleur principale.
export const GET: APIRoute = () => {
  const initiales = reglages.nomCourt.split(/[\s-]+/).map((m) => m[0]).join('').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="${reglages.couleurs.fond}"/><text x="32" y="43" text-anchor="middle" font-family="Georgia,serif" font-size="30" fill="${reglages.couleurs.accent}">${initiales}</text></svg>`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
};
