import type { APIRoute } from 'astro';
import { reglages } from '../lib/territoire';

// Icône d'onglet provisoire : initiales de l'association sur sa couleur principale.
export const GET: APIRoute = () => {
  const initiales = reglages.nomCourt.split(/[\s-]+/).map((m) => m[0]).join('').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="${reglages.couleurs.principale}"/><text x="32" y="43" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="30" fill="#fff">${initiales}</text></svg>`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
};
