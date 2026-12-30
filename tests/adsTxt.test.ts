import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('ads.txt autoriza la misma cuenta que usa el sitio', () => {
  const cuenta = readFileSync('src/components/GoogleAdSense.astro', 'utf8').match(/content="ca-(pub-\d{16})"/)![1];
  expect(readFileSync('public/ads.txt', 'utf8').trim()).toBe(`google.com, ${cuenta}, DIRECT, f08c47fec0942fa0`);
});
