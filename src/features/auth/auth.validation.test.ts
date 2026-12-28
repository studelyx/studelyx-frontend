import { describe, expect, it } from 'vitest';

import {
  buildPhoneNumber,
  countPasswordCharacters,
  isEmailLinkToken,
  validateEmail,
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

describe('Tokens de los enlaces por correo', () => {
  it('acepta solo 64 caracteres hexadecimales en minúsculas', () => {
    expect(isEmailLinkToken('a1'.repeat(32))).toBe(true);
    expect(isEmailLinkToken('a1'.repeat(32).toUpperCase())).toBe(false);
    expect(isEmailLinkToken('a'.repeat(63))).toBe(false);
    expect(isEmailLinkToken('a'.repeat(65))).toBe(false);
    expect(isEmailLinkToken('g'.repeat(64))).toBe(false);
    expect(isEmailLinkToken('')).toBe(false);
  });
});

describe('Validación de correo', () => {
  it('acepta correos válidos aunque tengan espacios alrededor', () => {
    expect(validateEmail('ana@example.com')).toBeUndefined();
    expect(validateEmail('  ana@example.com ')).toBeUndefined();
  });

  it('rechaza correos incompletos o demasiado largos', () => {
    expect(validateEmail('')).toBeDefined();
    expect(validateEmail('ana@')).toBeDefined();
    expect(validateEmail('ana@example')).toBeDefined();
    expect(validateEmail(`${'a'.repeat(250)}@x.co`)).toBeDefined();
  });
});
