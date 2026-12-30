import type { RegisterRequest } from './auth.types';
import { findCountry } from './countries';

export const PASSWORD_MIN = 15;
export const PASSWORD_MAX = 128;

export interface RegisterFormValues {
  email: string;
  password: string;
  countryCode: string;
  phone: string;
  firstName: string;
  lastName: string;
  nickname: string;
}

export type RegisterFormErrors = Partial<
  Record<keyof RegisterFormValues, string>
>;

// Cuenta puntos de código, igual que el backend; no usa password.length.
export function countPasswordCharacters(password: string): number {
  return Array.from(password.normalize('NFC')).length;
}

export function validatePassword(password: string): string | undefined {
  if (/[\uD800-\uDFFF]/u.test(password)) {
    return 'La contraseña contiene caracteres no válidos.';
  }

  const length = countPasswordCharacters(password);

  if (length < PASSWORD_MIN) {
    return `Usa al menos ${PASSWORD_MIN} caracteres.`;
  }

  if (length > PASSWORD_MAX) {
    return `No superes los ${PASSWORD_MAX} caracteres.`;
  }

  return undefined;
}

// Orienta sobre la longitud; el backend decide si acepta la contraseña.
export function getPasswordHint(length: number): string {
  if (length === 0) {
    return `Usa de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres. Una frase fácil de recordar funciona bien; se permiten espacios y símbolos.`;
  }

  if (length < PASSWORD_MIN) {
    const missing = PASSWORD_MIN - length;
    return missing === 1
      ? 'Te falta 1 carácter.'
      : `Te faltan ${missing} caracteres.`;
  }

  if (length > PASSWORD_MAX) {
    return `Superaste el máximo de ${PASSWORD_MAX} caracteres.`;
  }

  return 'Longitud correcta.';
}

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();

  if (trimmed.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Escribe un correo válido.';
  }

  return undefined;
}

// Formato de los tokens que llegan por correo (verificación y recuperación).
export function isEmailLinkToken(token: string): boolean {
  return /^[a-f0-9]{64}$/.test(token);
}

export function buildPhoneNumber(dialCode: string, phone: string): string {
  return `${dialCode}${phone.replace(/[\s().-]/g, '')}`;
}

export function validateRegisterForm(
  values: RegisterFormValues,
): RegisterFormErrors {
  const errors: RegisterFormErrors = {};
  const nickname = values.nickname.trim();
  const country = findCountry(values.countryCode);

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(values.password);
  if (passwordError) errors.password = passwordError;

  if (!country) {
    errors.countryCode = 'Selecciona tu país.';
  }

  const phoneNumber = buildPhoneNumber(country?.dialCode ?? '', values.phone);

  if (
    !values.phone.trim() ||
    (country && !/^\+[1-9][0-9]{7,14}$/.test(phoneNumber))
  ) {
    errors.phone = 'Escribe tu número sin el código de país.';
  }

  if (values.firstName.trim().length > 100) {
    errors.firstName = 'Usa 100 caracteres como máximo.';
  }

  if (values.lastName.trim().length > 100) {
    errors.lastName = 'Usa 100 caracteres como máximo.';
  }

  if (nickname && !/^[A-Za-z0-9_]{3,30}$/.test(nickname)) {
    errors.nickname =
      'Usa de 3 a 30 letras sin tildes, números o guion bajo.';
  }

  return errors;
}

export function toRegisterRequest(
  values: RegisterFormValues,
): RegisterRequest {
  const firstName = values.firstName.trim();
  const lastName = values.lastName.trim();
  const nickname = values.nickname.trim();

  return {
    email: values.email.trim(),
    password: values.password, // sin trim: los espacios cuentan
    countryCode: values.countryCode,
    phoneNumber: buildPhoneNumber(
      findCountry(values.countryCode)?.dialCode ?? '',
      values.phone,
    ),
    // El backend rechaza textos vacíos: los opcionales se omiten.
    ...(firstName && { firstName }),
    ...(lastName && { lastName }),
    ...(nickname && { nickname }),
  };
}
