export const LOGIN_PATH = '/login';

// A dónde va la persona después de iniciar sesión. Mientras no exista el
// dashboard, al inicio. Cuando exista, cambiar solo esta línea a '/dashboard'.
export const AFTER_LOGIN_PATH = '/';

// La ruta protegida que mandó a /login puede pedir volver ahí, en
// location.state.from. Solo se aceptan rutas internas de esta app: nunca
// "//otro-sitio.com" ni "/\otro-sitio.com", que el navegador lleva afuera.
export function readRedirect(state: unknown): string {
  const from =
    typeof state === 'object' && state !== null && 'from' in state
      ? state.from
      : undefined;

  if (
    typeof from !== 'string' ||
    !from.startsWith('/') ||
    from.startsWith('//') ||
    from.startsWith('/\\') ||
    from.startsWith(LOGIN_PATH)
  ) {
    return AFTER_LOGIN_PATH;
  }

  return from;
}
