import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  setDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  onSnapshot,
} from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import {
  SUPABASE_MODE,
  SUPABASE_PENDING_MESSAGE,
  supabaseLoginWithGoogle,
  supabaseLogout,
  supabaseSubscribeAuth,
} from './supabaseAuth';

/** En modo Supabase las listas y perfiles aún no existen: nunca deben tocar Firebase. */
function assertNotSupabase(): void {
  if (SUPABASE_MODE) throw new Error(SUPABASE_PENDING_MESSAGE);
}

export interface ListItemData {
  nombre: string;
  marca: string;
  formato: 'gramos' | 'mililitros' | 'unidades';
  cantidad: number;
  comprado?: boolean;
  addedBy?: string;
  addedById?: string;
}

export interface CollaboratorInfo {
  uid: string;
  name: string;
  email?: string;
}

export interface SavedList {
  id: string;
  nombre: string;
  ciudad: string;
  items: ListItemData[];
  ownerId: string;
  ownerName?: string;
  ownerEmail?: string;
  collaboratorIds?: string[];
  collaborators?: CollaboratorInfo[];
  sharedWithEmails?: string[];
  isOwner?: boolean;
  tipo?: 'mercado' | 'receta';
  porciones?: number;
  descripcion?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface UserProfileData {
  uid: string;
  nombre?: string;
  email?: string;
  telefono?: string;
  ciudadPrincipal?: string;
  direccionPrincipal?: string;
  barrioPrincipal?: string;
  direccionSecundaria?: string;
  barrioSecundario?: string;
  notasUbicacion?: string;
  updatedAt?: any;
}

export async function loginWithGoogle(): Promise<User> {
  if (SUPABASE_MODE) return (await supabaseLoginWithGoogle()) as User;
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function loginWithEmail(email: string, pass: string): Promise<User> {
  assertNotSupabase();
  const result = await signInWithEmailAndPassword(auth, email, pass);
  return result.user;
}

export async function registerWithEmail(nombre: string, email: string, pass: string): Promise<User> {
  assertNotSupabase();
  const result = await createUserWithEmailAndPassword(auth, email, pass);
  if (result.user) {
    await updateProfile(result.user, { displayName: nombre });
  }
  return result.user;
}

export async function logoutUser(): Promise<void> {
  if (SUPABASE_MODE) return supabaseLogout();
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void) {
  if (SUPABASE_MODE) return supabaseSubscribeAuth((user) => callback(user as unknown as User | null));
  return onAuthStateChanged(auth, callback);
}

const LISTS_COLLECTION = 'shared_lists';

export async function getListById(listId: string): Promise<SavedList | null> {
  if (SUPABASE_MODE) return null;
  try {
    const docRef = doc(db, LISTS_COLLECTION, listId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      nombre: data.nombre || 'Sin título',
      ciudad: data.ciudad || 'bogota',
      items: data.items || [],
      ownerId: data.ownerId || '',
      ownerName: data.ownerName || 'Usuario',
      ownerEmail: data.ownerEmail || '',
      collaboratorIds: data.collaboratorIds || [],
      collaborators: data.collaborators || [],
      sharedWithEmails: data.sharedWithEmails || [],
      tipo: (data.tipo as 'mercado' | 'receta') || 'mercado',
      porciones: data.porciones ? Number(data.porciones) : undefined,
      descripcion: data.descripcion || undefined,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  } catch (err) {
    console.error('Error fetching list by ID:', err);
    return null;
  }
}

export async function getUserLists(userId: string, userEmail?: string | null): Promise<SavedList[]> {
  if (SUPABASE_MODE) return [];
  const listsMap = new Map<string, SavedList>();
  const listsRef = collection(db, LISTS_COLLECTION);

  // 1. Listas donde soy el dueño
  try {
    const qOwner = query(listsRef, where('ownerId', '==', userId));
    const snapOwner = await getDocs(qOwner);
    snapOwner.forEach((d) => {
      const data = d.data();
      listsMap.set(d.id, {
        id: d.id,
        nombre: data.nombre || 'Sin título',
        ciudad: data.ciudad || 'bogota',
        items: data.items || [],
        ownerId: data.ownerId,
        ownerName: data.ownerName || 'Tú',
        ownerEmail: data.ownerEmail,
        collaboratorIds: data.collaboratorIds || [],
        collaborators: data.collaborators || [],
        sharedWithEmails: data.sharedWithEmails || [],
        isOwner: true,
        tipo: (data.tipo as 'mercado' | 'receta') || 'mercado',
        porciones: data.porciones ? Number(data.porciones) : undefined,
        descripcion: data.descripcion || undefined,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      });
    });
  } catch (err) {
    console.error('Error fetching owned lists:', err);
  }

  // 2. Listas donde soy colaborador por ID
  try {
    const qCollab = query(listsRef, where('collaboratorIds', 'array-contains', userId));
    const snapCollab = await getDocs(qCollab);
    snapCollab.forEach((d) => {
      if (!listsMap.has(d.id)) {
        const data = d.data();
        listsMap.set(d.id, {
          id: d.id,
          nombre: data.nombre || 'Sin título',
          ciudad: data.ciudad || 'bogota',
          items: data.items || [],
          ownerId: data.ownerId,
          ownerName: data.ownerName || 'Pareja / Familiar',
          ownerEmail: data.ownerEmail,
          collaboratorIds: data.collaboratorIds || [],
          collaborators: data.collaborators || [],
          sharedWithEmails: data.sharedWithEmails || [],
          isOwner: false,
          tipo: (data.tipo as 'mercado' | 'receta') || 'mercado',
          porciones: data.porciones ? Number(data.porciones) : undefined,
          descripcion: data.descripcion || undefined,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        });
      }
    });
  } catch (err) {
    console.error('Error fetching collaborated lists:', err);
  }

  // 3. Listas compartidas con mi correo electrónico
  if (userEmail) {
    try {
      const cleanEmail = userEmail.toLowerCase().trim();
      const qEmail = query(listsRef, where('sharedWithEmails', 'array-contains', cleanEmail));
      const snapEmail = await getDocs(qEmail);
      snapEmail.forEach((d) => {
        if (!listsMap.has(d.id)) {
          const data = d.data();
          listsMap.set(d.id, {
            id: d.id,
            nombre: data.nombre || 'Sin título',
            ciudad: data.ciudad || 'bogota',
            items: data.items || [],
            ownerId: data.ownerId,
            ownerName: data.ownerName || 'Pareja / Familiar',
            ownerEmail: data.ownerEmail,
            collaboratorIds: data.collaboratorIds || [],
            collaborators: data.collaborators || [],
            sharedWithEmails: data.sharedWithEmails || [],
            isOwner: false,
            tipo: (data.tipo as 'mercado' | 'receta') || 'mercado',
            porciones: data.porciones ? Number(data.porciones) : undefined,
            descripcion: data.descripcion || undefined,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          });
        }
      });
    } catch (err) {
      console.warn('Error fetching shared lists by email:', err);
    }
  }

  // 4. Fallback: Listas de la subcolección anterior users/{userId}/lists
  try {
    const legacyRef = collection(db, 'users', userId, 'lists');
    const snapLegacy = await getDocs(legacyRef);
    snapLegacy.forEach((d) => {
      if (!listsMap.has(d.id)) {
        const data = d.data();
        listsMap.set(d.id, {
          id: d.id,
          nombre: data.nombre || 'Sin título',
          ciudad: data.ciudad || 'bogota',
          items: data.items || [],
          ownerId: userId,
          ownerName: 'Tú',
          ownerEmail: userEmail || '',
          collaboratorIds: [userId],
          collaborators: [{ uid: userId, name: 'Tú', email: userEmail || '' }],
          sharedWithEmails: [],
          isOwner: true,
          tipo: 'mercado',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        });
      }
    });
  } catch (err) {
    console.warn('Fallback users/lists check:', err);
  }

  const result = Array.from(listsMap.values());
  // Ordenar por fecha de actualización o creación
  result.sort((a, b) => {
    const timeA = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
    const timeB = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
    return timeB - timeA;
  });

  return result;
}

export async function saveUserList(
  userId: string,
  listData: {
    nombre: string;
    ciudad: string;
    items: ListItemData[];
    tipo?: 'mercado' | 'receta';
    porciones?: number;
    descripcion?: string;
  },
  listId?: string,
  userProfile?: { displayName?: string | null; email?: string | null }
): Promise<SavedList> {
  assertNotSupabase();
  const listsRef = collection(db, LISTS_COLLECTION);
  const myName = userProfile?.displayName || userProfile?.email?.split('@')[0] || 'Tú';
  const myEmail = userProfile?.email || '';
  const userCollab: CollaboratorInfo = {
    uid: userId,
    name: myName,
    email: myEmail,
  };

  const sanitizedItems: ListItemData[] = listData.items.map((item) => {
    const clean: ListItemData = {
      nombre: item.nombre || '',
      marca: item.marca || 'TODAS',
      formato: item.formato || 'unidades',
      cantidad: Number(item.cantidad) || 1,
      comprado: Boolean(item.comprado),
    };
    if (item.addedBy) clean.addedBy = item.addedBy;
    if (item.addedById) clean.addedById = item.addedById;
    return clean;
  });

  const tipo = listData.tipo || 'mercado';
  const cleanListData: any = {
    nombre: listData.nombre,
    ciudad: listData.ciudad,
    tipo,
    items: sanitizedItems,
  };
  if (listData.porciones) cleanListData.porciones = Number(listData.porciones);
  if (listData.descripcion) cleanListData.descripcion = listData.descripcion;

  if (listId) {
    const docRef = doc(db, LISTS_COLLECTION, listId);
    const updatePayload: Record<string, any> = {
      ...cleanListData,
      collaboratorIds: arrayUnion(userId),
      collaborators: arrayUnion(userCollab),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(docRef, updatePayload);
    return {
      id: listId,
      ...cleanListData,
      ownerId: userId,
      collaborators: [userCollab],
      isOwner: true,
    };
  } else {
    const payload = {
      ...cleanListData,
      ownerId: userId,
      ownerName: myName,
      ownerEmail: myEmail,
      collaboratorIds: [userId],
      collaborators: [userCollab],
      sharedWithEmails: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(listsRef, payload);
    return {
      id: docRef.id,
      ...payload,
      isOwner: true,
    };
  }
}

export async function joinSharedList(listId: string, user: User): Promise<boolean> {
  if (SUPABASE_MODE) return false;
  try {
    const docRef = doc(db, LISTS_COLLECTION, listId);
    const collabInfo: CollaboratorInfo = {
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Pareja / Familiar',
      email: user.email || '',
    };
    const updates: Record<string, any> = {
      collaboratorIds: arrayUnion(user.uid),
      collaborators: arrayUnion(collabInfo),
    };
    if (user.email) {
      updates.sharedWithEmails = arrayUnion(user.email.toLowerCase().trim());
    }
    await updateDoc(docRef, updates);
    return true;
  } catch (err) {
    console.error('Error joining shared list:', err);
    return false;
  }
}

export async function shareListWithEmail(listId: string, targetEmail: string): Promise<void> {
  assertNotSupabase();
  const cleanEmail = targetEmail.toLowerCase().trim();
  const docRef = doc(db, LISTS_COLLECTION, listId);
  await updateDoc(docRef, {
    sharedWithEmails: arrayUnion(cleanEmail),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteUserList(userId: string, listId: string, isOwner = true): Promise<void> {
  assertNotSupabase();
  const docRef = doc(db, LISTS_COLLECTION, listId);
  if (isOwner) {
    await deleteDoc(docRef);
  } else {
    // Si no es el dueño, solo se desvincula de los colaboradores
    await updateDoc(docRef, {
      collaboratorIds: arrayRemove(userId),
    });
  }
}

export function subscribeList(listId: string, callback: (list: SavedList | null) => void) {
  if (SUPABASE_MODE) return () => {};
  const docRef = doc(db, LISTS_COLLECTION, listId);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      const data = snap.data();
      callback({
        id: snap.id,
        nombre: data.nombre || 'Sin título',
        ciudad: data.ciudad || 'bogota',
        items: data.items || [],
        ownerId: data.ownerId || '',
        ownerName: data.ownerName || 'Usuario',
        ownerEmail: data.ownerEmail || '',
        collaboratorIds: data.collaboratorIds || [],
        collaborators: data.collaborators || [],
        sharedWithEmails: data.sharedWithEmails || [],
        tipo: (data.tipo as 'mercado' | 'receta') || 'mercado',
        porciones: data.porciones ? Number(data.porciones) : undefined,
        descripcion: data.descripcion || undefined,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      });
    },
    (err) => {
      console.warn('Error en suscripción en tiempo real de la lista:', err);
    }
  );
}

export async function toggleItemBought(listId: string, itemIndex: number, comprado: boolean): Promise<void> {
  assertNotSupabase();
  const docRef = doc(db, LISTS_COLLECTION, listId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return;
  const data = snap.data();
  const items = [...(data.items || [])];
  if (items[itemIndex]) {
    items[itemIndex] = { ...items[itemIndex], comprado };
    await updateDoc(docRef, {
      items,
      updatedAt: serverTimestamp(),
    });
  }
}

export function subscribeUserLists(
  userId: string,
  userEmail: string | null | undefined,
  callback: (lists: SavedList[]) => void
): () => void {
  if (SUPABASE_MODE) {
    callback([]);
    return () => {};
  }
  const listsRef = collection(db, LISTS_COLLECTION);
  const listsMap = new Map<string, SavedList>();

  function notify() {
    const result = Array.from(listsMap.values());
    result.sort((a, b) => {
      const timeA = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
      const timeB = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
      return timeB - timeA;
    });
    callback(result);
  }

  const qOwner = query(listsRef, where('ownerId', '==', userId));
  const unsubOwner = onSnapshot(
    qOwner,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === 'removed') {
          listsMap.delete(change.doc.id);
        } else {
          const data = change.doc.data();
          listsMap.set(change.doc.id, {
            id: change.doc.id,
            nombre: data.nombre || 'Sin título',
            ciudad: data.ciudad || 'bogota',
            items: data.items || [],
            ownerId: data.ownerId,
            ownerName: data.ownerName || 'Tú',
            ownerEmail: data.ownerEmail,
            collaboratorIds: data.collaboratorIds || [],
            collaborators: data.collaborators || [],
            sharedWithEmails: data.sharedWithEmails || [],
            isOwner: true,
            tipo: (data.tipo as 'mercado' | 'receta') || 'mercado',
            porciones: data.porciones ? Number(data.porciones) : undefined,
            descripcion: data.descripcion || undefined,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          });
        }
      });
      notify();
    },
    (err) => console.warn('Error en subscribeUserLists (owner):', err)
  );

  const qCollab = query(listsRef, where('collaboratorIds', 'array-contains', userId));
  const unsubCollab = onSnapshot(
    qCollab,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === 'removed') {
          const existing = listsMap.get(change.doc.id);
          if (existing && !existing.isOwner) {
            listsMap.delete(change.doc.id);
          }
        } else {
          const data = change.doc.data();
          if (data.ownerId !== userId) {
            listsMap.set(change.doc.id, {
              id: change.doc.id,
              nombre: data.nombre || 'Sin título',
              ciudad: data.ciudad || 'bogota',
              items: data.items || [],
              ownerId: data.ownerId,
              ownerName: data.ownerName || 'Pareja / Familiar',
              ownerEmail: data.ownerEmail,
              collaboratorIds: data.collaboratorIds || [],
              collaborators: data.collaborators || [],
              sharedWithEmails: data.sharedWithEmails || [],
              isOwner: false,
              tipo: (data.tipo as 'mercado' | 'receta') || 'mercado',
              porciones: data.porciones ? Number(data.porciones) : undefined,
              descripcion: data.descripcion || undefined,
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            });
          }
        }
      });
      notify();
    },
    (err) => console.warn('Error en subscribeUserLists (collab):', err)
  );

  return () => {
    unsubOwner();
    unsubCollab();
  };
}

/**
 * Obtiene los datos del perfil de usuario (direcciones, teléfono, ciudad principal).
 */
export async function getUserProfile(uid: string): Promise<UserProfileData | null> {
  if (SUPABASE_MODE) return null;
  try {
    const profileRef = doc(db, 'user_profiles', uid);
    const snap = await getDoc(profileRef);
    if (!snap.exists()) return null;
    return snap.data() as UserProfileData;
  } catch (err) {
    console.warn('Error al obtener perfil de usuario:', err);
    return null;
  }
}

/**
 * Guarda o actualiza los datos del perfil de usuario (dirección principal, secundaria, teléfono, ciudad).
 */
export async function saveUserProfile(uid: string, profile: Partial<UserProfileData>): Promise<void> {
  assertNotSupabase();
  const profileRef = doc(db, 'user_profiles', uid);
  await setDoc(
    profileRef,
    {
      ...profile,
      uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}



