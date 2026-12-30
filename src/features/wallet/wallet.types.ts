// Copiado a mano del contrato docs/api/wallet-currencies.yaml del backend.

export interface WalletBalance {
  currencyCode: string;
  // Decimal exacto con 8 decimales fijos, como texto: nunca se pasa a Number.
  amount: string;
  // Decimales con los que se muestra la moneda.
  decimalPlaces: number;
  active: boolean;
}

export type Wallet =
  | {
      id: string;
      balances: WalletBalance[];
      totalUsd: string;
      totalUsdReason: null;
    }
  | {
      id: string;
      balances: WalletBalance[];
      // Sin cotización válida no hay total: no se devuelven conversiones parciales.
      totalUsd: null;
      totalUsdReason: 'RATES_UNAVAILABLE';
    };
