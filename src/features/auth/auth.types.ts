// Tipos escritos a mano desde docs/api/openapi.yaml (commit 152c030).

export interface ApiData<T> {
  data: T;
}

export interface UserSelf {
  id: string;
  publicId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  phoneNumber: string;
  countryCode: string;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export interface InitialWallet {
  id: string;
  balances: {
    currencyCode: 'USD' | 'PEN' | 'ARS' | 'COP';
    amount: string; // texto decimal: el frontend no calcula dinero
  }[];
}

export interface RegisterRequest {
  email: string;
  password: string;
  phoneNumber: string;
  countryCode: string;
  firstName?: string;
  lastName?: string;
  nickname?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface EmailRequest {
  email: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface RegisterData {
  user: UserSelf;
  wallet: InitialWallet;
  requiresEmailVerification: true;
  emailVerificationSent: boolean;
  message: string;
}

export interface SessionData {
  accessToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
}

export interface LoginData extends SessionData {
  user: UserSelf;
}

export interface MessageData {
  message: string;
}

export interface VerifyEmailData extends MessageData {
  emailVerified: true;
}

export interface ResetPasswordData extends MessageData {
  passwordReset: true;
}
