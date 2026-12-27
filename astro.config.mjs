// @ts-check
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';

// Adresse du site : SITE_URL et BASE_PATH sont fournis à la construction.
const site = process.env.SITE_URL || 'https://www.aappma-margeride-aubrac.org';
const base = process.env.BASE_PATH || '/';

// Les couleurs du territoire (territoire/reglages.json) deviennent des variables CSS.
const { couleurs } = JSON.parse(readFileSync('territoire/reglages.json', 'utf8'));
const css = Object.entries(couleurs).map(([nom, valeur]) => {
  if (!/^#[0-9a-f]{6}$/i.test(valeur)) throw new Error(`Couleur « ${nom} » invalide : ${valeur}`);
  return `  --${nom}: ${valeur};`;
});
writeFileSync('src/styles/couleurs.css', `/* Fichier généré depuis territoire/reglages.json : ne pas modifier. */\n:root {\n${css.join('\n')}\n}\n`);

// Dans les textes, les liens vers d'autres sites s'ouvrent dans un nouvel onglet.
/** @type {import('satteri').HastPluginDefinition} */
const liensExternes = {
  name: 'liens-externes',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      if (!/^https?:\/\//.test(String(node.properties?.href ?? ''))) return;
      ctx.setProperty(node, 'target', '_blank');
      ctx.setProperty(node, 'rel', ['noopener', 'noreferrer']);
      ctx.appendChild(node, { type: 'element', tagName: 'span', properties: { className: ['visually-hidden'] }, children: [{ type: 'text', value: ' (nouvel onglet)' }] });
    },
  },
};

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Pas de police ni d'image fondue dans le CSS : la politique de sécurité les bloquerait.
  vite: { build: { assetsInlineLimit: 0 } },
  markdown: { syntaxHighlight: false, processor: satteri({ hastPlugins: [liensExternes] }) },
  security: {
    // Politique de sécurité : aucune ressource extérieure, sauf exceptions déclarées page par page.
    csp: {
      directives: ["default-src 'self'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "form-action 'self'", "base-uri 'self'", "object-src 'none'", 'upgrade-insecure-requests'],
    },
  },
});
