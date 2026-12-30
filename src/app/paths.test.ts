import { describe, expect, it } from 'vitest';

import { AFTER_LOGIN_PATH, readRedirect } from './paths';

describe('Destino después de iniciar sesión', () => {
  it('sin ruta pedida va al destino de siempre', () => {
    expect(readRedirect(null)).toBe(AFTER_LOGIN_PATH);
    expect(readRedirect({})).toBe(AFTER_LOGIN_PATH);
    expect(readRedirect({ from: 42 })).toBe(AFTER_LOGIN_PATH);
  });

  it('acepta rutas internas de la app', () => {
    expect(readRedirect({ from: '/registro' })).toBe('/registro');
    expect(readRedirect({ from: '/history?page=2' })).toBe('/history?page=2');
  });

  it('nunca lleva a otro sitio ni de vuelta a /login', () => {
    for (const from of [
      'https://otro-sitio.com',
      '//otro-sitio.com',
      '/\\otro-sitio.com',
      'javascript:alert(1)',
      '/login',
      '/login?x=1',
    ]) {
      expect(readRedirect({ from })).toBe(AFTER_LOGIN_PATH);
    }
  });
});
