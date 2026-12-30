import { getViteConfig } from 'astro/config';

// Con la configuración de Astro las pruebas pueden armar una página .astro completa.
export default getViteConfig({ test: { exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'] } } as Parameters<typeof getViteConfig>[0]);
