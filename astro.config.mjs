// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Los juegos son archivos ya compilados en public/, así que el mapa del sitio no los ve solo.
const juegos = ['carritos-de-barrio', 'licencia-moto', 'marte-survivor', 'ultimo-faro', 'lluvia-de-estrellas'];

// https://astro.build/config
export default defineConfig({
  site: 'https://blopezdev.com',
  // /marte carga three.js y compañía en un chunk aparte (solo en esa página): ~1,2 MB sin comprimir.
  vite: { build: { chunkSizeWarningLimit: 1300 } },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
      customPages: juegos.map((j) => `https://blopezdev.com/juegos/${j}/`),
    }),
  ],
});
