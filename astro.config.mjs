import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

// En local, las claves de .env llegan a process.env, que es donde las leen los endpoints.
// En Hostinger no hay .env: usa las variables del panel, que siempre tienen prioridad.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  site: 'https://mercadolista.com',
  output: 'server',
  // Astro 7 quita por defecto los espacios entre etiquetas y pega palabras; `true` los conserva.
  compressHTML: true,
  adapter: node({
    mode: 'standalone',
  }),
  server: {
    port: Number(process.env.PORT) || 8765,
    host: process.env.HOST || '0.0.0.0',
  },
});
