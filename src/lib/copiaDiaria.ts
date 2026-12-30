// Datos de las tiendas que el servidor renueva una vez al día, sin base de datos ni cron.
// Arranca con una copia versionada y la reemplaza en memoria cuando ya no es de hoy (hora de Bogotá).
const HORA = 60 * 60 * 1000;
const ESPERAR = 48 * HORA; // tan vieja que vale la pena esperar un momento a la nueva
const VENCIDA = 7 * 24 * HORA; // no se muestra
const REINTENTO = HORA / 6;
const REVISAR = HORA / 12;
const ESPERA_MAX = 2500;

// Las renovaciones van una tras otra: varias a la vez hacen que las tiendas respondan con error 500.
let fila: Promise<unknown> = Promise.resolve();

const dia = (fecha: Date | string) => new Date(fecha).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
export const esDeHoy = (iso: string) => dia(iso) === dia(new Date());

/**
 * Devuelve una función que entrega la copia vigente, o null si ya no hay una reciente.
 * `adelantar`: si alguien la pidió en los últimos dos días, se renueva sola al empezar el día,
 * sin esperar a la primera visita, que si no vería los precios de ayer.
 */
export function copiaDiaria<T extends { medido_en: string }>(
  nombre: string,
  inicial: T,
  consultar: (previa: T) => Promise<T>,
  { adelantar = false } = {},
) {
  let copia = inicial;
  let enCurso: Promise<void> | null = null;
  let ultimoIntento = 0;
  let pedida = 0;
  const edad = () => Date.now() - Date.parse(copia.medido_en);

  function renovar(): Promise<void> {
    if (enCurso) return enCurso;
    if (Date.now() - ultimoIntento < REINTENTO) return Promise.resolve();
    ultimoIntento = Date.now();
    const turno = fila.then(() => consultar(copia));
    fila = turno.catch(() => {});
    enCurso = turno
      .then((nueva) => { copia = nueva; })
      .catch((err) => console.error(`[home] No se pudo renovar ${nombre}:`, err instanceof Error ? err.message : err))
      .finally(() => { enCurso = null; });
    return enCurso;
  }

  if (adelantar) {
    setInterval(() => {
      if (Date.now() - pedida < ESPERAR && !esDeHoy(copia.medido_en)) void renovar();
    }, REVISAR).unref();
  }

  return async (): Promise<T | null> => {
    pedida = Date.now();
    if (!esDeHoy(copia.medido_en)) {
      const pendiente = renovar();
      if (edad() > ESPERAR) await Promise.race([pendiente, new Promise((r) => setTimeout(r, ESPERA_MAX))]);
    }
    return vencida(copia.medido_en) ? null : copia;
  };
}

export const vencida = (iso: string) => !(Date.now() - Date.parse(iso) < VENCIDA);

export const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
