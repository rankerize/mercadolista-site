import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const plantilla = (nombre: string) => readFileSync(`src/components/${nombre}.astro`, 'utf8').split('---').slice(2).join('---');
const analytics = plantilla('GoogleAnalytics');
const adsense = plantilla('GoogleAdSense');

describe('permiso de cookies', () => {
  it('ningún código de Google se ejecuta sin permiso', () => {
    const codigos = (analytics + adsense).match(/<script[^>]*>/g)!.filter((s) => !s.includes('/cookies.js'));
    expect(codigos).toHaveLength(3);
    for (const codigo of codigos) {
      expect(codigo).toContain('type="text/plain"');
      expect(codigo).toContain('data-consent');
    }
  });

  it('donde va Google va el aviso', () => {
    expect(analytics).toContain('src="/cookies.js"');
  });

  it('la cabecera queda corta para que el navegador encuentre <meta charset>', () => {
    // Debe aparecer en los primeros 1.024 bytes; estos códigos van antes en casi todas las páginas.
    expect(Buffer.byteLength(analytics + adsense)).toBeLessThan(900);
  });
});
