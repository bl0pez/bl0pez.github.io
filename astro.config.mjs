// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://blopezdev.com',
  // /marte carga three.js y compañía en un chunk aparte (solo en esa página): ~1,2 MB sin comprimir.
  vite: { build: { chunkSizeWarningLimit: 1300 } },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
      lastmod: new Date(),
    }),
  ],
});
