import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const avecAlt = (d: { image?: unknown; imageAlt?: string }) => !d.image || Boolean(d.imageAlt);
const message = { message: 'imageAlt est obligatoire quand une image est renseignée.', path: ['imageAlt'] };

/** Actualités : un fichier par article dans territoire/actualites/. */
const actualites = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './territoire/actualites' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(120),
      date: z.coerce.date(),
      description: z.string().max(300),
      image: image().optional(),
      imageAlt: z.string().optional(),
      draft: z.boolean().default(false),
    }).refine(avecAlt, message),
});

/** Projets : un dossier par chantier ou suivi dans territoire/projets/. */
const projets = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './territoire/projets' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(120),
      type: z.enum(['Suivi', 'Restauration', 'Aménagement', 'Animation']),
      periode: z.string(),
      ordre: z.coerce.date(),
      lieu: z.string(),
      partenaires: z.array(z.string()).default([]),
      description: z.string().max(300),
      image: image().optional(),
      imageAlt: z.string().optional(),
      avant: image().optional(),
      apres: image().optional(),
      lien: z.url().optional(),
      lienTexte: z.string().optional(),
      draft: z.boolean().default(false),
    }).refine(avecAlt, message),
});

/** Pages dont le texte s'écrit dans l'éditeur : un fichier par page dans territoire/pages/. */
const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './territoire/pages' }),
  schema: z.object({ chapo: z.string().max(300).default('') }),
});

/** Espèces : contenu commun à toutes les AAPPMA (src/content/especes/). */
const especes = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/especes' }),
  schema: ({ image }) =>
    z.object({
      nom: z.string(),
      latin: z.string(),
      ordre: z.number(),
      statut: z.string(),
      taille: z.string(),
      reproduction: z.string(),
      resume: z.string().max(220),
      image: image(),
      imageAlt: z.string(),
    }),
});

export const collections = { actualites, projets, pages, especes };
