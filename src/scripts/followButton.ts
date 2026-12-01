/** Botón «Seguir producto». Solo se usa en el modo de prueba con Supabase. */
import { followOffer, type FollowableOffer } from '../lib/tracking';
import { supabaseLoginWithGoogle } from '../lib/supabaseAuth';
import { escapeHtml } from '../lib/normalize';

const LABEL = '🔔 Seguir producto';

function payload(offer: any): string {
  const { store_id, store_name, name, brand, ean, url, image, price } = offer;
  return JSON.stringify({ store_id, store_name, name, brand, ean, url, image, price });
}

export function createFollowButton(offer: FollowableOffer | any, city: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-follow';
  button.dataset.follow = payload(offer);
  button.dataset.city = city;
  button.textContent = LABEL;
  return button;
}

/** Para las plantillas de texto de la página de resultados. */
export function followButtonMarkup(offer: any, city: string): string {
  return `<button type="button" class="btn-follow" data-follow="${escapeHtml(payload(offer))}" data-city="${escapeHtml(city)}">${LABEL}</button>`;
}

async function handle(button: HTMLButtonElement) {
  if (button.dataset.state === 'followed') {
    window.location.href = '/seguidos';
    return;
  }
  button.disabled = true;
  button.textContent = 'Guardando…';
  try {
    const offer = JSON.parse(button.dataset.follow || '{}') as FollowableOffer;
    const result = await followOffer(offer, button.dataset.city || 'bogota');
    if (result === 'login-required') {
      button.textContent = 'Abriendo Google…';
      await supabaseLoginWithGoogle();
      return;
    }
    button.dataset.state = 'followed';
    button.textContent = result === 'already' ? '✓ Ya lo sigues · Ver' : '✓ Siguiendo · Ver';
    button.disabled = false;
  } catch (err) {
    button.textContent = err instanceof Error ? err.message : 'No se pudo guardar';
    button.disabled = false;
  }
}

let started = false;

export function initFollowButtons(): void {
  if (started) return;
  started = true;
  const style = document.createElement('style');
  style.textContent = `
    .btn-follow { margin-top: .4rem; width: 100%; flex-basis: 100%; grid-column: 1 / -1; cursor: pointer;
      border: 1px solid currentColor; border-radius: 8px; background: transparent; color: #1f5c45;
      font: inherit; font-size: .8rem; font-weight: 600; padding: .4rem .6rem; }
    .btn-follow:disabled { opacity: .6; cursor: default; }
    .card-actions:has(.btn-follow), .sidebar-verdict-actions:has(.btn-follow) { flex-wrap: wrap; }
  `;
  document.head.append(style);
  // En fase de captura, para que la tarjeta no reciba el mismo clic.
  document.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('button.btn-follow');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    void handle(button);
  }, true);
}
