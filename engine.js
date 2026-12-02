/**
 * KubaMarket / amaCuba — deterministic, local-only product simulation.
 * Prices, stock, people, fees and the example merchant are fictional.
 * No network calls, real payment processing or server-side authorization.
 */

import { validateShoppingContext } from './shopping-context.js';
import { coherent,sameParty,sameCart } from './descubrir.js';

const EXAMPLE = 'Datos y composición de ejemplo para esta simulación.';
export const RETAIL_CURRENCIES = Object.freeze(['USD', 'CUP']);
export const MAX_DELIVERY_WEIGHT_KG = 150;
// Independent fictional CUP tariffs, deliberately not a currency conversion.
const CUP_PRICES = Object.freeze({
  P1: { priceCents: 1650000, costCents: 1090000 }, P2: { priceCents: 720000, costCents: 470000 },
  P3: { priceCents: 590000, costCents: 360000 }, P4: { priceCents: 2250000, costCents: 1490000 },
  P5: { priceCents: 1350000, costCents: 890000 }, P6: { priceCents: 980000, costCents: 620000 },
  P7: { priceCents: 1150000, costCents: 730000 }, P8: { priceCents: 910000, costCents: 570000 },
});
const CUP_DELIVERY_FEES = Object.freeze({ 'centro-habana': 30000, 'habana-vieja': 35000, playa: 50000, 'sin-cobertura': 0 });
export const SELLERS = Object.freeze([
  { id: 'amacuba', name: 'amaCuba', legalName: 'Tienda principal · simulación', isPlatformStore: true, commissionBps: 0, status: 'approved', isExample: true },
  { id: 'mercado-verde', name: 'Mercado Verde · ejemplo', legalName: 'Comerciante ficticio · simulación', isPlatformStore: false, commissionBps: 500, status: 'approved', isExample: true },
]);

export const ZONES = Object.freeze([
  { id: 'centro-habana', name: 'Centro Habana', covered: true, deliveryFeeCents: 350, promise: 'Entrega de ejemplo: 24–48 horas', pickupPoint: 'Punto de recogida de demostración · La Habana' },
  { id: 'habana-vieja', name: 'La Habana Vieja', covered: true, deliveryFeeCents: 400, promise: 'Entrega de ejemplo: 24–48 horas', pickupPoint: 'Punto de recogida de demostración · La Habana' },
  { id: 'playa', name: 'Playa', covered: true, deliveryFeeCents: 550, promise: 'Entrega de ejemplo: 48–72 horas', pickupPoint: 'Punto de recogida de demostración · La Habana' },
  { id: 'sin-cobertura', name: 'Fuera de cobertura · ejemplo', covered: false, deliveryFeeCents: 0, promise: 'Entrega no habilitada en esta simulación', pickupPoint: 'Punto de recogida de demostración · La Habana' },
].map(zone => ({ ...zone, deliveryFeesByCurrency: { USD: zone.deliveryFeeCents, CUP: CUP_DELIVERY_FEES[zone.id] } })));

const product = (id, title, sellerId, priceCents, costCents, category, unit, contents, weightKg) => ({
  id, sku: `DEMO-${id}`, title, name: title, sellerId, priceCents, costCents, category, unit,
  pricesByCurrency: { USD: { priceCents, costCents }, CUP: { ...CUP_PRICES[id] } },
  contents, weightKg, description: EXAMPLE, image: id, imageFilename: `${id}.webp`, isExample: true,
});

// These editorial names can be aligned with supplied catalogue photographs without
// changing any transactional rules. Composition and prices remain explicit examples.
export const CATALOG = Object.freeze([
  product('P1', 'Kit Básico de Alimentos', 'amacuba', 5500, 3650, 'Alimentos', 'kit de 10 kg · ejemplo', ['Arroz: 4 × 1 kg', 'Frijoles: 2 × 1 kg', 'Azúcar: 2 × 1 kg', 'Pasta: 4 × 500 g'], 10),
  product('P2', 'Kit Básico de Aseo Personal', 'amacuba', 2400, 1580, 'Aseo', 'kit de 6 unidades · ejemplo', ['Jabón: 3 × 100 g', 'Champú: 1 × 250 ml', 'Pasta dental: 1 × 100 ml', 'Cepillo dental: 1 unidad'], 0.8),
  product('P3', 'Surtidas Golosinas & Snacks', 'amacuba', 1800, 1150, 'Alimentos', 'kit de 8 paquetes · ejemplo', ['Galletas: 4 × 100 g', 'Snacks: 2 × 80 g', 'Caramelos: 2 × 100 g'], 0.76),
  product('P4', 'Módulo de contingencia', 'amacuba', 6500, 4350, 'Hogar', 'módulo de 4 unidades · ejemplo', ['Linterna: 1 unidad', 'Lámpara recargable: 1 unidad', 'Batería portátil: 1 unidad', 'Cable USB: 1 unidad'], 1.5),
  product('P5', 'Kit ferretero para el hogar', 'mercado-verde', 4200, 2800, 'Hogar', 'kit de 5 piezas · ejemplo', ['Martillo: 1 unidad', 'Alicate: 1 unidad', 'Destornilladores: 2 unidades', 'Cinta métrica: 1 unidad'], 1.8),
  product('P6', 'Kit Rutina Facial Integrada', 'mercado-verde', 3200, 2080, 'Cuidado personal', 'kit de 3 envases · ejemplo', ['Limpiador: 1 × 150 ml', 'Crema hidratante: 1 × 50 ml', 'Loción: 1 × 100 ml'], 0.4),
  product('P7', 'Módulo de Cuidado del Cabello y Salud Capilar', 'mercado-verde', 3600, 2350, 'Cuidado personal', 'módulo de 3 envases · ejemplo', ['Champú: 1 × 300 ml', 'Acondicionador: 1 × 300 ml', 'Mascarilla: 1 × 200 ml'], 0.9),
  product('P8', 'Set de Velas Artesanales & Chocolatería', 'mercado-verde', 2800, 1800, 'Regalos', 'set de 5 unidades · ejemplo', ['Velas: 4 unidades', 'Caja de chocolates: 1 × 200 g'], 0.9),
]);

const clone = value => JSON.parse(JSON.stringify(value));
const total = (items, pick = x => x) => items.reduce((sum, item) => sum + pick(item), 0);
const isInteger = n => Number.isSafeInteger(n);
const canonical = value => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().filter(k => value[k] !== undefined).map(k => [k, canonical(value[k])]));
  return value;
};
const fingerprint = value => JSON.stringify(canonical(value));
const hash = value => {
  let h = 2166136261;
  for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36).toUpperCase();
};

class DomainError extends Error {
  constructor(code, message, data) { super(message); this.code = code; this.data = data; }
}
const requireThat = (condition, code, message, data) => { if (!condition) throw new DomainError(code, message, data); };
const failure = error => ({ ok: false, error: { code: error.code || 'INVALID_OPERATION', message: error.message || 'No se pudo completar la operación de ejemplo.' }, ...(error.data === undefined ? {} : { data: clone(error.data) }) });
const text = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const memoryStorage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
};
const defaultStorage = () => {
  try { if (typeof globalThis.localStorage !== 'undefined') return globalThis.localStorage; } catch { /* unavailable in private / restricted environments */ }
  return memoryStorage();
};

/** Largest-remainder allocation: all allocated cents sum exactly to amount. */
function prorate(amount, weights) {
  const denominator = total(weights);
  requireThat(isInteger(amount) && amount >= 0 && amount <= denominator, 'INVALID_ALLOCATION', 'No se puede repartir un importe mayor que su base.');
  if (!denominator) return weights.map(() => 0);
  const result = weights.map(w => Math.floor(amount * w / denominator));
  const ranks = weights.map((w, i) => ({ i, remainder: (amount * w) % denominator })).sort((a, b) => b.remainder - a.remainder || a.i - b.i);
  let remaining = amount - total(result);
  for (const { i } of ranks) { if (!remaining) break; if (result[i] < weights[i]) { result[i]++; remaining--; } }
  requireThat(!remaining, 'INVALID_ALLOCATION', 'No se pudieron conservar los centavos.');
  return result;
}

export class Simulation {
  constructor({ storage, storageKey = 'kubamarket-simulation-v1', seedDemo = true, now } = {}) {
    this._storage = storage || defaultStorage();
    this._storageKey = storageKey;
    this._seedDemo = seedDemo;
    this._clock = now || (() => new Date());
    this._listeners = new Set();
    this._seeding = false;
    this._state = this._initialState();
    let warning = null;
    try {
      const raw = this._storage.getItem(this._storageKey);
      if (raw) {
        requireThat(raw.length < 8_000_000, 'INVALID_STORAGE', 'Los datos locales exceden el tamaño permitido.');
        const candidate = this._migrateCommerceState(JSON.parse(raw));
        this._validateState(candidate);
        this._state = candidate;
        this._lastStored = raw;
        return;
      }
    } catch {
      warning = 'Los datos guardados no son compatibles o no se pudieron leer. Se ha abierto una simulación nueva.';
    }
    if (seedDemo) this._seed();
    this._state.storageWarning = warning;
    try { this._persist(); } catch { this._state.storageWarning = 'La simulación funciona en memoria; el navegador no permite guardar los cambios.'; this._storage = memoryStorage(); this._persist(); }
  }

