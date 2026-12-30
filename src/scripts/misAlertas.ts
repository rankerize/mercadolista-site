// Pestaña «Mis alertas de precio» del perfil.
import { auth } from '../lib/firebase';
import { cop } from '../lib/normalize';

interface Alerta {
  id: string;
  name: string;
  tienda: string;
  url: string;
  base: number;
  deseado: number;
  condicion: string;
}

const pedir = async (datos: Record<string, unknown>) => {
  const res = await fetch('/api/alertas/mias', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: await auth.currentUser?.getIdToken(), ...datos }),
  });
  return res.json();
};

/** Completa la columna «Actual», un producto a la vez. */
async function mostrarPreciosDeHoy(filas: [Alerta, HTMLElement][]) {
  for (const [alerta, celda] of filas) {
    if (!celda.isConnected) return; // se volvió a cargar la lista
    const hoy = (await pedir({ precioDe: alerta.id }).catch(() => null))?.hoy;
    celda.replaceChildren(
      nodo('strong', hoy && hoy.precio <= alerta.deseado ? 'alerta-cumple' : '', hoy ? cop(hoy.precio) : '—'),
      nodo('span', 'alerta-detalle', hoy ? `en ${hoy.tienda}` : 'No disponible'),
    );
  }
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
    const body = await pedir({ quitar });
    if (!body.ok) throw new Error(body.error);
    const alertas: Alerta[] = body.productos;
    estado.textContent = alertas.length
      ? ''
      : 'No sigues ningún producto. Pulsa «Avísame si baja» en el que te interese.';
    const actuales: [Alerta, HTMLElement][] = [];
    const filas = alertas.map((alerta) => {
      const fila = nodo('li', 'alerta-fila');
      const datos = nodo('div', '');
      const enlace = nodo('a', 'alerta-nombre', alerta.name) as HTMLAnchorElement;
      enlace.href = alerta.url;
      enlace.target = '_blank';
      enlace.rel = 'noreferrer';
      datos.append(enlace, nodo('span', 'alerta-detalle', `${alerta.tienda} · al empezar ${cop(alerta.base)}`));
      const boton = nodo('button', 'alerta-quitar', 'Eliminar') as HTMLButtonElement;
      boton.type = 'button';
      boton.addEventListener('click', () => {
        if (!confirm(`¿Dejar de seguir «${alerta.name}»?`)) return;
        boton.disabled = true;
        void cargarMisAlertas(alerta.id);
      });
      datos.append(boton);
      const actual = nodo('div', 'alerta-precio');
      actual.dataset.titulo = 'Actual';
      actual.append(nodo('span', 'alerta-detalle', 'Consultando…'));
      actuales.push([alerta, actual]);
      const deseado = nodo('div', 'alerta-precio');
      deseado.dataset.titulo = 'Deseado';
      deseado.append(nodo('strong', '', cop(alerta.deseado)), nodo('span', 'alerta-detalle', alerta.condicion));
      fila.append(datos, actual, deseado);
      return fila;
    });
    const titulos = nodo('li', 'alerta-fila alerta-titulos');
    titulos.append(nodo('span', '', 'Producto'), nodo('span', 'alerta-precio', 'Actual'), nodo('span', 'alerta-precio', 'Deseado'));
    lista.replaceChildren(...(filas.length ? [titulos, ...filas] : []));
    void mostrarPreciosDeHoy(actuales);
  } catch (error) {
    estado.textContent = error instanceof Error && error.message ? error.message : 'No pudimos conectar.';
    lista.querySelectorAll('button').forEach((b) => (b.disabled = false));
  }
}
