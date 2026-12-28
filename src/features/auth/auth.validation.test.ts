import { describe, expect, it } from 'vitest';

import {
  buildPhoneNumber,
  countPasswordCharacters,
  toRegisterRequest,
  validatePassword,
} from './auth.validation';

describe('Validación de registro', () => {
  it('aplica los límites contando cada emoji como un carácter', () => {
    expect(validatePassword('🙂'.repeat(14))).toBeDefined();
    expect(validatePassword('🙂'.repeat(15))).toBeUndefined();
    expect(validatePassword('a'.repeat(128))).toBeUndefined();
    expect(validatePassword('a'.repeat(129))).toBeDefined();
  });

  it('cuenta después de normalizar a NFC', () => {
    expect(countPasswordCharacters('e\u0301'.repeat(15))).toBe(15);
  });

  it('conserva los espacios', () => {
    expect(validatePassword(' '.repeat(15))).toBeUndefined();
  });

  it('rechaza Unicode mal formado', () => {
    expect(validatePassword(`${'a'.repeat(15)}\uD800`)).toBeDefined();
  });

  it('arma el teléfono internacional', () => {
    expect(buildPhoneNumber('+51', '999 888-777')).toBe('+51999888777');
  });

  it('omite los campos opcionales vacíos', () => {
    const request = toRegisterRequest({
      email: ' ana@example.com ',
      password: 'una frase larga y segura',
      countryCode: 'PE',
      phone: '999888777',
      firstName: ' ',
      lastName: '',
      nickname: '',
    });

    expect(request).toEqual({
      email: 'ana@example.com',
      password: 'una frase larga y segura',
      countryCode: 'PE',
      phoneNumber: '+51999888777',
    });
  });
});
