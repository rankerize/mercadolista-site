// La cuenta de Google y el botón «Lista» de la barra, fuera del inicio (allí lo hace app.ts).
import { loginWithGoogle, logoutUser, subscribeAuth } from '../lib/firebaseAuth';

export function initNavCuenta(): void {
  const entrar = document.querySelector<HTMLButtonElement>('#header-login-btn');
  const usuario = document.querySelector<HTMLElement>('#header-user-info');
  const nombre = document.querySelector<HTMLElement>('#header-user-name');
  const contador = document.querySelector<HTMLElement>('#header-cart-count');
  if (!entrar || !usuario || !nombre) return;

  subscribeAuth((user) => {
    entrar.hidden = Boolean(user);
    usuario.hidden = !user;
    nombre.textContent = user ? `👤 ${user.displayName || user.email || 'Mi Perfil'}` : '';
  });
  entrar.addEventListener('click', () => {
    loginWithGoogle().catch((error) => {
      if (error?.code !== 'auth/popup-closed-by-user') alert('No se pudo iniciar sesión con Google.');
    });
  });
  document.querySelector('#header-logout-btn')?.addEventListener('click', () => void logoutUser());
  document.querySelector('#header-cart-btn')?.addEventListener('click', () => {
    window.location.href = '/?tab=list';
  });

  const contar = () => {
    if (!contador) return;
    try {
      const lista = JSON.parse(localStorage.getItem('comparador-lista') || '[]');
      contador.textContent = String(lista.filter((item: { nombre?: string }) => item.nombre?.trim()).length);
    } catch {
      contador.textContent = '0';
    }
  };
  contar();
  // Al agregar un producto desde la misma página no llega ningún aviso: se vuelve a contar.
  document.addEventListener('click', () => setTimeout(contar, 400));
}
