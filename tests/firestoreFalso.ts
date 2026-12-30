// Firestore en memoria: solo lo que usan los endpoints de alertas.
type Datos = Record<string, any>;
export const colecciones: Record<string, Map<string, Datos>> = {
  alertas_suscriptores: new Map(),
  alertas_seguimientos: new Map(),
};
const leer = (v: any) => (typeof v?.getTime === 'function' ? { toMillis: () => v.getTime() } : v);

const coleccion = (docs: Map<string, Datos>) => {
  const doc = (id: string) => ({
    get: async () => ({ exists: docs.has(id), get: (campo: string) => leer(docs.get(id)?.[campo]) }),
    set: async (datos: Datos, { mergeFields }: { mergeFields?: string[]; merge?: boolean }) => {
      const campos = mergeFields ?? Object.keys(datos);
      docs.set(id, { ...docs.get(id), ...Object.fromEntries(campos.map((c) => [c, datos[c]])) });
    },
    update: async (datos: Datos) => {
      if (!docs.has(id)) throw new Error('no existe');
      const datosDoc = docs.get(id)!;
      for (const [ruta, valor] of Object.entries(datos)) {
        const partes = ruta.split('.');
        const ultimo = partes.pop()!;
        partes.reduce((nodo, parte) => nodo[parte], datosDoc)[ultimo] = valor;
      }
    },
    delete: async () => void docs.delete(id),
  });
  const where = (campo: string, _op: string, valor: unknown) => {
    const get = async () => {
      const lista = [...docs].filter(([, d]) => d[campo] === valor).map(([id]) => ({
        ref: doc(id),
        get: (c: string) => leer(docs.get(id)?.[c]),
      }));
      return { empty: lista.length === 0, size: lista.length, docs: lista };
    };
    return { get, limit: () => ({ get }) };
  };
  return { doc, where };
};

export const getAdminDb = () => ({ collection: (nombre: string) => coleccion(colecciones[nombre]) });

// En las pruebas la sesión es «sesion:correo».
export const correoDeSesion = async (token: string) => token.startsWith('sesion:') ? token.slice(7) : null;
