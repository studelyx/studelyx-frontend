// Formatea un decimal que llega como texto, sin convertirlo a Number: así no
// se pierde precisión. Recorta (no redondea) a los decimales de la moneda,
// para no mostrar nunca más saldo del que hay. Devuelve null si el texto no
// es un decimal no negativo válido.
export function formatAmount(amount: string, decimalPlaces: number): string | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount);
  if (!match || !Number.isInteger(decimalPlaces) || decimalPlaces < 0) {
    return null;
  }

  const integer = match[1].replace(/^0+(?=\d)/, '');
  const fraction = (match[2] ?? '')
    .slice(0, decimalPlaces)
    .padEnd(decimalPlaces, '0');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return fraction ? `${grouped}.${fraction}` : grouped;
}
