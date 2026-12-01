import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const firestore = vi.hoisted(() => {
  const names = ['collection', 'doc', 'addDoc', 'updateDoc', 'deleteDoc', 'getDoc', 'setDoc',
    'getDocs', 'query', 'where', 'serverTimestamp', 'arrayUnion', 'arrayRemove', 'onSnapshot'];
  return Object.fromEntries(names.map((n) => [n, vi.fn(() => ({}))])) as Record<string, ReturnType<typeof vi.fn>>;
});
const firebaseAuthSdk = vi.hoisted(() => ({
  signInWithPopup: vi.fn(async () => ({ user: { uid: 'firebase' } })),
  signInWithEmailAndPassword: vi.fn(), createUserWithEmailAndPassword: vi.fn(),
  updateProfile: vi.fn(), signOut: vi.fn(), onAuthStateChanged: vi.fn(() => () => {}),
}));
const supabase = vi.hoisted(() => {
  const auth = {
    signInWithOAuth: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => ({ error: null })),
    onAuthStateChange: vi.fn(),
  };
  return { auth, createClient: vi.fn(() => ({ auth })) };
});

vi.mock('firebase/firestore', () => firestore);
vi.mock('firebase/auth', () => firebaseAuthSdk);
vi.mock('../src/lib/firebase', () => ({ auth: {}, db: {}, googleProvider: {} }));
vi.mock('@supabase/supabase-js', () => ({ createClient: supabase.createClient }));

async function load(provider: string) {
  vi.resetModules();
  vi.stubEnv('PUBLIC_AUTH_PROVIDER', provider);
  vi.stubEnv('PUBLIC_SUPABASE_URL', 'https://supabase.prueba.test');
  vi.stubEnv('PUBLIC_SUPABASE_ANON_KEY', 'clave-de-prueba');
  return import('../src/lib/firebaseAuth');
}

const firestoreCalls = () => Object.values(firestore).reduce((n, f) => n + f.mock.calls.length, 0);

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { location: { origin: 'http://localhost:3001', pathname: '/perfil' } });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('modo Firebase (por defecto)', () => {
  it('sigue entrando con Firebase y no crea un cliente de Supabase', async () => {
    const api = await load('');
    await api.loginWithGoogle();
    api.subscribeAuth(() => {});
    expect(firebaseAuthSdk.signInWithPopup).toHaveBeenCalledOnce();
    expect(firebaseAuthSdk.onAuthStateChanged).toHaveBeenCalledOnce();
    expect(supabase.createClient).not.toHaveBeenCalled();
  });
});

describe('modo Supabase local', () => {
  it('ninguna función de listas o perfiles toca Firestore', async () => {
    const api = await load('supabase');
    expect(await api.getListById('x')).toBeNull();
    expect(await api.getUserLists('u', 'a@prueba.test')).toEqual([]);
    expect(await api.joinSharedList('x', { uid: 'u' } as never)).toBe(false);
    expect(await api.getUserProfile('u')).toBeNull();
    api.subscribeList('x', () => {})();
    const seen: unknown[] = [];
    api.subscribeUserLists('u', null, (lists) => seen.push(lists))();
    expect(seen).toEqual([[]]);
    await expect(api.saveUserList('u', { nombre: 'n', ciudad: 'bogota', items: [] })).rejects.toThrow(/Supabase/);
    await expect(api.shareListWithEmail('x', 'a@prueba.test')).rejects.toThrow(/Supabase/);
    await expect(api.deleteUserList('u', 'x')).rejects.toThrow(/Supabase/);
    await expect(api.toggleItemBought('x', 0, true)).rejects.toThrow(/Supabase/);
    await expect(api.saveUserProfile('u', {})).rejects.toThrow(/Supabase/);
    expect(firestoreCalls()).toBe(0);
  });

  it('no permite cuentas con contraseña en Firebase', async () => {
    const api = await load('supabase');
    await expect(api.loginWithEmail('a@prueba.test', 'x')).rejects.toThrow(/Supabase/);
    await expect(api.registerWithEmail('A', 'a@prueba.test', 'x')).rejects.toThrow(/Supabase/);
    expect(firebaseAuthSdk.signInWithEmailAndPassword).not.toHaveBeenCalled();
    expect(firebaseAuthSdk.createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('entra con Google usando PKCE y vuelve a la misma página', async () => {
    const api = await load('supabase');
    void api.loginWithGoogle();
    await vi.waitFor(() => expect(supabase.auth.signInWithOAuth).toHaveBeenCalledOnce());
    expect(supabase.createClient).toHaveBeenCalledWith(
      'https://supabase.prueba.test', 'clave-de-prueba', { auth: { flowType: 'pkce' } });
    expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith(expect.objectContaining({
      provider: 'google',
      options: expect.objectContaining({ redirectTo: 'http://localhost:3001/perfil' }),
    }));
    expect(firebaseAuthSdk.signInWithPopup).not.toHaveBeenCalled();
  });

  it('entrega el usuario como lo espera la app y solo cuando cambia', async () => {
    const unsubscribe = vi.fn();
    let emit: (event: string, session: unknown) => void = () => {};
    supabase.auth.onAuthStateChange.mockImplementation((cb: typeof emit) => {
      emit = cb;
      return { data: { subscription: { unsubscribe } } };
    });
    const api = await load('supabase');
    const seen: unknown[] = [];
    const stop = api.subscribeAuth((u) => seen.push(u));
    await vi.waitFor(() => expect(supabase.auth.onAuthStateChange).toHaveBeenCalled());
    const session = { user: { id: 'u1', email: 'a@prueba.test', user_metadata: { full_name: 'Ana' } } };
    emit('INITIAL_SESSION', session);
    emit('TOKEN_REFRESHED', session);
    emit('SIGNED_OUT', null);
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    expect(seen).toEqual([{ uid: 'u1', email: 'a@prueba.test', displayName: 'Ana', photoURL: null }, null]);
    stop();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
