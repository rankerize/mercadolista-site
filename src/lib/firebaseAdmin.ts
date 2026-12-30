// Firestore del lado del servidor (Firebase Admin SDK).
// Las reglas de seguridad no aplican a este SDK, así que la colección de
// alertas solo se toca desde el servidor. Credenciales: variable
// FIREBASE_SERVICE_ACCOUNT_JSON (contenido del JSON, tal cual o en base64) o
// FIREBASE_SERVICE_ACCOUNT_PATH (ruta al archivo JSON).
import { readFileSync } from 'node:fs';
import { getAuth } from 'firebase-admin/auth';
import { cert, getApp, getApps, initializeApp, type AppOptions } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

const PROJECT_ID = 'mercadologo';
let cached: Firestore | null = null;

function leerCredenciales(): AppOptions {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const ruta = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (json) {
    // En base64 los paneles de hosting no alteran los saltos de línea de la clave.
    const texto = json.trim().startsWith('{') ? json : Buffer.from(json, 'base64').toString('utf8');
    return { credential: cert(JSON.parse(texto)), projectId: PROJECT_ID };
  }
  if (ruta) {
    const contenido = JSON.parse(readFileSync(ruta, 'utf8'));
    return { credential: cert(contenido), projectId: PROJECT_ID };
  }
  throw new Error(
    'Falta FIREBASE_SERVICE_ACCOUNT_JSON o FIREBASE_SERVICE_ACCOUNT_PATH en el entorno'
  );
}

/** El correo de la sesión de Google, solo si el proveedor ya lo verificó. */
export async function correoDeSesion(idToken: string): Promise<string | null> {
  getAdminDb();
  try {
    const sesion = await getAuth(getApp()).verifyIdToken(idToken);
    return sesion.email_verified && sesion.email ? sesion.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function getAdminDb(): Firestore {
  if (cached) return cached;
  const app = getApps().length ? getApp() : initializeApp(leerCredenciales());
  cached = getFirestore(app);
  return cached;
}
