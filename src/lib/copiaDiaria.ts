// Datos de las tiendas que el servidor renueva una vez al día, sin base de datos ni cron.
// Arranca con una copia versionada y la reemplaza en memoria cuando envejece.
const HORA = 60 * 60 * 1000;
const RENOVAR = 24 * HORA;
const ESPERAR = 48 * HORA; // tan vieja que vale la pena esperar un momento a la nueva
const VENCIDA = 7 * 24 * HORA; // no se muestra
const REINTENTO = HORA / 2;
const ESPERA_MAX = 2500;

/** Devuelve una función que entrega la copia vigente, o null si ya no hay una reciente. */
export function copiaDiaria<T extends { medido_en: string }>(nombre: string, inicial: T, consultar: () => Promise<T>) {
  let copia = inicial;
  let enCurso: Promise<void> | null = null;
  let ultimoIntento = 0;
  const edad = () => Date.now() - Date.parse(copia.medido_en);

  function renovar(): Promise<void> {
    if (enCurso) return enCurso;
    if (Date.now() - ultimoIntento < REINTENTO) return Promise.resolve();
    ultimoIntento = Date.now();
    enCurso = consultar()
      .then((nueva) => { copia = nueva; })
      .catch((err) => console.error(`[home] No se pudo renovar ${nombre}:`, err instanceof Error ? err.message : err))
      .finally(() => { enCurso = null; });
    return enCurso;
  }

  return async (): Promise<T | null> => {
    if (edad() > RENOVAR) {
      const pendiente = renovar();
      if (edad() > ESPERAR) await Promise.race([pendiente, new Promise((r) => setTimeout(r, ESPERA_MAX))]);
    }
    return edad() < VENCIDA ? copia : null;
  };
}

export const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
