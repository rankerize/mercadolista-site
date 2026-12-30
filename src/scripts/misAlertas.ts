// Pestaña «Mis alertas de precio» del perfil.
import { auth } from '../lib/firebase';
import { cop } from '../lib/normalize';

interface Alerta {
  id: string;
  name: string;
  tienda: string;
  url: string;
  base: number;
  condicion: string;
}

const nodo = (tag: string, clase: string, texto = '') => {
  const el = document.createElement(tag);
  if (clase) el.className = clase;
  el.textContent = texto;
  return el;
};

export async function cargarMisAlertas(quitar?: string): Promise<void> {
  const estado = document.querySelector<HTMLElement>('#alerts-status')!;
  const lista = document.querySelector<HTMLElement>('#alerts-list')!;
  estado.textContent = quitar ? 'Quitando…' : 'Cargando…';
  try {
    const res = await fetch('/api/alertas/mias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: await auth.currentUser?.getIdToken(), quitar }),
    });
    const body = await res.json();
    if (!body.ok) throw new Error(body.error);
    const alertas: Alerta[] = body.productos;
    estado.textContent = alertas.length
      ? ''
      : 'No sigues ningún producto. Pulsa «Avísame si baja» en el que te interese.';
    lista.replaceChildren(...alertas.map((alerta) => {
      const fila = nodo('li', 'alerta-fila');
      const datos = nodo('div', '');
      const enlace = nodo('a', 'alerta-nombre', alerta.name) as HTMLAnchorElement;
      enlace.href = alerta.url;
      enlace.target = '_blank';
      enlace.rel = 'noreferrer';
      datos.append(
        enlace,
        nodo('span', 'alerta-detalle', `${alerta.tienda} · precio de partida ${cop(alerta.base)}`),
        nodo('span', 'alerta-detalle', `Te avisamos ${alerta.condicion}`),
      );
      const boton = nodo('button', 'alerta-quitar', 'Eliminar') as HTMLButtonElement;
      boton.type = 'button';
      boton.addEventListener('click', () => {
        if (!confirm(`¿Dejar de seguir «${alerta.name}»?`)) return;
        boton.disabled = true;
        void cargarMisAlertas(alerta.id);
      });
      fila.append(datos, boton);
      return fila;
    }));
  } catch (error) {
    estado.textContent = error instanceof Error && error.message ? error.message : 'No pudimos conectar.';
    lista.querySelectorAll('button').forEach((b) => (b.disabled = false));
  }
}
