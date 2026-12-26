// Copie l'éditeur Sveltia CMS (version figée par package-lock.json) dans public/admin/.
import { copyFile, mkdir } from 'node:fs/promises';
await mkdir('public/admin', { recursive: true });
await copyFile('node_modules/@sveltia/cms/dist/sveltia-cms.js', 'public/admin/sveltia-cms.js');
