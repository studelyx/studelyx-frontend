import type { ApiData } from '../auth/auth.types';
import { authorizedRequest } from '../auth/session';
import type { Wallet } from './wallet.types';

// Billetera de la persona con sesión. La sesión identifica al dueño.
export async function getWallet(): Promise<Wallet> {
  const response = await authorizedRequest<ApiData<Wallet>>('/wallet');
  return response.data;
}
