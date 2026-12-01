/**
 * Inicio de sesión con Google en Supabase, SOLO para desarrollo local.
 * Se activa con PUBLIC_AUTH_PROVIDER=supabase en .env.local. En la versión
 * compilada `import.meta.env.DEV` es false y la app sigue usando Firebase.
 */
import type { SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js';

export const SUPABASE_MODE =
  import.meta.env.DEV && import.meta.env.PUBLIC_AUTH_PROVIDER === 'supabase';

export const SUPABASE_PENDING_MESSAGE =
  'Esta función todavía no está disponible en el modo de prueba con Supabase.';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export function toAppUser(user: SupabaseUser): AppUser {
  const meta = user.user_metadata || {};
  return {
    uid: user.id,
    email: user.email || null,
    displayName: meta.full_name || meta.name || null,
    photoURL: meta.avatar_url || null,
  };
}

let clientPromise: Promise<SupabaseClient> | null = null;

export function getSupabaseClient(): Promise<SupabaseClient> {
  if (!clientPromise) {
    const url = import.meta.env.PUBLIC_SUPABASE_URL;
    const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      return Promise.reject(new Error('Faltan PUBLIC_SUPABASE_URL o PUBLIC_SUPABASE_ANON_KEY en .env.local'));
    }
    clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
      // PKCE: al volver de Google la URL trae un código de un solo uso, no los tokens.
      createClient(url, anonKey, { auth: { flowType: 'pkce' } })
    );
  }
  return clientPromise;
}

export async function supabaseLoginWithGoogle(): Promise<never> {
  const client = await getSupabaseClient();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
  // El navegador se va a Google: quien llamó no debe continuar.
  return new Promise<never>(() => {});
}

export async function supabaseLogout(): Promise<void> {
  const client = await getSupabaseClient();
  const { error } = await client.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export function supabaseSubscribeAuth(callback: (user: AppUser | null) => void): () => void {
  let cancelled = false;
  let unsubscribe = () => {};
  let lastUid: string | null | undefined;

  getSupabaseClient()
    .then((client) => {
      if (cancelled) return;
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        const uid = session?.user.id ?? null;
        // Como en Firebase: solo avisa cuando cambia la persona.
        if (uid === lastUid) return;
        lastUid = uid;
        // Fuera del callback de Supabase, para no bloquear su cliente.
        setTimeout(() => {
          if (!cancelled) callback(session ? toAppUser(session.user) : null);
        }, 0);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    })
    .catch((err) => {
      console.error('No se pudo iniciar Supabase:', err);
      if (!cancelled) callback(null);
    });

  return () => {
    cancelled = true;
    unsubscribe();
  };
}
