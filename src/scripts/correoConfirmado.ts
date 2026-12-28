// Correo ya confirmado en este navegador: permite seguir más productos sin confirmar cada uno.
const LLAVE = 'mercadolista_avisos';

export interface CorreoConfirmado {
  email: string;
  clave: string;
}

export function leerCorreoConfirmado(): CorreoConfirmado | null {
  try {
    const dato = JSON.parse(localStorage.getItem(LLAVE) || 'null');
    return dato?.email && dato?.clave ? dato : null;
  } catch {
    return null;
  }
}

export function guardarCorreoConfirmado(dato: CorreoConfirmado | null) {
  try {
    if (dato) localStorage.setItem(LLAVE, JSON.stringify(dato));
    else localStorage.removeItem(LLAVE);
  } catch { /* sin almacenamiento: se confirmará cada producto */ }
}
