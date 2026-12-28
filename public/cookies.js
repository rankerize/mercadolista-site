// Aviso de cookies y permiso para Google. Lo carga GoogleAnalytics.astro en todas las páginas con Google.
// Los códigos marcados con `data-consent` solo se ejecutan si se eligió «Aceptar todas».
// Un botón con `data-cookies-cambiar` vuelve a abrir el aviso.
// Va en un archivo aparte: dentro de <head> empujaría <meta charset> más allá de los 1.024 bytes
// donde lo busca el navegador, y se dañarían los acentos.
(() => {
  const CLAVE = 'ml_cookie_consent_choice';
  const AVISO = `
    <div id="cookie-banner" class="cookie-banner" role="dialog" aria-live="polite" aria-label="Aviso de cookies">
      <div class="cookie-content">
        <div class="cookie-text">
          <p class="cookie-title">🍪 Tu privacidad y uso de cookies</p>
          <p class="cookie-desc">
            Con tu permiso, usamos cookies de Google para analizar el tráfico y personalizar anuncios. Las necesarias
            para que el sitio funcione están siempre activas. Más detalles en la
            <a href="/privacidad" target="_blank" rel="noopener noreferrer">Política de Privacidad</a>.
          </p>
        </div>
        <div class="cookie-actions">
          <button type="button" id="cookie-accept" class="btn-primary" style="padding: 0.5rem 1rem; font-size: 0.85rem;">Aceptar todas</button>
          <button type="button" id="cookie-necessary" class="ghost" style="padding: 0.5rem 0.85rem; font-size: 0.85rem;">Solo necesarias</button>
        </div>
      </div>
    </div>`;
  let googleActivo = false;

  function leerEleccion() {
    try {
      return localStorage.getItem(CLAVE);
    } catch {
      return null;
    }
  }

  function activarGoogle() {
    if (googleActivo) return;
    googleActivo = true;
    for (const inerte of document.querySelectorAll('script[data-consent]')) {
      const activo = document.createElement('script');
      for (const { name, value } of inerte.attributes) {
        if (name !== 'type' && name !== 'data-consent') activo.setAttribute(name, value);
      }
      activo.textContent = inerte.textContent;
      inerte.replaceWith(activo);
    }
  }

  /** Borra las cookies que Google dejó en este dominio. */
  function borrarCookiesGoogle() {
    const partes = location.hostname.split('.');
    const dominios = ['', ...partes.slice(0, -1).map((_, i) => `; domain=.${partes.slice(i).join('.')}`)];
    for (const cookie of document.cookie.split('; ')) {
      const nombre = cookie.split('=')[0];
      if (!/^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi)/.test(nombre)) continue;
      for (const dominio of dominios) document.cookie = `${nombre}=; max-age=0; path=/${dominio}`;
    }
  }

  function guardarEleccion(eleccion) {
    try {
      localStorage.setItem(CLAVE, eleccion);
    } catch {
      // Sin almacenamiento, la elección vale solo para esta página.
    }
    document.getElementById('cookie-banner')?.remove();
    if (eleccion === 'all') return activarGoogle();
    borrarCookiesGoogle();
    // Un código ya cargado no se puede detener: se recarga la página sin él.
    if (googleActivo) location.reload();
  }

  function mostrarAviso() {
    if (document.getElementById('cookie-banner')) return;
    document.body.insertAdjacentHTML('beforeend', AVISO);
    document.getElementById('cookie-accept').addEventListener('click', () => guardarEleccion('all'));
    document.getElementById('cookie-necessary').addEventListener('click', () => guardarEleccion('necessary'));
  }

  const eleccion = leerEleccion();
  if (eleccion === 'all') activarGoogle();
  // Quien ya había elegido «Solo necesarias» puede tener cookies de cuando el aviso no las detenía.
  else if (eleccion === 'necessary') borrarCookiesGoogle();
  else mostrarAviso();

  document.addEventListener('click', (event) => {
    if (event.target.closest?.('[data-cookies-cambiar]')) mostrarAviso();
  });
})();
