// La ciudad elegida, una sola para todo el sitio.
const CLAVE = 'comparador-ciudad';
const PREGUNTADA = 'ciudad-preguntada';

/** Copia en una cookie para que el servidor arme el inicio con los precios de esa ciudad. */
export function anotarCookie(id: string): void {
  document.cookie = `ciudad=${encodeURIComponent(id)}; path=/; max-age=31536000; samesite=lax`;
}

/** null si la persona todavía no ha elegido. */
export function ciudadGuardada(): string | null {
  try {
    // Las categorías la guardaban con otro nombre.
    return localStorage.getItem(CLAVE) || localStorage.getItem('mercadolista_city');
  } catch {
    return null;
  }
}

/** Guarda la ciudad y avisa a la página con el evento `ciudad`. */
export function guardarCiudad(id: string): void {
  const antes = ciudadGuardada();
  try {
    localStorage.setItem(CLAVE, id);
    localStorage.removeItem('mercadolista_city');
  } catch {
    // Sin almacenamiento la elección vale solo para esta página.
  }
  anotarCookie(id);
  if (antes !== id) document.dispatchEvent(new CustomEvent('ciudad', { detail: id }));
}

export function yaSePregunto(): boolean {
  try {
    return Boolean(ciudadGuardada() || localStorage.getItem(PREGUNTADA));
  } catch {
    return true;
  }
}

export function marcarPreguntada(): void {
  try {
    localStorage.setItem(PREGUNTADA, '1');
  } catch {
    // Se volverá a preguntar en la próxima visita.
  }
}

/**
 * Para páginas con precios armados en el servidor (`<body data-ciudad>`): si la ciudad cambia, vuelve a pedirlas.
 * `enReposo` evita recargar cuando hay algo a medias; los precios siguen diciendo de qué ciudad son.
 */
export function recargarPorCiudad(enReposo: () => boolean = () => true): void {
  const actualizar = (id: string) => {
    if (id === document.body.dataset.ciudad) return;
    anotarCookie(id);
    // Sin cookies el servidor no se entera y recargar no serviría.
    if (enReposo() && document.cookie.includes(`ciudad=${id}`)) location.reload();
  };
  const guardada = ciudadGuardada();
  if (guardada) actualizar(guardada);
  document.addEventListener('ciudad', (e) => actualizar((e as CustomEvent<string>).detail));
}
