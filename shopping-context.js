/** Shared validation for the two fictional price books; not payment eligibility. */
export function validateShoppingContext({ segment, currency, country } = {}) {
  const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
  if (!['resident', 'diaspora'].includes(segment) || currency !== (segment === 'resident' ? 'CUP' : 'USD')) {
    fail('INVALID_SHOPPING_CONTEXT', 'Elige residente con tarifa CUP o compra desde el exterior con tarifa USD.');
  }
  const normalizedCountry = typeof country === 'string' ? country.trim().slice(0, 80).trim() : '';
  if (segment === 'resident') return { segment, currency, country: 'Cuba' };
  if (normalizedCountry.length < 2 || normalizedCountry.toLowerCase() === 'cuba') {
    fail('INVALID_COUNTRY', 'Indica el país de residencia exterior para esta demostración. Para comprar desde Cuba, usa el perfil residente.');
  }
  return { segment, currency, country: normalizedCountry };
}