  get snapshot() { return clone(this._state); }
  get state() { return this.snapshot; }
  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); }
  getOrder(id) { const order = this._state.orders.find(o => o.id === id); return order ? clone(order) : null; }
  _now() { return new Date(this._clock()).toISOString(); }
  _id(prefix) { return `${prefix}-${String(this._state.nextId++).padStart(4, '0')}`; }
  _persist() { const raw=JSON.stringify(this._state);this._storage.setItem(this._storageKey,raw);this._lastStored=raw; }
  refreshFromStorage() {
    const raw=this._storage.getItem(this._storageKey);
    if(!raw||raw===this._lastStored)return false;
    requireThat(raw.length<8_000_000,'INVALID_STORAGE','No se puede cargar el estado compartido entre pestañas.');
    const latest=this._migrateCommerceState(JSON.parse(raw));this._validateState(latest);
    this._state=latest;this._lastStored=raw;return true;
  }
  _notify() { if (this._seeding) return; for (const fn of this._listeners) { try { fn(this.snapshot); } catch { /* UI listener cannot invalidate an accepted local transaction. */ } } }

  _initialState() {
    return {
      schemaVersion: 1, revision: 0, nextId: 1, createdAt: this._now(), online: true, storageWarning: null,
      commerceVersion: 1, shoppingContext: { segment: 'diaspora', currency: 'USD', country: 'España' },
      products: clone(CATALOG), sellers: clone(SELLERS), zones: clone(ZONES),
      buyers: [{ id: 'buyer-demo', name: 'Alex · persona ficticia', email: 'alex@example.invalid' }],
      recipients: [
        { id: 'recipient-1', name: 'Elena · persona ficticia', phone: '+53 00000001', address: 'Dirección de demostración 101, Centro Habana', reference: 'Referencia ficticia; no realizar entregas.' },
        { id: 'recipient-2', name: 'Marcos · persona ficticia', phone: '+53 00000002', address: 'Dirección de demostración 202, Playa', reference: 'Referencia ficticia; no realizar entregas.' },
      ],
      inventory: Object.fromEntries(CATALOG.map((p, i) => [p.id, { onHand: i === 0 ? 20 : 40, reserved: 0 }])),
      cart: { items: [], zoneId: 'centro-habana', mode: 'delivery' },
      orders: [], payments: [], refunds: [], settlements: [], ledger: [], incidents: [], b2bQuotes: [], applications: [], offlineEvents: [], audit: [], idempotency: {},
    };
  }

  _migrateCommerceState(state) {
    // Correct only the aggregate label from recorded parcel states, not financial or physical history.
    for (const o of state?.orders || []) {
      if (o.status === 'delivered' && o.sellerOrders?.some(s => s.status === 'delivered') && o.sellerOrders.some(s => s.status === 'cancelled')) o.status = 'partially_delivered';
    }
    if (!state || state.commerceVersion !== undefined) return state;
    // All historical professional-commerce records used USD. Add denomination
    // without changing stored amounts, physical stock, case status or audit.
    state.commerceVersion = 1;
    state.shoppingContext = { segment: 'diaspora', currency: 'USD', country: 'España' };
    for (const p of state.products || []) p.pricesByCurrency = { USD: { priceCents: p.priceCents, costCents: p.costCents }, ...(CUP_PRICES[p.id] ? { CUP: { ...CUP_PRICES[p.id] } } : {}) };
    for (const zone of state.zones || []) zone.deliveryFeesByCurrency = { USD: zone.deliveryFeeCents, ...(Object.hasOwn(CUP_DELIVERY_FEES, zone.id) ? { CUP: CUP_DELIVERY_FEES[zone.id] } : {}) };
    for (const order of state.orders || []) {
      order.currency ??= 'USD';
      order.shoppingSegment = order.currency === 'CUP' ? 'resident' : 'diaspora';
      order.shoppingContext = { segment: order.shoppingSegment, currency: order.currency, country: order.currency === 'CUP' ? 'Cuba' : null };
    }
    for (const quote of state.b2bQuotes || []) { quote.currency ??= 'USD'; quote.shoppingSegment = quote.currency === 'CUP' ? 'resident' : 'diaspora'; }
    for (const record of [...(state.payments || []), ...(state.refunds || [])]) record.currency ??= state.orders?.find(order => order.id === record.orderId)?.currency || 'USD';
    for (const record of state.settlements || []) record.currency ??= 'USD';
    for (const record of state.ledger || []) record.currency ??= state.orders?.find(order => order.id === record.orderId)?.currency || state.settlements?.find(settlement => settlement.id === record.referenceId)?.currency || 'USD';
    const records = new Map(['orders', 'b2bQuotes', 'payments', 'refunds', 'settlements', 'ledger'].flatMap(key => (state[key] || []).map(row => [row.id, row])));
    const decorate = value => {
      if (!value || typeof value !== 'object') return;
      const original = records.get(value.id);
      if (original) {
        value.currency ??= original.currency;
        if (original.shoppingSegment) value.shoppingSegment ??= original.shoppingSegment;
        if (original.shoppingContext) value.shoppingContext ??= clone(original.shoppingContext);
      }
      for (const child of Object.values(value)) if (child && typeof child === 'object') decorate(child);
    };
    for (const [key, intent] of Object.entries(state.idempotency || {})) {
      decorate(intent.data);
      try {
        const payload = JSON.parse(intent.signature);
        if (key.startsWith('order.create:') && payload.cart) payload.cart.currency ??= 'USD';
        if (key.startsWith('merchant.settle:')) payload.currency ??= 'USD';
        intent.signature = fingerprint(payload);
      } catch { /* Preserve unknown legacy intentions; their usual conflict check remains. */ }
    }
    return state;
  }

  _validateState(state) {
    requireThat(state && state.schemaVersion === 1 && isInteger(state.revision) && isInteger(state.nextId) && state.nextId > 0, 'INVALID_STORAGE', 'Versión o estructura de datos no válida.');
    requireThat(state.commerceVersion === 1 && state.shoppingContext && RETAIL_CURRENCIES.includes(state.shoppingContext.currency) && state.shoppingContext.segment === (state.shoppingContext.currency === 'CUP' ? 'resident' : 'diaspora'), 'INVALID_SHOPPING_CONTEXT', 'El perfil de compra y su moneda no coinciden.');
    for (const key of ['products', 'sellers', 'zones', 'buyers', 'recipients', 'orders', 'payments', 'refunds', 'settlements', 'ledger', 'incidents', 'b2bQuotes', 'applications', 'offlineEvents', 'audit']) {
      requireThat(Array.isArray(state[key]), 'INVALID_STORAGE', `Falta la colección ${key}.`);
      requireThat(state[key].length <= 20000, 'INVALID_STORAGE', 'La colección local es demasiado grande.');
    }
    requireThat(state.cart && Array.isArray(state.cart.items) && state.inventory && typeof state.idempotency === 'object', 'INVALID_STORAGE', 'Faltan carrito, inventario o registro de operaciones.');
    for (const p of state.products) {
      requireThat(typeof p.id === 'string' && isInteger(p.priceCents) && p.priceCents >= 0 && isInteger(p.costCents) && p.costCents >= 0 && p.pricesByCurrency?.USD, 'INVALID_STORAGE', 'Importes de catálogo no válidos.');
      for (const [currency, price] of Object.entries(p.pricesByCurrency)) requireThat(RETAIL_CURRENCIES.includes(currency) && price && isInteger(price.priceCents) && price.priceCents >= 0 && isInteger(price.costCents) && price.costCents >= 0, 'INVALID_STORAGE', 'La tarifa de producto no es válida.');
    }
    for (const zone of state.zones) for (const [currency, fee] of Object.entries(zone.deliveryFeesByCurrency || {})) requireThat(RETAIL_CURRENCIES.includes(currency) && isInteger(fee) && fee >= 0, 'INVALID_STORAGE', 'La tarifa de reparto no es válida.');
    for (const [id, inventory] of Object.entries(state.inventory)) {
      requireThat(state.products.some(p => p.id === id) && isInteger(inventory.onHand) && isInteger(inventory.reserved) && inventory.onHand >= 0 && inventory.reserved >= 0 && inventory.reserved <= inventory.onHand, 'INVALID_STORAGE', 'Existencias o reservas no válidas.');
    }
    for (const order of state.orders) {
      requireThat(RETAIL_CURRENCIES.includes(order.currency) && order.shoppingSegment === (order.currency === 'CUP' ? 'resident' : 'diaspora'), 'INVALID_ORDER_CURRENCY', 'El pedido necesita una moneda y un perfil coherentes.');
      requireThat(typeof order.id === 'string' && Array.isArray(order.lines) && Array.isArray(order.sellerOrders) && order.totals && isInteger(order.totals.totalCents), 'INVALID_STORAGE', 'Pedido incompleto.');
      requireThat(order.totals.totalCents === order.totals.itemsCents + order.totals.shippingCents && total(order.sellerOrders, s => s.totals.totalCents) === order.totals.totalCents && total(order.lines, l => l.subtotalCents) === order.totals.itemsCents, 'INVALID_STORAGE', 'Los totales de un pedido no cuadran.');
      for (const line of order.lines) requireThat(isInteger(line.qty) && line.qty > 0 && isInteger(line.unitPriceCents) && line.subtotalCents === line.qty * line.unitPriceCents, 'INVALID_STORAGE', 'Línea de pedido no válida.');
      const captured = total(state.payments.filter(p => p.orderId === order.id && p.status === 'succeeded'), p => p.amountCents);
      const reservedRefund = total(state.refunds.filter(r => r.orderId === order.id && ['pending', 'succeeded'].includes(r.status)), r => r.amountCents);
      requireThat(captured <= order.totals.totalCents && reservedRefund <= captured, 'INVALID_STORAGE', 'Cobros o devoluciones incoherentes.');
    }
    for (const record of [...state.payments, ...state.refunds]) requireThat(RETAIL_CURRENCIES.includes(record.currency) && state.orders.some(order => order.id === record.orderId && order.currency === record.currency) && isInteger(record.amountCents) && record.amountCents > 0, 'CURRENCY_MISMATCH', 'El movimiento financiero debe conservar la moneda de su pedido.');
    for (const record of state.settlements) requireThat(RETAIL_CURRENCIES.includes(record.currency) && record.orderIds.every(id => state.orders.some(order => order.id === id && order.currency === record.currency)), 'CURRENCY_MISMATCH', 'Una liquidación no puede mezclar monedas.');
    for (const quote of state.b2bQuotes) requireThat(RETAIL_CURRENCIES.includes(quote.currency), 'INVALID_CURRENCY', 'La oferta B2B necesita una moneda explícita.');
    for (const j of state.ledger) {
      requireThat(RETAIL_CURRENCIES.includes(j.currency) && (!j.orderId || state.orders.some(order => order.id === j.orderId && order.currency === j.currency)), 'CURRENCY_MISMATCH', 'El asiento debe conservar la moneda de su operación.');
      requireThat(Array.isArray(j.entries) && j.entries.length >= 2, 'INVALID_STORAGE', 'Asiento incompleto.');
      for (const e of j.entries) requireThat(isInteger(e.debitCents) && e.debitCents >= 0 && isInteger(e.creditCents) && e.creditCents >= 0 && !(e.debitCents && e.creditCents), 'INVALID_STORAGE', 'Asiento con importe no válido.');
      requireThat(total(j.entries, e => e.debitCents) === total(j.entries, e => e.creditCents), 'UNBALANCED_LEDGER', 'El diario no cuadra.');
    }
    // Local reservations must agree with all outstanding seller-order commitments.
    for (const [productId, inventory] of Object.entries(state.inventory)) {
      const expected = total(state.orders, order => total(order.sellerOrders.filter(s => !s.stockConsumed && s.status !== 'cancelled'), sub => total(order.lines.filter(l => l.productId === productId && sub.lineIds.includes(l.id)), l => l.qty)));
      requireThat(expected === inventory.reserved, 'INVALID_RESERVATION', 'Las reservas no coinciden con los pedidos.');
    }
  }

  _run(action, payload, operation, key) {
    // Rebase additive cart intents only. Prices, payments and absolute edits require fresh consent.
    try { if(!this._seeding && this.refreshFromStorage() && action!=='cart.add') {
      this._notify();throw new DomainError('STALE_VIEW','Otra pestaña ha actualizado los datos. No se realizó la operación. Revisa el resumen actualizado y vuelve a confirmar.');
    } } catch(error) { return failure(error); }
    const before = clone(this._state);
    try {
      let idempotencyId;
      let signature;
      if (key !== undefined && key !== null && key !== '') {
        requireThat(typeof key === 'string' && key.length <= 180, 'INVALID_KEY', 'La referencia de repetición no es válida.');
        idempotencyId = `${action}:${key}`;
        signature = fingerprint(payload);
        const existing = Object.hasOwn(this._state.idempotency, idempotencyId) ? this._state.idempotency[idempotencyId] : null;
        if (existing) {
          requireThat(existing.signature === signature, 'IDEMPOTENCY_CONFLICT', 'Esta referencia ya se utilizó con datos diferentes. Crea una intención nueva.');
          return { ok: true, data: clone(existing.data), idempotent: true };
        }
      }
      const data = operation();
      this._state.revision++;
      this._state.audit.push({ id: this._id('EV'), action, at: this._now(), referenceId: data?.id || data?.orderId || null, revision: this._state.revision, isExample: true });
      if (idempotencyId) this._state.idempotency[idempotencyId] = { signature, data: clone(data), at: this._now() };
      this._validateState(this._state);
      if (!this._seeding) {
        try { this._persist(); } catch { throw new DomainError('STORAGE_WRITE_FAILED', 'No se pudo guardar el cambio local. La operación no se ha aceptado.'); }
      }
      this._notify();
      return { ok: true, data: clone(data) };
    } catch (error) {
      this._state = before;
      return failure(error);
    }
  }

  _product(id) { const found = this._state.products.find(p => p.id === id); requireThat(found, 'PRODUCT_NOT_FOUND', 'No existe ese producto de ejemplo.'); return found; }
  _seller(id) { const found = this._state.sellers.find(s => s.id === id); requireThat(found, 'SELLER_NOT_FOUND', 'No existe ese vendedor.'); return found; }
  _order(id) { const found = this._state.orders.find(o => o.id === id); requireThat(found, 'ORDER_NOT_FOUND', 'No existe ese pedido de ejemplo.'); return found; }
  _sub(order, sellerId) { const found = order.sellerOrders.find(s => s.sellerId === sellerId); requireThat(found, 'SELLER_ORDER_NOT_FOUND', 'Este vendedor no participa en el pedido.'); return found; }
  _currency(currency) { requireThat(RETAIL_CURRENCIES.includes(currency), 'INVALID_CURRENCY', 'Esta demostración admite tarifas independientes en CUP y USD.'); return currency; }
  productPrice(productId, currency = this._state.shoppingContext.currency) {
    this._currency(currency);
    const price = this._product(productId).pricesByCurrency?.[currency];
    requireThat(price, 'PRICE_NOT_AVAILABLE', 'El producto no tiene una tarifa publicada en esa moneda. No se realiza conversión.');
    return { currency, priceCents: price.priceCents, costCents: price.costCents };
  }
  _captured(orderId, state = this._state) { return total(state.payments.filter(p => p.orderId === orderId && p.status === 'succeeded'), p => p.amountCents); }
  _refunded(orderId, includePending = false, state = this._state) { return total(state.refunds.filter(r => r.orderId === orderId && (r.status === 'succeeded' || (includePending && r.status === 'pending'))), r => r.amountCents); }

  addCart(productId, qty = 1) {
    return this._run('cart.add', { productId, qty }, () => {
      this._product(productId);
      requireThat(isInteger(qty) && qty > 0 && qty <= 500, 'INVALID_QUANTITY', 'Indica una cantidad entera entre 1 y 500.');
      const existing = this._state.cart.items.find(item => item.productId === productId);
      const next = (existing?.qty || 0) + qty;
      const inventory = this._state.inventory[productId];
      requireThat(next <= 500 && next <= inventory.onHand - inventory.reserved, 'INSUFFICIENT_STOCK', 'No hay existencias disponibles para esa cantidad.');
      if (existing) existing.qty = next; else this._state.cart.items.push({ productId, qty });
      return this._state.cart;
    });
  }

  changeQty(productId, qty) {
    return this._run('cart.change', { productId, qty }, () => {
      this._product(productId);
      requireThat(isInteger(qty) && qty >= 0 && qty <= 500, 'INVALID_QUANTITY', 'Indica una cantidad entera entre 0 y 500.');
      const inventory = this._state.inventory[productId];
      requireThat(qty <= inventory.onHand - inventory.reserved, 'INSUFFICIENT_STOCK', 'No hay existencias disponibles para esa cantidad.');
      const existing = this._state.cart.items.find(item => item.productId === productId);
      if (qty === 0) this._state.cart.items = this._state.cart.items.filter(item => item.productId !== productId);
      else if (existing) existing.qty = qty;
      else this._state.cart.items.push({ productId, qty });
      return this._state.cart;
    });
  }

  setDestination({ zoneId = this._state.cart.zoneId, mode = this._state.cart.mode } = {}) {
    return this._run('cart.destination', { zoneId, mode }, () => {
      requireThat(this._state.zones.some(z => z.id === zoneId), 'INVALID_ZONE', 'Selecciona un destino de la simulación.');
      requireThat(['delivery', 'pickup'].includes(mode), 'INVALID_MODE', 'Selecciona entrega o recogida.');
      Object.assign(this._state.cart, { zoneId, mode });
      return this._state.cart;
    });
  }

  setShoppingContext({ segment = this._state.shoppingContext.segment, currency = segment === 'resident' ? 'CUP' : 'USD', country } = {}) {
    return this._run('shopping.context', { segment, currency, country }, () => {
      this._currency(currency);
      const exteriorCountry = country === undefined ? (this._state.shoppingContext.country !== 'Cuba' ? this._state.shoppingContext.country : 'España') : country;
      const context = validateShoppingContext({ segment, currency, country: exteriorCountry });
      if (this._state.cart.items.length) this._quote({ currency });
      this._state.shoppingContext = context;
      return this._state.shoppingContext;
    });
  }

  _parcelForLines(lines) {
    const weightKg = Math.round(total(lines, line => (line.unitWeightKg ?? this._product(line.productId).weightKg) * line.qty) * 1000) / 1000;
    return { weightKg, size: weightKg <= 8 ? 'small' : weightKg <= 20 ? 'medium' : 'large', maxWeightKg: MAX_DELIVERY_WEIGHT_KG };
  }

  _checkDeliveryCapacity(lines, mode) {
    if (mode !== 'delivery') return;
    for (const sellerId of new Set(lines.map(line => line.sellerId))) {
      const parcel = this._parcelForLines(lines.filter(line => line.sellerId === sellerId));
      requireThat(Number.isFinite(parcel.weightKg) && parcel.weightKg > 0 && parcel.weightKg <= MAX_DELIVERY_WEIGHT_KG, 'DELIVERY_CAPACITY_EXCEEDED', `${this._seller(sellerId).name}: ${parcel.weightKg} kg supera el límite de ${MAX_DELIVERY_WEIGHT_KG} kg por envío. Reduce la cantidad o elige recogida antes de confirmar.`);
    }
  }

  _quote({ zoneId = this._state.cart.zoneId, mode = this._state.cart.mode, items = this._state.cart.items, discountBps = 0, currency = this._state.shoppingContext.currency } = {}) {
    this._currency(currency);
    const zone = this._state.zones.find(z => z.id === zoneId);
    requireThat(zone, 'INVALID_ZONE', 'Selecciona un destino de la simulación.');
    requireThat(['delivery', 'pickup'].includes(mode), 'INVALID_MODE', 'Selecciona entrega o recogida.');
    requireThat(Array.isArray(items) && items.length > 0 && items.length <= 100, 'EMPTY_CART', 'Añade al menos un producto para cotizar.');
    requireThat(isInteger(discountBps) && discountBps >= 0 && discountBps <= 2000, 'INVALID_DISCOUNT', 'El descuento de ejemplo debe estar entre 0 y 20 %.');
    const merged = new Map();
    for (const item of items) {
      requireThat(item && isInteger(item.qty) && item.qty > 0 && item.qty <= 500, 'INVALID_QUANTITY', 'La cantidad debe ser un entero entre 1 y 500.');
      const qty = (merged.get(item.productId) || 0) + item.qty;
      requireThat(qty <= 500, 'INVALID_QUANTITY', 'La cantidad máxima de ejemplo es 500 por referencia.');
      merged.set(item.productId, qty);
    }
    const lines = [...merged].map(([productId, qty], index) => {
      const p = this._product(productId);
      requireThat(this._seller(p.sellerId).status === 'approved', 'SELLER_NOT_ACTIVE', 'El vendedor no está habilitado.');
      const price = this.productPrice(productId, currency);
      const unitPriceCents = Math.round(price.priceCents * (10000 - discountBps) / 10000);
      return { id: `QL-${index + 1}`, productId, sellerId: p.sellerId, title: p.title, qty, unit: p.unit, unitWeightKg: p.weightKg, unitPriceCents, unitCostCents: price.costCents, subtotalCents: unitPriceCents * qty };
    });
    const covered = mode === 'pickup' || zone.covered;
    const issues = [];
    if (!covered) issues.push({ code: 'NO_COVERAGE', message: 'No hay entrega habilitada para este destino de ejemplo. Puedes elegir otra zona o recogida.' });
    for (const line of lines) {
      const stock = this._state.inventory[line.productId];
      if (!stock || stock.onHand - stock.reserved < line.qty) issues.push({ code: 'INSUFFICIENT_STOCK', productId: line.productId, message: `No hay unidades disponibles suficientes de ${line.title}.` });
    }
    const promise = mode === 'pickup' ? `Recogida de ejemplo: aviso al estar listo · ${zone.pickupPoint}` : zone.promise;
    const deliveryFee = zone.deliveryFeesByCurrency?.[currency];
    requireThat(mode === 'pickup' || !covered || isInteger(deliveryFee), 'PRICE_NOT_AVAILABLE', 'La zona no tiene una tarifa de reparto en esa moneda. No se realiza conversión.');
    const sellerQuotes = [...new Set(lines.map(l => l.sellerId))].map(sellerId => {
      const sellerLines = lines.filter(l => l.sellerId === sellerId);
      const itemsCents = total(sellerLines, l => l.subtotalCents);
      const parcel = this._parcelForLines(sellerLines);
      if (mode === 'delivery' && (!Number.isFinite(parcel.weightKg) || parcel.weightKg <= 0 || parcel.weightKg > MAX_DELIVERY_WEIGHT_KG)) issues.push({ code: 'DELIVERY_CAPACITY_EXCEEDED', sellerId, weightKg: parcel.weightKg, message: `${this._seller(sellerId).name}: ${parcel.weightKg} kg supera el límite de ${MAX_DELIVERY_WEIGHT_KG} kg por envío. Reduce la cantidad o elige recogida antes de confirmar.` });
      const shippingCents = mode === 'delivery' && covered ? deliveryFee : 0;
      return { sellerId, itemsCents, shippingCents, totalCents: itemsCents + shippingCents, promise, parcel };
    });
    const totals = { itemsCents: total(sellerQuotes, s => s.itemsCents), shippingCents: total(sellerQuotes, s => s.shippingCents), totalCents: total(sellerQuotes, s => s.totalCents) };
    const createdAt = this._now();
    const shoppingSegment = currency === 'CUP' ? 'resident' : 'diaspora';
    const shoppingContext = { segment: shoppingSegment, currency, country: currency === 'CUP' ? 'Cuba' : currency === this._state.shoppingContext.currency ? this._state.shoppingContext.country : null };
    return { id: `Q-${hash(fingerprint({ lines, zoneId, mode, currency, totals, createdAt }))}`, currency, shoppingSegment, shoppingContext, zoneId, zoneLabel: zone.name, mode, covered, available: !issues.length, issues, lines, sellerQuotes, totals, promise, createdAt, expiresAt: new Date(new Date(createdAt).getTime() + 30 * 60 * 1000).toISOString() };
  }

  quote(input = {}) {
    try {
      const quote = this._quote(input);
      if (quote.issues.length) return { ok: false, error: { code: quote.issues[0].code, message: quote.issues[0].message }, data: clone(quote) };
      return { ok: true, data: clone(quote) };
    } catch (error) { return failure(error); }
  }

  _recipient(recipient, mode) {
    requireThat(recipient && text(recipient.name).length >= 2, 'INVALID_RECIPIENT', 'Indica el nombre de quien recibirá el pedido.');
    requireThat(text(recipient.phone).replace(/\D/g, '').length >= 7, 'INVALID_RECIPIENT', 'Indica un teléfono de contacto válido para la demostración.');
    requireThat(mode === 'pickup' || text(recipient.address).length >= 5, 'INVALID_RECIPIENT', 'Indica una dirección de entrega completa.');
    return { name: text(recipient.name, 100), phone: text(recipient.phone, 40), address: text(recipient.address, 300), reference: text(recipient.reference, 300) };
  }

  _newOrder(quote, recipient, { buyerId = 'buyer-demo', buyerName, kind = 'retail', quoteId = quote.id } = {}) {
    const currency = this._currency(quote.currency);
    requireThat(quote.covered && quote.available, quote.issues[0]?.code || 'NOT_AVAILABLE', quote.issues[0]?.message || 'No se puede confirmar esta cotización.');
    this._checkDeliveryCapacity(quote.lines, quote.mode);
    const validatedRecipient = this._recipient(recipient, quote.mode);
    requireThat(quote.mode!=='delivery'||coherent(validatedRecipient.address,quote.zoneId),'ZONE_ADDRESS_MISMATCH','La dirección menciona otro municipio. Revisa dirección y tarifa antes de pagar.');
    const pending=this._state.orders.find(o=>o.paymentStatus==='unknown'&&o.buyerId===buyerId&&o.currency===quote.currency&&o.zoneId===quote.zoneId&&o.mode===quote.mode&&sameParty(o.recipient,validatedRecipient)&&sameCart(o.lines,quote.lines));
    requireThat(!pending,'PENDING_SIMILAR_ORDER',`Ya hay un pago pendiente en ${pending?.id}. Resuelve ese pedido antes de repetir la compra.`);
    requireThat(this._state.buyers.some(b => b.id === buyerId), 'BUYER_NOT_FOUND', 'El comprador no existe en esta simulación.');
    for (const line of quote.lines) {
      const stock = this._state.inventory[line.productId];
      requireThat(stock && stock.onHand - stock.reserved >= line.qty, 'INSUFFICIENT_STOCK', 'Las existencias han cambiado. Revisa la cotización.');
    }
    const id = this._id('ORD');
    const lines = quote.lines.map((line, i) => ({ ...clone(line), id: `${id}-L${i + 1}` }));
    const createdAt = this._now();
    const sellerOrders = quote.sellerQuotes.map((s, i) => ({ id: `${id}-S${i + 1}`, sellerId: s.sellerId, status: 'pending_payment', lineIds: lines.filter(l => l.sellerId === s.sellerId).map(l => l.id), totals: { itemsCents: s.itemsCents, shippingCents: s.shippingCents, totalCents: s.totalCents }, promise: s.promise, stockConsumed: false, deliveredAt: null }));
    const shoppingSegment = currency === 'CUP' ? 'resident' : 'diaspora';
    const shoppingContext = { segment: shoppingSegment, currency, country: quote.shoppingContext?.country || (currency === 'CUP' ? 'Cuba' : null) };
    const order = { id, number: id, kind, currency, shoppingSegment, shoppingContext, buyerId, buyerName: text(buyerName || this._state.buyers.find(b => b.id === buyerId)?.name, 120), recipient: validatedRecipient, zoneId: quote.zoneId, zoneLabel: quote.zoneLabel, mode: quote.mode, promise: quote.promise, lines, totals: clone(quote.totals), sellerOrders, paymentStatus: 'unpaid', status: 'awaiting_payment', reservationStatus: 'held', createdAt, updatedAt: createdAt, quoteId, captureAllocations: [] };
    for (const line of lines) this._state.inventory[line.productId].reserved += line.qty;
    this._state.orders.push(order);
    return order;
  }

  createOrder({ recipient, buyerId = 'buyer-demo', idempotencyKey } = {}) {
    // Retrying the accepted intention after its cart was cleared recovers the
    // same order. Reusing its key with another nonempty cart is a conflict.
    const cart = { ...clone(this._state.cart), currency: this._state.shoppingContext.currency };
    const previous = idempotencyKey && this._state.idempotency[`order.create:${idempotencyKey}`];
    if (previous && cart.items.length === 0) {
      try { const acceptedCart = JSON.parse(previous.signature).cart; cart.items = acceptedCart.items; cart.currency = acceptedCart.currency || 'USD'; } catch { /* legacy or invalid intention will fail comparison */ }
    }
    return this._run('order.create', { recipient, buyerId, cart }, () => {
      const quote = this._quote({ currency: cart.currency });
      const order = this._newOrder(quote, recipient, { buyerId });
      this._state.cart.items = [];
      return order;
    }, idempotencyKey);
  }

  _journal(type, referenceId, orderId, entries, evidence, currency = orderId ? this._order(orderId).currency : 'USD') {
    this._currency(currency);
    requireThat(!orderId || this._order(orderId).currency === currency, 'CURRENCY_MISMATCH', 'El asiento debe usar la moneda del pedido.');
    const clean = entries.filter(e => e.debitCents || e.creditCents);
    requireThat(clean.length >= 2 && total(clean, e => e.debitCents) === total(clean, e => e.creditCents), 'UNBALANCED_LEDGER', 'La operación no puede generar un asiento descuadrado.');
    const journal = { id: this._id('JRN'), type, referenceId, currency, orderId: orderId || null, createdAt: this._now(), entries: clean, evidence };
    this._state.ledger.push(journal);
    return journal;
  }

  _capture(order, payment) {
    requireThat(!this._captured(order.id), 'ALREADY_PAID', 'Este pedido ya tiene un cobro confirmado.');
    requireThat(order.status !== 'cancelled', 'ORDER_CANCELLED', 'El pedido está cancelado.');
    const allocations = [];
    for (const sub of order.sellerOrders) {
      const seller = this._seller(sub.sellerId);
      if (seller.isPlatformStore) allocations.push({ account: `revenue:own_goods:${seller.id}`, sellerId: seller.id, kind: 'own_goods', amountCents: sub.totals.itemsCents });
      else {
        const commission = Math.round(sub.totals.itemsCents * seller.commissionBps / 10000);
        allocations.push({ account: `payable:${seller.id}`, sellerId: seller.id, kind: 'merchant', amountCents: sub.totals.itemsCents - commission });
        if (commission) allocations.push({ account: `revenue:commission:${seller.id}`, sellerId: seller.id, kind: 'commission', amountCents: commission });
      }
      if (sub.totals.shippingCents) allocations.push({ account: `revenue:delivery:${seller.id}`, sellerId: seller.id, kind: 'delivery', amountCents: sub.totals.shippingCents });
      sub.status = 'paid';
    }
    order.captureAllocations = allocations;
    payment.status = 'succeeded';
    payment.resolvedAt = this._now();
    this._journal('capture', payment.id, order.id, [{ account: 'cash:simulation', debitCents: payment.amountCents, creditCents: 0 }, ...allocations.map(a => ({ account: a.account, debitCents: 0, creditCents: a.amountCents }))], { providerRef: payment.providerRef, paymentId: payment.id, isExample: true });
    this._refreshOrder(order);
  }

  pay(orderId, { outcome = 'success', currency, idempotencyKey } = {}) {
    return this._run('payment.attempt', { orderId, outcome, currency }, () => {
      const order = this._order(orderId);
      requireThat(currency === undefined || currency === order.currency, 'CURRENCY_MISMATCH', 'El cobro debe conservar la moneda del pedido.');
      requireThat(['success', 'declined', 'unknown'].includes(outcome), 'INVALID_OUTCOME', 'Elige éxito, rechazo o confirmación pendiente.');
      requireThat(order.status !== 'cancelled', 'ORDER_CANCELLED', 'El pedido está cancelado.');
      const successful = this._state.payments.find(p => p.orderId === orderId && p.status === 'succeeded');
      if (successful) return { orderId, paymentId: successful.id, payment: successful, order };
      requireThat(!this._state.payments.some(p => p.orderId === orderId && p.status === 'unknown'), 'PAYMENT_UNKNOWN', 'Resuelve el intento pendiente antes de iniciar otro cobro.');
      this._checkDeliveryCapacity(order.lines, order.mode);
      const id = this._id('PAY');
      const payment = { id, orderId, currency: order.currency, status: outcome === 'success' ? 'succeeded' : outcome, amountCents: order.totals.totalCents, providerRef: `SIM-${id}`, createdAt: this._now(), resolvedAt: outcome === 'unknown' ? null : this._now() };
      // Capture performs its duplicate check before this successful attempt is added.
      if (outcome === 'success') this._capture(order, payment);
      this._state.payments.push(payment);
      this._refreshOrder(order);
      return { orderId, paymentId: payment.id, payment, order };
    }, idempotencyKey);
  }

  resolvePayment(paymentId, { outcome, idempotencyKey } = {}) {
    return this._run('payment.resolve', { paymentId, outcome }, () => {
      requireThat(['success', 'declined'].includes(outcome), 'INVALID_OUTCOME', 'Resuelve con éxito o rechazo confirmado.');
      const payment = this._state.payments.find(p => p.id === paymentId);
      requireThat(payment, 'PAYMENT_NOT_FOUND', 'No existe ese intento de pago.');
      const order = this._order(payment.orderId);
      const target = outcome === 'success' ? 'succeeded' : 'declined';
      if (payment.status !== 'unknown') {
        requireThat(payment.status === target, 'PAYMENT_ALREADY_RESOLVED', 'El intento ya tiene otra resolución confirmada.');
        return { orderId: order.id, paymentId, payment, order };
      }
      if (outcome === 'success') this._capture(order, payment);
      else { payment.status = 'declined'; payment.resolvedAt = this._now(); }
      this._refreshOrder(order);
      return { orderId: order.id, paymentId, payment, order };
    }, idempotencyKey);
  }

  _parcelStatus(order) {
    const statuses = order.sellerOrders.map(sub => sub.status);
    if (statuses.every(s => s === 'cancelled')) return 'cancelled';
    if (statuses.every(s => s === 'delivered')) return 'delivered';
    if (statuses.includes('delivered')) return 'partially_delivered';
    if (statuses.every(s => s === 'returned')) return 'returned';
    if (statuses.includes('returned')) return 'partially_returned';
    return ['out_for_delivery', 'preparing', 'ready', 'paid'].find(s => statuses.includes(s)) || 'awaiting_payment';
  }

  _refreshOrder(order) {
    const captured = this._captured(order.id);
    const refunded = this._refunded(order.id);
    const attempts = this._state.payments.filter(p => p.orderId === order.id);
    if (captured) order.paymentStatus = refunded === captured ? 'refunded' : refunded ? 'partially_refunded' : 'paid';
    else if (attempts.some(p => p.status === 'unknown')) order.paymentStatus = 'unknown';
    else if (attempts.length && attempts[attempts.length - 1].status === 'declined') order.paymentStatus = 'declined';
    else order.paymentStatus = 'unpaid';
    order.status = this._parcelStatus(order);
    const held = order.sellerOrders.some(s => !s.stockConsumed && s.status !== 'cancelled');
    order.reservationStatus = held ? 'held' : order.sellerOrders.some(s => s.stockConsumed) ? 'consumed' : 'released';
    order.updatedAt = this._now();
  }

  _releaseSub(order, sub) {
    if (!sub.stockConsumed && sub.status !== 'cancelled') for (const line of order.lines.filter(l => sub.lineIds.includes(l.id))) this._state.inventory[line.productId].reserved -= line.qty;
    sub.status = 'cancelled';
  }

  cancelOrder(orderId, { reason = 'Cancelación de ejemplo' } = {}) {
    return this._run('order.cancel', { orderId, reason }, () => {
      const order = this._order(orderId);
      requireThat(!this._captured(orderId), 'PAID_ORDER', 'Un pedido cobrado se resuelve mediante una devolución trazable.');
      requireThat(!this._state.payments.some(p => p.orderId === orderId && p.status === 'unknown'), 'PAYMENT_UNKNOWN', 'Resuelve el pago pendiente antes de liberar su reserva.');
      for (const sub of order.sellerOrders) this._releaseSub(order, sub);
      order.cancelReason = text(reason);
      this._refreshOrder(order);
      return order;
    });
  }

  _fulfill(order, sellerId, status) {
    const sub = this._sub(order, sellerId);
    if (sub.status === status) return order;
    // Money gates preparation and dispatch. Once custody has already left the
    // store, a later refund cannot erase the fact of physical receipt.
    const receiptAfterDispatch = status === 'delivered' && sub.status === 'out_for_delivery' && sub.stockConsumed;
    requireThat(receiptAfterDispatch || this._captured(order.id) > this._refunded(order.id, true), 'PAYMENT_REQUIRED', 'Se necesita un cobro confirmado que no esté devuelto ni reservado íntegramente para devolución antes de preparar o despachar.');
    const transitions = { paid: ['preparing'], preparing: ['ready'], ready: [order.mode === 'pickup' ? 'delivered' : 'out_for_delivery'], out_for_delivery: ['delivered'] };
    requireThat((transitions[sub.status] || []).includes(status), 'INVALID_TRANSITION', 'El pedido debe avanzar por preparación, listo, reparto y entrega en ese orden.');
    if ((status === 'out_for_delivery' || status === 'delivered') && !sub.stockConsumed) {
      for (const line of order.lines.filter(l => sub.lineIds.includes(l.id))) {
        const stock = this._state.inventory[line.productId];
        requireThat(stock.reserved >= line.qty && stock.onHand >= line.qty, 'INVALID_RESERVATION', 'La reserva no permite despachar esa cantidad.');
        stock.onHand -= line.qty;
        stock.reserved -= line.qty;
      }
      sub.stockConsumed = true;
    }
    sub.status = status;
    if (status === 'delivered') sub.deliveredAt = this._now();
    this._refreshOrder(order);
    return order;
  }

  fulfill(orderId, sellerId, status) {
    return this._run('fulfillment.advance', { orderId, sellerId, status }, () => this._fulfill(this._order(orderId), sellerId, status));
  }

  setOnline(online) {
    return this._run('connection.set', { online }, () => { requireThat(typeof online === 'boolean', 'INVALID_CONNECTION', 'La conexión debe ser un valor booleano.'); this._state.online = online; return { online }; });
  }

  captureDeliveryOffline(orderId, sellerId, { note = '', idempotencyKey } = {}) {
    return this._run('delivery.capture_local', { orderId, sellerId, note }, () => {
      const order = this._order(orderId);
      const sub = this._sub(order, sellerId);
      requireThat(sub.status === 'out_for_delivery' || (order.mode === 'pickup' && sub.status === 'ready'), 'INVALID_TRANSITION', 'Solo se puede registrar una entrega que esté en reparto o una recogida lista.');
      const existing = this._state.offlineEvents.find(e => e.orderId === orderId && e.sellerId === sellerId && e.status === 'pending');
      if (existing) return existing;
      const event = { id: this._id('OFF'), orderId, sellerId, type: 'delivery_observed', status: 'pending', note: text(note), capturedAt: this._now(), syncedAt: null, error: null };
      this._state.offlineEvents.push(event);
      return event;
    }, idempotencyKey);
  }

  syncOffline() {
    return this._run('delivery.sync', {}, () => {
      requireThat(this._state.online, 'OFFLINE', 'Vuelve a conectar la simulación antes de sincronizar.');
      let accepted = 0;
      let rejected = 0;
      const events = [];
      for (const event of this._state.offlineEvents.filter(e => e.status === 'pending')) {
        try {
          const order = this._order(event.orderId);
          this._fulfill(order, event.sellerId, 'delivered');
          event.status = 'accepted';
          accepted++;
        } catch (error) { event.status = 'rejected'; event.error = { code: error.code || 'SYNC_CONFLICT', message: error.message }; rejected++; }
        event.syncedAt = this._now();
        events.push(event);
      }
      return { accepted, rejected, events };
    });
  }

  openIncident(orderId, { type = 'delivery', note = '', lineId = null } = {}) {
    return this._run('incident.open', { orderId, type, note, lineId }, () => {
      const order = this._order(orderId);
      requireThat(text(note).length >= 3, 'INCIDENT_DETAIL_REQUIRED', 'Describe qué ocurrió para registrar la incidencia.');
      requireThat(!lineId || order.lines.some(l => l.id === lineId), 'LINE_NOT_FOUND', 'La línea no pertenece al pedido.');
      const incident = { id: this._id('INC'), orderId, type: text(type, 60), note: text(note, 1200), lineId, status: 'open', createdAt: this._now() };
      this._state.incidents.push(incident);
      return incident;
    });
  }

  resolveIncident(incidentId, { note = '', refundId = null, idempotencyKey } = {}) {
    return this._run('incident.resolve', { incidentId, note, refundId }, () => {
      const incident = this._state.incidents.find(item => item.id === incidentId);
      requireThat(incident, 'INCIDENT_NOT_FOUND', 'No existe esa incidencia.');
      requireThat(incident.status === 'open', 'INCIDENT_ALREADY_RESOLVED', 'La incidencia ya tiene una resolución registrada.');
      requireThat(text(note).length >= 3, 'RESOLUTION_DETAIL_REQUIRED', 'Describe cómo se ha resuelto esta incidencia concreta.');
      if (refundId) {
        const refund = this._state.refunds.find(item => item.id === refundId);
        requireThat(refund && refund.orderId === incident.orderId, 'INVALID_INCIDENT_REFUND', 'La devolución debe pertenecer al mismo pedido que la incidencia.');
        requireThat(refund.status === 'succeeded', 'REFUND_NOT_COMPLETED', 'La devolución debe estar confirmada antes de vincularla a la resolución.');
        if (incident.lineId && refund.lineId) requireThat(incident.lineId === refund.lineId, 'INVALID_INCIDENT_REFUND', 'La devolución corresponde a otra línea.');
        if (incident.lineId && refund.subOrderId) requireThat(this._order(incident.orderId).sellerOrders.some(s => s.id === refund.subOrderId && s.lineIds.includes(incident.lineId)), 'INVALID_INCIDENT_REFUND', 'La devolución corresponde a otro subpedido.');
      }
      // Case closure is explicit. It neither confirms physical delivery/return
      // nor changes stock, payment, refund or merchant-settlement records.
      incident.status = 'resolved';
      incident.resolution = 'manual';
      incident.resolutionNote = text(note, 1200);
      incident.resolvedAt = this._now();
      if (refundId) incident.refundId = refundId;
      return incident;
    }, idempotencyKey);
  }

  previewRefund(orderId, { lineId = null, subOrderId = null, amountCents } = {}) {
    const order = this._order(orderId), base = order.captureAllocations || [];
    requireThat(!lineId || !subOrderId, 'INVALID_REFUND_SCOPE', 'Elige una línea o un subpedido, no ambos.');
    requireThat(!lineId || order.lines.some(l => l.id === lineId), 'LINE_NOT_FOUND', 'La línea no pertenece al pedido.');
    const sub = subOrderId && order.sellerOrders.find(s => s.id === subOrderId);
    requireThat(!subOrderId || sub, 'SUBORDER_NOT_FOUND', 'El subpedido no pertenece al pedido.');
    const groups = base.map(account => {
      const lines = order.lines.filter(l => l.sellerId === account.sellerId);
      if (account.kind === 'delivery') return [{ lineId: null, remaining: account.amountCents }];
      const prices = lines.map(l => l.subtotalCents);
      const commission = base.find(a => a.sellerId === account.sellerId && a.kind === 'commission')?.amountCents || 0;
      const fees = prorate(commission, prices);
      return lines.map((l,i) => ({ lineId: l.id, remaining: account.kind === 'commission' ? fees[i] : prices[i]-fees[i] }));
    });
    // Replay the actual account debits in reservation order. Legacy general refunds
    // consumed each account pro rata; never redistribute a debit to another seller.
    for (const r of this._state.refunds.filter(r => r.orderId === orderId && ['pending','succeeded'].includes(r.status))) {
      for (const debit of r.allocations) {
        const group = groups[base.findIndex(a => a.account === debit.account)].filter(b => !r.lineId || b.lineId === r.lineId);
        const used = prorate(debit.amountCents, group.map(b => b.remaining));
        group.forEach((b,i) => { b.remaining -= used[i]; });
      }
    }
    const weights = groups.map((group,i) => sub && base[i].sellerId !== sub.sellerId ? 0 : total(group.filter(b => !lineId || b.lineId === lineId), b => b.remaining));
    const availableCents = total(weights);
    const requested = amountCents === undefined ? availableCents : amountCents;
    requireThat(isInteger(requested) && requested >= 0 && requested <= availableCents, 'REFUND_EXCEEDS_SCOPE', 'El importe supera el saldo disponible del artículo o subpedido seleccionado.');
    const shares = prorate(requested, weights);
    return { availableCents, currency: order.currency, allocations: base.map((a,i) => ({ ...a, amountCents: shares[i] })).filter(a => a.amountCents) };
  }

  _completeRefund(refund) {
    if (refund.status === 'succeeded') return refund;
    const order = this._order(refund.orderId);
    refund.status = 'succeeded';
    refund.completedAt = this._now();
    this._journal('refund', refund.id, order.id, [...refund.allocations.map(a => ({ account: a.account, debitCents: a.amountCents, creditCents: 0 })), { account: 'cash:simulation', debitCents: 0, creditCents: refund.amountCents }], { providerRef: refund.providerRef, refundId: refund.id, isExample: true });
    if (this._refunded(order.id) === this._captured(order.id)) for (const sub of order.sellerOrders) if (!sub.stockConsumed) this._releaseSub(order, sub);
    // A financial refund does not prove that any customer case is resolved.
    // Each incident needs its own resolution or a linked delivery confirmation.
    this._refreshOrder(order);
    return refund;
  }

  refund(orderId, { amountCents, reason = 'Devolución de ejemplo', currency, idempotencyKey, pending = false, lineId, subOrderId } = {}) {
    const scope = { ...(lineId ? { lineId } : {}), ...(subOrderId ? { subOrderId } : {}) };
    return this._run('refund.request', { orderId, amountCents, reason, pending, currency, ...scope }, () => {
      const order = this._order(orderId);
      requireThat(currency === undefined || currency === order.currency, 'CURRENCY_MISMATCH', 'La devolución debe conservar la moneda del pedido.');
      requireThat(isInteger(amountCents) && amountCents > 0, 'INVALID_AMOUNT', 'La devolución debe ser un número entero positivo de centavos.');
      requireThat(amountCents <= this._captured(orderId) - this._refunded(orderId, true), 'REFUND_EXCEEDS_CAPTURE', 'La suma de devoluciones, incluidas las pendientes, supera el importe cobrado disponible.');
      const id = this._id('REF');
      const { allocations } = this.previewRefund(orderId, { amountCents, ...scope });
      const refund = { id, orderId, currency: order.currency, amountCents, status: 'pending', reason: text(reason, 600), ...scope, scope: lineId ? 'line' : subOrderId ? 'suborder' : 'general', allocations, providerRef: `SIM-${id}`, createdAt: this._now(), completedAt: null };
      this._state.refunds.push(refund);
      this._onRefundCommitted?.(orderId);
      if (!pending) this._completeRefund(refund);
      return refund;
    }, idempotencyKey);
  }

  completeRefund(refundId) {
    return this._run('refund.complete', { refundId }, () => {
      const refund = this._state.refunds.find(r => r.id === refundId);
      requireThat(refund, 'REFUND_NOT_FOUND', 'No existe esa devolución.');
      return this._completeRefund(refund);
    });
  }

  _sellerFinance(sellerId, currency = 'USD') {
    this._currency(currency);
    const seller = this._seller(sellerId);
    const orders = this._state.orders.filter(o => o.currency === currency && this._captured(o.id) && o.sellerOrders.some(s => s.sellerId === sellerId));
    const financial = orders.map(order => {
      const sub = this._sub(order, sellerId);
      const allocations = order.captureAllocations.filter(a => a.sellerId === sellerId);
      const shareKind = seller.isPlatformStore ? 'own_goods' : 'merchant';
      const share = total(allocations.filter(a => a.kind === shareKind), a => a.amountCents);
      const refunds = this._state.refunds.filter(r => r.orderId === order.id);
      const succeeded = total(refunds.filter(r => r.status === 'succeeded'), r => total(r.allocations.filter(a => a.sellerId === sellerId && a.kind === shareKind), a => a.amountCents));
      const pending = total(refunds.filter(r => r.status === 'pending'), r => total(r.allocations.filter(a => a.sellerId === sellerId && a.kind === shareKind), a => a.amountCents));
      return { orderId: order.id, gross: sub.totals.itemsCents, commission: total(allocations.filter(a => a.kind === 'commission'), a => a.amountCents), share, succeeded, pending, delivered: sub.status === 'delivered' };
    });
    return { seller, financial };
  }

  merchantBalance(sellerId, currency = 'USD') {
    this._currency(currency);
    try {
      const { seller, financial } = this._sellerFinance(sellerId, currency);
      const settledCents = total(this._state.settlements.filter(s => s.sellerId === sellerId && s.currency === currency), s => s.amountCents);
      const netEarnedCents = total(financial, f => f.share - f.succeeded);
      const pendingRefundCents = total(financial, f => f.pending);
      const payableCents = seller.isPlatformStore ? 0 : netEarnedCents - settledCents;
      const deliveredNet = total(financial.filter(f => f.delivered), f => f.share - f.succeeded - f.pending);
      const eligibleCents = seller.isPlatformStore ? 0 : Math.max(0, Math.min(deliveredNet - settledCents, payableCents - pendingRefundCents));
      return { sellerId, currency, grossSalesCents: total(financial, f => f.gross), commissionCents: total(financial, f => f.commission), refundsCents: total(financial, f => f.succeeded), pendingRefundCents, netEarnedCents, settledCents, payableCents, eligibleCents, heldCents: Math.max(0, payableCents - eligibleCents), recoveryDueCents: Math.max(0, -payableCents), isPlatformStore: seller.isPlatformStore };
    } catch { return { sellerId, currency, grossSalesCents: 0, commissionCents: 0, refundsCents: 0, pendingRefundCents: 0, netEarnedCents: 0, settledCents: 0, payableCents: 0, eligibleCents: 0, heldCents: 0, recoveryDueCents: 0, isPlatformStore: false }; }
  }

  settleMerchant(sellerId, { currency = 'USD', idempotencyKey } = {}) {
    return this._run('merchant.settle', { sellerId, currency }, () => {
      this._currency(currency);
      const seller = this._seller(sellerId);
      requireThat(!seller.isPlatformStore, 'OWN_STORE', 'Las ventas de tienda propia no se liquidan como deuda a un tercero.');
      const balance = this.merchantBalance(sellerId, currency);
      requireThat(balance.eligibleCents > 0, 'NO_ELIGIBLE_BALANCE', 'No hay saldo entregado y disponible para liquidar.');
      const id = this._id('SET');
      const { financial } = this._sellerFinance(sellerId, currency);
      const history = this._state.settlements.filter(s => s.sellerId === sellerId && s.currency === currency);
      const booked = new Map(), legacy = new Map();
      for (const payment of history) {
        if (!payment.allocations) { legacy.set(payment.id, payment.amountCents); continue; }
        for (const row of payment.allocations) {
          if (row.orderId) booked.set(row.orderId, (booked.get(row.orderId) || 0) + row.amountCents);
          else legacy.set(row.settlementId, (legacy.get(row.settlementId) || 0) + row.amountCents);
        }
      }
      const allocations = financial.filter(f => f.delivered).map(f => ({ orderId: f.orderId, amountCents: f.share - f.succeeded - f.pending - (booked.get(f.orderId) || 0) })).filter(row => row.amountCents);
      // Older payments did not preserve the split. Carry their recorded amount, never invent a per-order attribution.
      for (const [settlementId, amount] of legacy) if (amount) allocations.push({ settlementId, amountCents: -amount });
      requireThat(total(allocations, a => a.amountCents) === balance.eligibleCents, 'SETTLEMENT_MISMATCH', 'El desglose no concilia con el saldo disponible.');
      const settlement = { id, sellerId, currency, amountCents: balance.eligibleCents, allocations, orderIds: allocations.map(a => a.orderId).filter(Boolean), reference: `SIM-${id}`, createdAt: this._now(), status: 'paid' };
      this._state.settlements.push(settlement);
      this._journal('settlement', id, null, [{ account: `payable:${sellerId}`, debitCents: settlement.amountCents, creditCents: 0 }, { account: 'cash:simulation', debitCents: 0, creditCents: settlement.amountCents }], { settlementRef: settlement.reference, sellerId, orderIds: settlement.orderIds, allocations, isExample: true }, currency);
      return settlement;
    }, idempotencyKey);
  }

  adjustStock(productId, delta, { reason = 'Ajuste de ejemplo' } = {}) {
    return this._run('inventory.adjust', { productId, delta, reason }, () => {
      this._product(productId);
      requireThat(isInteger(delta) && Math.abs(delta) <= 100000, 'INVALID_QUANTITY', 'El ajuste debe ser un número entero de unidades.');
      const stock = this._state.inventory[productId];
      requireThat(stock.onHand + delta >= stock.reserved && stock.onHand + delta >= 0, 'RESERVED_STOCK', 'El ajuste no puede dejar menos existencias que las unidades ya reservadas.');
      const movement = { id: this._id('ADJ'), productId, before: stock.onHand, delta, after: stock.onHand + delta, reason: text(reason), at: this._now() };
      (this._state.inventoryAdjustments ??= []).push(movement);
      stock.onHand = movement.after;
      stock.lastAdjustment = movement;
      return stock;
    });
  }

  createB2BQuote({ buyerName, items, zoneId = 'centro-habana', mode = 'delivery', discountBps = 0, currency = 'USD' } = {}) {
    return this._run('b2b.quote', { buyerName, items, zoneId, mode, discountBps, currency }, () => {
      requireThat(text(buyerName).length >= 2, 'INVALID_BUYER', 'Indica el nombre del negocio de ejemplo.');
      const quote = this._quote({ items, zoneId, mode, discountBps, currency });
      requireThat(quote.available, quote.issues[0]?.code || 'NOT_AVAILABLE', quote.issues[0]?.message || 'La oferta no está disponible.');
      const b2b = { ...quote, id: this._id('B2B'), buyerName: text(buyerName, 120), items: quote.lines.map(l => ({ productId: l.productId, qty: l.qty })), discountBps, status: 'draft', version: 1, expiresAt: new Date(new Date(this._now()).getTime() + 24 * 60 * 60 * 1000).toISOString(), acceptedAt: null, orderId: null };
      this._state.b2bQuotes.push(b2b);
      return b2b;
    });
  }

  acceptB2BQuote(quoteId, { recipient, idempotencyKey } = {}) {
    return this._run('b2b.accept', { quoteId, recipient }, () => {
      const quote = this._state.b2bQuotes.find(q => q.id === quoteId);
      requireThat(quote, 'QUOTE_NOT_FOUND', 'No existe esa cotización de negocio.');
      if (quote.status === 'accepted') return this._order(quote.orderId);
      requireThat(new Date(quote.expiresAt).getTime() > new Date(this._now()).getTime(), 'QUOTE_EXPIRED', 'La cotización ha vencido. Solicita una nueva versión.');
      const order = this._newOrder(quote, recipient, { kind: 'b2b', buyerName: quote.buyerName, quoteId: quote.id });
      quote.status = 'accepted';
      quote.acceptedAt = this._now();
      quote.orderId = order.id;
      return order;
    }, idempotencyKey);
  }

  applyMerchant({ name, contact, category } = {}) {
    return this._run('merchant.apply', { name, contact, category }, () => {
      requireThat(text(name).length >= 2 && text(contact).length >= 3, 'INVALID_APPLICATION', 'Indica nombre y contacto de ejemplo para revisar la solicitud.');
      const application = { id: this._id('APP'), name: text(name, 120), contact: text(contact, 160), category: text(category || 'General', 80), status: 'pending', note: null, createdAt: this._now(), reviewedAt: null, sellerId: null };
      this._state.applications.push(application);
      return application;
    });
  }

  reviewMerchant(applicationId, { decision, note = '' } = {}) {
    return this._run('merchant.review', { applicationId, decision, note }, () => {
      requireThat(['approved', 'rejected'].includes(decision), 'INVALID_DECISION', 'Elige aprobar o rechazar.');
      const application = this._state.applications.find(a => a.id === applicationId);
      requireThat(application, 'APPLICATION_NOT_FOUND', 'No existe esa solicitud.');
      if (application.status !== 'pending') { requireThat(application.status === decision, 'ALREADY_REVIEWED', 'Esta solicitud ya recibió otra decisión.'); return application; }
      application.status = decision;
      application.note = text(note, 600);
      application.reviewedAt = this._now();
      if (decision === 'approved') {
        const id = `example-${application.id.toLowerCase()}`;
        this._state.sellers.push({ id, name: `${application.name} · ejemplo`, legalName: 'Comerciante ficticio · admisión simulada', isPlatformStore: false, commissionBps: 500, status: 'approved', isExample: true, applicationId });
        application.sellerId = id;
      }
      return application;
    });
  }

  metrics({ currency = 'USD' } = {}) {
    this._currency(currency);
    const state = this._state;
    const paidOrders = state.orders.filter(o => o.currency === currency && this._captured(o.id) > 0);
    const capturedCents = total(state.payments.filter(p => p.currency === currency && p.status === 'succeeded'), p => p.amountCents);
    const refundedCents = total(state.refunds.filter(r => r.currency === currency && r.status === 'succeeded'), r => r.amountCents);
    const balances = state.sellers.filter(s => !s.isPlatformStore).map(s => this.merchantBalance(s.id, currency));
    const revenueEntries = state.ledger.filter(j => j.currency === currency).flatMap(j => j.entries).filter(e => e.account.startsWith('revenue:'));
    return {
      currency,
      ordersCount: state.orders.length,
      paidOrdersCount: paidOrders.length,
      paidOrdersAllCurrenciesCount: state.orders.filter(o => this._captured(o.id) > 0).length,
      deliveredOrdersCount: state.orders.filter(o => o.status === 'delivered').length,
      unknownPaymentsCount: state.payments.filter(p => p.status === 'unknown').length,
      openIncidentsCount: state.incidents.filter(i => i.status === 'open').length,
      offlinePendingCount: state.offlineEvents.filter(e => e.status === 'pending').length,
      offlinePendingBySource: { legacy: state.offlineEvents.filter(e => e.status === 'pending').length, courier: 0 },
      grossMerchandiseCents: total(paidOrders, o => o.totals.itemsCents),
      capturedCents, refundedCents,
      pendingRefundCents: total(state.refunds.filter(r => r.currency === currency && r.status === 'pending'), r => r.amountCents),
      netCapturedCents: capturedCents - refundedCents,
      platformRevenueCents: total(revenueEntries, e => e.creditCents - e.debitCents),
      merchantPayableCents: total(balances, b => b.payableCents),
      merchantEligibleCents: total(balances, b => b.eligibleCents),
      settledCents: total(state.settlements.filter(s => s.currency === currency), s => s.amountCents),
      averageOrderCents: paidOrders.length ? Math.round(total(paidOrders, o => o.totals.totalCents) / paidOrders.length) : 0,
      availableStockUnits: total(Object.values(state.inventory), i => i.onHand - i.reserved),
      reservedStockUnits: total(Object.values(state.inventory), i => i.reserved),
      ledgerBalanced: state.ledger.every(j => total(j.entries, e => e.debitCents) === total(j.entries, e => e.creditCents)),
      b2bQuotesCount: state.b2bQuotes.length,
      b2bAcceptedCount: state.b2bQuotes.filter(q => q.status === 'accepted').length,
      merchantApplicationsCount: state.applications.length,
    };
  }

  _seed() {
    this._seeding = true;
    const recipient = this._state.recipients[0];
    const accepted = result => { if (!result.ok) throw new Error(`Invalid example seed: ${result.error.code} ${result.error.message}`); return result.data; };
    try {
      accepted(this.addCart('P5', 2));
      accepted(this.addCart('P6', 2));
      const delivered = accepted(this.createOrder({ recipient, idempotencyKey: 'seed-order-delivered' }));
      accepted(this.pay(delivered.id, { outcome: 'success', idempotencyKey: 'seed-payment-delivered' }));
      for (const status of ['preparing', 'ready', 'out_for_delivery', 'delivered']) accepted(this.fulfill(delivered.id, 'mercado-verde', status));

      accepted(this.addCart('P1', 1));
      accepted(this.addCart('P7', 2));
      const preparing = accepted(this.createOrder({ recipient: {...this._state.recipients[1],address:'Dirección de demostración 202, Centro Habana'}, idempotencyKey: 'seed-order-preparing' }));
      accepted(this.pay(preparing.id, { outcome: 'success', idempotencyKey: 'seed-payment-preparing' }));
      for (const sub of preparing.sellerOrders) accepted(this.fulfill(preparing.id, sub.sellerId, 'preparing'));

      accepted(this.setDestination({ zoneId: 'habana-vieja', mode: 'delivery' }));
      accepted(this.addCart('P3', 1));
      accepted(this.addCart('P4', 1));
      const uncertain = accepted(this.createOrder({ recipient:{...recipient,address:'Dirección de demostración 101, La Habana Vieja'}, idempotencyKey: 'seed-order-unknown' }));
      accepted(this.pay(uncertain.id, { outcome: 'unknown', idempotencyKey: 'seed-payment-unknown' }));

      accepted(this.createB2BQuote({ buyerName: 'Cafetería de demostración', items: [{ productId: 'P2', qty: 8 }, { productId: 'P4', qty: 4 }], zoneId: 'centro-habana', mode: 'pickup' }));
      accepted(this.applyMerchant({ name: 'Tienda de demostración', contact: 'comercio@example.invalid', category: 'Hogar' }));
      accepted(this.setDestination({ zoneId: 'centro-habana', mode: 'delivery' }));
    } finally { this._seeding = false; }
  }

  reset() {
    const before = this._state;
    try {
      this._state = this._initialState();
      if (this._seedDemo) this._seed();
      this._validateState(this._state);
      this._persist();
      this._notify();
      return { ok: true, data: this.snapshot };
    } catch (error) { this._state = before; return failure(error); }
  }
}

