import { describe, expect, it } from 'vitest';

import { formatAmount } from './money';

describe('Formato de montos', () => {
  it('usa los decimales de la moneda', () => {
    expect(formatAmount('100.00000000', 2)).toBe('100.00');
    expect(formatAmount('1500.50000000', 0)).toBe('1,500');
    expect(formatAmount('0.00000000', 2)).toBe('0.00');
  });

  it('agrupa los miles', () => {
    expect(formatAmount('1234567.89000000', 2)).toBe('1,234,567.89');
    expect(formatAmount('999.99000000', 2)).toBe('999.99');
    expect(formatAmount('1000.00000000', 2)).toBe('1,000.00');
  });

  it('no pierde precisión con montos grandes', () => {
    // Como Number, este valor se redondearía a 123456789012.
    expect(formatAmount('123456789011.99999999', 2)).toBe('123,456,789,011.99');
  });

  it('recorta sin redondear, para no mostrar más saldo del que hay', () => {
    expect(formatAmount('0.99999999', 2)).toBe('0.99');
    expect(formatAmount('10.00500000', 2)).toBe('10.00');
  });

  it('acepta totales con otra cantidad de decimales', () => {
    expect(formatAmount('250', 2)).toBe('250.00');
    expect(formatAmount('250.5', 2)).toBe('250.50');
  });

  it('rechaza textos que no son montos válidos', () => {
    for (const value of ['', '-1.00', '1e5', 'abc', '1.', '.5', '1,000.00']) {
      expect(formatAmount(value, 2)).toBeNull();
    }
    expect(formatAmount('1.00', -1)).toBeNull();
  });
});
