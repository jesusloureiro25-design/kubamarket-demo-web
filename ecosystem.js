/**
 * KubaMarket ecosystem extensions — local demonstration, never a payment service.
 * All people, prices, travel times and capabilities are fictional. These local
 * transactions do not provide server authorization or multi-user concurrency.
 * Retail keeps separate USD and CUP books. Private goods and independent transport use
 * CUP examples in a separate operational register; currencies are never added.
 */
import { Simulation, MAX_DELIVERY_WEIGHT_KG } from './engine.js';
import { coherent } from './descubrir.js';

const copy = value => JSON.parse(JSON.stringify(value));
const clean = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const sum = (rows, pick = row => row) => rows.reduce((value, row) => value + pick(row), 0);
const integer = value => Number.isSafeInteger(value);
const check = (condition, code, message) => {
  if (!condition) { const error = new Error(message); error.code = code; throw error; }
};
const SIZES = { small: 1, medium: 2, large: 3 };
const ACTIVE_ASSIGNMENT = ['accepted', 'picked_up', 'recipient_absent', 'return_requested'];
const BEFORE_PICKUP = ['awaiting_payment', 'offered', 'accepted'];
const TERMINAL = ['delivered', 'returned', 'cancelled'];
const JOB_STATES = [...BEFORE_PICKUP, 'picked_up', 'recipient_absent', 'return_requested', ...TERMINAL];
const COLLECTIONS = ['listings', 'listingDeals', 'couriers', 'deliveryJobs', 'transportPayments', 'courierSettlements', 'ecosystemLedger', 'solidarityCampaigns', 'solidarityContributions', 'solidarityApplications', 'offlineCourierEvents'];

export class PlatformSimulation extends Simulation {
  constructor(options = {}) {
    super(options);
    // Upgrade an existing professional-commerce save without replacing its data.
    // User actions below all use the inherited atomic _run transaction.
    let upgraded = this._retailProjectionsMigrated === true;
    if (this._state.ecosystemVersion !== 1) {
      Object.assign(this._state, this._ecosystemInitial());
      if (this._seedDemo) this._seedListings();
      upgraded = true;
    }
    if (!Array.isArray(this._state.offlineCourierEvents)) { this._state.offlineCourierEvents = []; upgraded = true; }
    if (upgraded) {
      this._validateState(this._state);
      try { this._persist(); }
      catch { this._state.storageWarning = 'La ampliación está en memoria. No se aceptarán cambios que no puedan guardarse.'; }
    }
  }

  _initialState() { return { ...super._initialState(), ...this._ecosystemInitial() }; }

  _migrateCommerceState(state) {
    state = super._migrateCommerceState(state);
    this._retailProjectionsMigrated = false;
    for (const job of state?.deliveryJobs || []) {
      if (this._markCourierPaymentReview(job, state)) this._retailProjectionsMigrated = true;
      if (this._projectRetailReturn(job, state)) this._retailProjectionsMigrated = true;
    }
    return state;
  }

  _ecosystemInitial() {
    return {
      ecosystemVersion: 1, listings: [], listingDeals: [], deliveryJobs: [],
      transportPayments: [], courierSettlements: [], ecosystemLedger: [], offlineCourierEvents: [],
      solidarityContributions: [], solidarityApplications: [],
      couriers: [
        { id: 'COURIER-BIKE', name: 'Diana · ejemplo', vehicle: 'Bicicleta', available: true, capacityKg: 8, sizeCapacity: 'small', verificationStatus: 'demo_eligible', etaMinutesByZone: { 'centro-habana': 4, 'habana-vieja': 12, playa: 24 }, isExample: true },
        { id: 'COURIER-MOTO', name: 'Luis · ejemplo', vehicle: 'Moto', available: true, capacityKg: 20, sizeCapacity: 'medium', verificationStatus: 'demo_eligible', etaMinutesByZone: { 'centro-habana': 7, 'habana-vieja': 8, playa: 13 }, isExample: true },
        { id: 'COURIER-VAN', name: 'Rosa · ejemplo', vehicle: 'Furgoneta', available: true, capacityKg: 150, sizeCapacity: 'large', verificationStatus: 'demo_eligible', etaMinutesByZone: { 'centro-habana': 12, 'habana-vieja': 15, playa: 10 }, isExample: true },
      ],
      solidarityCampaigns: [{
        id: 'SOL-ESSENTIALS', title: 'Una cesta de aseo, una ayuda concreta', currency: 'USD',
        description: 'Presupuesto ficticio por cesta. Registrar una aplicación identifica el destino previsto; no acredita compra ni entrega.',
        costs: { goodsCents: 2400, deliveryCents: 350, coordinationCents: 0, totalCents: 2750 },
        isExample: true,
      }],
    };
  }

  _seed() { super._seed(); this._seedListings(); }

  _seedListings() {
    if (this._state.listings.length) return;
    const createdAt = this._now();
    this._state.listings.push(
      { id: 'LST-CHAIR', title: 'Silla de madera', description: 'Mueble usado de ejemplo. Una unidad; revisar estado antes de acordar la compra.', sellerName: 'Carmen · particular ficticio', priceCents: 850000, currency: 'CUP', zoneId: 'centro-habana', pickup: { name: 'Carmen · ejemplo', phone: '+53 00000003', address: 'Dirección ficticia de recogida 301, Centro Habana', reference: 'No realizar entregas.' }, weightKg: 8, size: 'medium', status: 'available', dealId: null, createdAt, isExample: true },
      { id: 'LST-SHELF', title: 'Estantería para el hogar', description: 'Estantería usada de ejemplo. Una unidad; necesita vehículo con capacidad para muebles.', sellerName: 'Miguel · particular ficticio', priceCents: 1850000, currency: 'CUP', zoneId: 'playa', pickup: { name: 'Miguel · ejemplo', phone: '+53 00000004', address: 'Dirección ficticia de recogida 402, Playa', reference: 'No realizar entregas.' }, weightKg: 35, size: 'large', status: 'available', dealId: null, createdAt, isExample: true },
    );
  }

  _validateState(state) {
    super._validateState(state);
    if (state.ecosystemVersion === undefined) return; // Legacy save, upgraded by constructor.
    check(state.ecosystemVersion === 1, 'INVALID_ECOSYSTEM', 'La versión del ecosistema local no es compatible.');
    for (const key of COLLECTIONS) {
      if (key === 'offlineCourierEvents' && state[key] === undefined) continue; // Earlier ecosystem save.
      check(Array.isArray(state[key]) && state[key].length <= 20000, 'INVALID_ECOSYSTEM', `La colección ${key} no es válida.`);
      check(new Set(state[key].map(row => row.id)).size === state[key].length, 'DUPLICATE_REFERENCE', `Hay referencias repetidas en ${key}.`);
    }
    for (const listing of state.listings) {
      check(integer(listing.priceCents) && listing.priceCents > 0 && listing.currency === 'CUP', 'INVALID_AMOUNT', 'El precio del anuncio debe expresarse en centavos CUP enteros.');
      check(['available', 'reserved', 'sold'].includes(listing.status), 'INVALID_LISTING_STATE', 'El anuncio tiene un estado no válido.');
      const active = state.listingDeals.filter(deal => deal.listingId === listing.id && !['cancelled', 'closed_return'].includes(deal.status));
      check(active.length <= 1, 'DUPLICATE_RESERVATION', 'Una unidad particular no puede tener dos compromisos activos.');
      check(listing.status === 'available' ? !listing.dealId && !active.length : active.length === 1 && active[0].id === listing.dealId, 'INVALID_LISTING_RESERVATION', 'El anuncio y su reserva no coinciden.');
    }
    for (const job of state.deliveryJobs) {
      check(JOB_STATES.includes(job.status) && ['USD', 'CUP'].includes(job.currency), 'INVALID_DELIVERY', 'El envío tiene un estado o una moneda no válidos.');
      check(integer(job.feeCents) && job.feeCents >= 0 && integer(job.payoutCents) && job.payoutCents >= 0 && job.payoutCents <= job.feeCents, 'INVALID_AMOUNT', 'Los importes de transporte no cuadran.');
      check(new Set([job.pickupCode, job.deliveryCode, job.returnCode]).size === 3, 'INVALID_DELIVERY_CODES', 'Recogida, entrega y retorno deben tener códigos distintos.');
      if (ACTIVE_ASSIGNMENT.includes(job.status) || ['delivered', 'returned'].includes(job.status)) check(state.couriers.some(courier => courier.id === job.courierId), 'INVALID_COURIER', 'El envío necesita un repartidor asignado.');
      if (job.settlementReview) {
        check(['pending', 'released'].includes(job.settlementReview.status) && ['delivered', 'returned'].includes(job.status), 'INVALID_SETTLEMENT_REVIEW', 'La revisión económica requiere un servicio físicamente completado.');
        check(!(job.settlementReview.status === 'pending' && job.settledAt), 'INVALID_SETTLEMENT_REVIEW', 'Un servicio retenido no puede figurar como liquidado.');
      }
      if (job.kind === 'retail') {
        const order = state.orders.find(order => order.id === job.orderId);
        check(order && order.sellerOrders.some(sub => sub.sellerId === job.sellerId) && job.currency === order.currency, 'INVALID_RETAIL_LINK', 'El envío debe estar vinculado a un subpedido y conservar su moneda.');
        check(state.deliveryJobs.filter(other => other.orderId === job.orderId && other.sellerId === job.sellerId && other.kind === 'retail' && other.status !== 'cancelled').length <= 1, 'DUPLICATE_DELIVERY', 'Un subpedido no puede tener dos envíos activos.');
      }
    }
    for (const courier of state.couriers) check(state.deliveryJobs.filter(job => job.courierId === courier.id && ACTIVE_ASSIGNMENT.includes(job.status)).length <= 1, 'COURIER_BUSY', 'Un repartidor no puede aceptar dos envíos simultáneos en este piloto.');
    for (const event of state.offlineCourierEvents || []) {
      check(['pending', 'accepted', 'rejected'].includes(event.status), 'INVALID_OFFLINE_EVENT', 'La prueba de reparto tiene un estado no válido.');
      const job = state.deliveryJobs.find(job => job.id === event.jobId);
      check(job, 'INVALID_OFFLINE_EVENT', 'La prueba pendiente no tiene un envío vinculado.');
      if (event.status === 'pending') check(job.status === 'picked_up' && job.pendingOfflineEventId === event.id && job.courierId === event.courierId, 'INVALID_OFFLINE_EVENT', 'La prueba pendiente no coincide con la custodia del envío.');
    }
    for (const contribution of state.solidarityContributions) {
      const applied = sum(state.solidarityApplications.filter(application => application.contributionId === contribution.id), application => application.amountCents);
      check(contribution.currency === 'USD' && integer(contribution.amountCents) && contribution.amountCents > 0 && contribution.appliedCents === applied && applied <= contribution.amountCents, 'INVALID_SOLIDARITY_APPLICATION', 'La aplicación solidaria supera la aportación disponible.');
      check(contribution.costs.totalCents === contribution.costs.goodsCents + contribution.costs.deliveryCents + contribution.costs.coordinationCents && contribution.amountCents === contribution.costs.totalCents * contribution.basketCount, 'INVALID_SOLIDARITY_COST', 'El presupuesto solidario no cuadra.');
    }
    for (const row of [...state.transportPayments, ...state.courierSettlements, ...state.ecosystemLedger]) check(integer(row.amountCents) && row.amountCents >= 0 && ['CUP', 'USD'].includes(row.currency), 'INVALID_AMOUNT', 'El registro del ecosistema contiene un importe no válido.');
    for (const courier of state.couriers) for (const currency of ['CUP', 'USD']) {
      const earned = sum(state.deliveryJobs.filter(job => job.courierId === courier.id && job.currency === currency && ['delivered', 'returned'].includes(job.status)), job => job.payoutCents);
      const settled = sum(state.courierSettlements.filter(item => item.courierId === courier.id && item.currency === currency), item => item.amountCents);
      check(settled <= earned, 'COURIER_OVERPAID', 'La liquidación supera el transporte completado por el repartidor.');
    }
  }

  getListing(id) { const value = this._state.listings.find(row => row.id === id); return value ? copy(value) : null; }
  getListingDeal(id) { const value = this._state.listingDeals.find(row => row.id === id); return value ? copy(value) : null; }
  getDeliveryJob(id) { const value = this._state.deliveryJobs.find(row => row.id === id); return value ? copy(value) : null; }
  metrics(options) {
    const metrics = super.metrics(options);
    const courier = (this._state.offlineCourierEvents || []).filter(event => event.status === 'pending').length;
    const legacy = metrics.offlinePendingCount;
    return { ...metrics, offlinePendingCount: legacy + courier, offlinePendingBySource: { legacy, courier } };
  }
  _listing(id) { const value = this._state.listings.find(row => row.id === id); check(value, 'LISTING_NOT_FOUND', 'No existe ese anuncio.'); return value; }
  _deal(id) { const value = this._state.listingDeals.find(row => row.id === id); check(value, 'DEAL_NOT_FOUND', 'No existe esa reserva particular.'); return value; }
  _job(id) { const value = this._state.deliveryJobs.find(row => row.id === id); check(value, 'DELIVERY_NOT_FOUND', 'No existe ese envío.'); return value; }
  _courier(id) { const value = this._state.couriers.find(row => row.id === id); check(value, 'COURIER_NOT_FOUND', 'No existe ese perfil de reparto.'); return value; }
  _online() { check(this._state.online, 'OFFLINE', 'Vuelve a conexión simulada para confirmar esta operación. Esta maqueta no sincroniza asignaciones entre dispositivos.'); }
  _covered(zoneId) { const zone = this._state.zones.find(zone => zone.id === zoneId); check(zone?.covered, 'NO_COVERAGE', 'La zona elegida no tiene reparto en esta demostración.'); return zone; }
  _package(weightKg, size) { check(Number.isFinite(weightKg) && weightKg > 0 && weightKg <= MAX_DELIVERY_WEIGHT_KG && Object.hasOwn(SIZES, size), 'INVALID_PACKAGE', `Indica un peso mayor que 0 y hasta ${MAX_DELIVERY_WEIGHT_KG} kg y un tamaño pequeño, mediano o grande.`); }
  _movement(type, referenceId, currency, amountCents, details = {}) {
    check(integer(amountCents) && amountCents >= 0 && ['CUP', 'USD'].includes(currency), 'INVALID_AMOUNT', 'El importe debe expresarse en centavos enteros con moneda.');
    const movement = { id: this._id('ECO'), type, referenceId, currency, amountCents, ...copy(details), createdAt: this._now(), isExample: true };
    this._state.ecosystemLedger.push(movement);
    return movement;
  }

  publishListing({ title, description = '', sellerName, priceCents, zoneId = 'centro-habana', pickup, weightKg = 1, size = 'small', idempotencyKey } = {}) {
    return this._run('listing.publish', { title, description, sellerName, priceCents, zoneId, pickup, weightKg, size }, () => {
      check(clean(title).length >= 3 && clean(sellerName).length >= 2, 'INVALID_LISTING', 'Indica un título y el nombre del vendedor particular.');
      check(integer(priceCents) && priceCents > 0 && priceCents <= 100000000, 'INVALID_AMOUNT', 'Indica un precio CUP positivo en centavos enteros.');
      this._covered(zoneId); this._package(weightKg, size);
      check(coherent(pickup?.address,zoneId),'ZONE_ADDRESS_MISMATCH','Revisa el municipio de recogida del anuncio.');
      const listing = { id: this._id('LST'), title: clean(title, 140), description: clean(description, 1200), sellerName: clean(sellerName, 100), priceCents, currency: 'CUP', zoneId, pickup: this._recipient(pickup, 'delivery'), weightKg, size, status: 'available', dealId: null, createdAt: this._now(), isExample: true };
      this._state.listings.push(listing);
      return listing;
    }, idempotencyKey);
  }

  reserveListing(listingId, { buyerName, recipient, recipientZoneId, agreementDeclared = false, idempotencyKey } = {}) {
    return this._run('listing.reserve', { listingId, buyerName, recipient, recipientZoneId, agreementDeclared }, () => {
      const listing = this._listing(listingId);
      check(listing.status === 'available', 'LISTING_UNAVAILABLE', 'La única unidad del anuncio ya está reservada o vendida.');
      check(clean(buyerName).length >= 2, 'INVALID_BUYER', 'Indica el nombre de quien reserva.');
      check(agreementDeclared === true, 'PRIVATE_AGREEMENT_REQUIRED', 'Confirma que el precio del artículo se acuerda y se paga entre las partes, fuera del cobro de la plataforma.');
      const destinationZoneId = recipientZoneId || listing.zoneId; this._covered(destinationZoneId);
      check(coherent(recipient?.address,destinationZoneId),'ZONE_ADDRESS_MISMATCH','Revisa el municipio de destino antes de reservar.');
      const deal = { id: this._id('DEAL'), listingId, buyerName: clean(buyerName, 100), recipient: this._recipient(recipient, 'delivery'), recipientZoneId: destinationZoneId, priceCents: listing.priceCents, currency: 'CUP', paymentArrangement: 'between_parties', agreementDeclared: true, productPaymentStatus: 'not_processed_by_platform', status: 'reserved', deliveryJobId: null, createdAt: this._now(), isExample: true };
      this._state.listingDeals.push(deal);
      listing.status = 'reserved'; listing.dealId = deal.id;
      return deal;
    }, idempotencyKey);
  }

  cancelListingReservation(dealId, { reason = 'Reserva anulada por acuerdo de las partes' } = {}) {
    return this._run('listing.cancel_reservation', { dealId, reason }, () => {
      const deal = this._deal(dealId);
      if (deal.status === 'cancelled') return deal;
      check(deal.status === 'reserved', 'ALREADY_PICKED_UP', 'Tras la recogida hay que completar la entrega o registrar el retorno; no se puede liberar la unidad.');
      if (deal.deliveryJobId) this._cancelJob(this._job(deal.deliveryJobId), reason);
      deal.status = 'cancelled'; deal.cancelReason = clean(reason, 600); deal.cancelledAt = this._now();
      const listing = this._listing(deal.listingId); listing.status = 'available'; listing.dealId = null;
      return deal;
    });
  }

  confirmListingHandover(dealId, { agreementConfirmed = false, idempotencyKey } = {}) {
    return this._run('listing.handover', { dealId, agreementConfirmed }, () => {
      const deal = this._deal(dealId);
      if (deal.status === 'completed') return deal;
      check(deal.status === 'reserved' && (!deal.deliveryJobId || this._job(deal.deliveryJobId).status === 'cancelled'), 'DELIVERY_IN_PROGRESS', 'Completa o cancela el envío contratado antes de registrar una entrega en mano.');
      check(agreementConfirmed === true, 'HANDOVER_CONFIRMATION_REQUIRED', 'Confirma que las partes han realizado la entrega en mano. Esto no acredita un pago del artículo.');
      deal.status = 'completed'; deal.completedAt = this._now(); deal.handoverMode = 'between_parties';
      this._listing(deal.listingId).status = 'sold';
      return deal;
    }, idempotencyKey);
  }

  relistReturnedListing(dealId, { idempotencyKey } = {}) {
    return this._run('listing.relist_after_return', { dealId }, () => {
      const deal = this._deal(dealId);
      if (deal.status === 'closed_return') return this._listing(deal.listingId);
      check(deal.status === 'returned' && deal.deliveryJobId && this._job(deal.deliveryJobId).status === 'returned', 'RETURN_NOT_CONFIRMED', 'Antes de volver a ofrecer la unidad hay que acreditar su retorno al remitente.');
      deal.status = 'closed_return'; deal.closedAt = this._now();
      const listing = this._listing(deal.listingId); listing.status = 'available'; listing.dealId = null;
      return listing;
    }, idempotencyKey);
  }

  _newDelivery({ kind, label, pickup, recipient, zoneId, pickupZoneId = zoneId, weightKg, size, feeCents, currency, paymentStatus, ...links }) {
    this._covered(zoneId); this._covered(pickupZoneId); this._package(weightKg, size);
    check(coherent(pickup?.address,pickupZoneId),'ZONE_ADDRESS_MISMATCH','La dirección de recogida no coincide con su municipio.');
    check(coherent(recipient?.address,zoneId),'ZONE_ADDRESS_MISMATCH','La dirección de entrega no coincide con su municipio.');
    const id = this._id('JOB');
    const firstCode = 100000 + (this._state.nextId * 3) % 899997;
    const job = {
      id, kind, label: clean(label, 160), pickup: this._recipient(pickup, 'delivery'), recipient: this._recipient(recipient, 'delivery'),
      zoneId, pickupZoneId, weightKg, size, currency, feeCents, payoutCents: Math.floor(feeCents * 0.8),
      status: paymentStatus === 'pending' ? 'awaiting_payment' : 'offered', paymentStatus,
      courierId: null, pickupCode: String(firstCode), deliveryCode: String(firstCode + 1), returnCode: String(firstCode + 2),
      attempts: [], proofs: [], pendingOfflineEventId: null, settledAt: null, createdAt: this._now(), updatedAt: this._now(),
      rateNote: 'Tarifa y reparto 80/20 ficticios para probar el recorrido; no son condiciones comerciales reales.',
      ...links, isExample: true,
    };
    this._state.deliveryJobs.push(job);
    return job;
  }

  _transportFee(zoneId, size) {
    this._covered(zoneId);
    return { small: 25000, medium: 60000, large: 150000 }[size] + { 'centro-habana': 0, 'habana-vieja': 10000, playa: 20000 }[zoneId];
  }

  createDelivery({ label = 'Paquete de ejemplo', pickup, recipient, zoneId = 'centro-habana', pickupZoneId = zoneId, weightKg = 1, size = 'small', idempotencyKey } = {}) {
    return this._run('delivery.create_standalone', { label, pickup, recipient, zoneId, pickupZoneId, weightKg, size }, () => {
      this._package(weightKg, size);
      return this._newDelivery({ kind: 'standalone', label, pickup, recipient, zoneId, pickupZoneId, weightKg, size, feeCents: this._transportFee(zoneId, size), currency: 'CUP', paymentStatus: 'pending' });
    }, idempotencyKey);
  }

  createListingDelivery(dealId, { idempotencyKey } = {}) {
    return this._run('delivery.create_classified', { dealId }, () => {
      const deal = this._deal(dealId); const listing = this._listing(deal.listingId);
      check(deal.status === 'reserved', 'DEAL_NOT_RESERVED', 'La reserva particular debe seguir activa.');
      if (deal.deliveryJobId && this._job(deal.deliveryJobId).status !== 'cancelled') return this._job(deal.deliveryJobId);
      const zoneId = deal.recipientZoneId || listing.zoneId;
      const job = this._newDelivery({ kind: 'classified', dealId, listingId: listing.id, label: listing.title, pickup: listing.pickup, recipient: deal.recipient, zoneId, pickupZoneId: listing.zoneId, weightKg: listing.weightKg, size: listing.size, feeCents: this._transportFee(zoneId, listing.size), currency: 'CUP', paymentStatus: 'pending' });
      deal.deliveryJobId = job.id;
      return job;
    }, idempotencyKey);
  }

  createRetailDelivery(orderId, sellerId, { idempotencyKey } = {}) {
    return this._run('delivery.create_retail', { orderId, sellerId }, () => {
      const order = this._order(orderId); const sub = this._sub(order, sellerId);
      const existing = this._state.deliveryJobs.find(job => job.kind === 'retail' && job.orderId === orderId && job.sellerId === sellerId && job.status !== 'cancelled');
      if (existing) return existing;
      check(order.mode === 'delivery', 'PICKUP_ORDER', 'Este pedido se recoge en punto; no necesita un repartidor.');
      check(sub.status === 'ready', 'ORDER_NOT_READY', 'El vendedor debe confirmar preparación y paquete listo antes de solicitar un repartidor.');
      check(this._captured(orderId) > this._refunded(orderId, true), 'PAYMENT_REQUIRED', 'El pedido debe tener cobro disponible confirmado.');
      const seller = this._seller(sellerId);
      const lines = order.lines.filter(line => sub.lineIds.includes(line.id));
      const { weightKg, size } = this._parcelForLines(lines);
      return this._newDelivery({ kind: 'retail', orderId, sellerId, label: `${seller.name} · ${order.number}`, pickup: { name: seller.name, phone: '+53 00000000', address: `Recogida ficticia de ${seller.name}, Centro Habana`, reference: 'No realizar entregas.' }, recipient: order.recipient, zoneId: order.zoneId, pickupZoneId: 'centro-habana', weightKg, size, feeCents: sub.totals.shippingCents, currency: order.currency, paymentStatus: 'included_in_order' });
    }, idempotencyKey);
  }

  payTransport(jobId, { outcome = 'success', idempotencyKey } = {}) {
    return this._run('transport.payment', { jobId, outcome }, () => {
      this._online();
      const job = this._job(jobId);
      check(job.kind !== 'retail', 'TRANSPORT_ALREADY_INCLUDED', 'El transporte profesional ya está incluido en el pedido; no se cobra otra vez.');
      check(['success', 'declined'].includes(outcome), 'INVALID_OUTCOME', 'Elige pago simulado confirmado o rechazado.');
      if (job.paymentStatus === 'paid_demo') return job;
      check(job.status === 'awaiting_payment', 'INVALID_DELIVERY_STATE', 'Este envío ya no admite un pago de transporte.');
      const payment = { id: this._id('TPAY'), jobId, currency: job.currency, amountCents: job.feeCents, status: outcome === 'success' ? 'succeeded_demo' : 'declined_demo', type: 'charge', createdAt: this._now(), isExample: true };
      this._state.transportPayments.push(payment);
      if (outcome === 'success') {
        job.paymentStatus = 'paid_demo'; job.status = 'offered'; job.updatedAt = this._now();
        this._movement('transport_payment', payment.id, job.currency, payment.amountCents, { jobId, excludesPrivateGoods: true });
      }
      return job;
    }, idempotencyKey);
  }

  _jobCanDispatch(job) {
    if (job.kind === 'retail') {
      const order = this._state.orders.find(order => order.id === job.orderId);
      const sub = order?.sellerOrders.find(sub => sub.sellerId === job.sellerId);
      return Boolean(sub?.status === 'ready' && this._captured(order.id) > this._refunded(order.id, true));
    }
    if (job.kind === 'classified' && this._deal(job.dealId).status !== 'reserved') return false;
    return job.paymentStatus === 'paid_demo';
  }

  eligibleCouriers(jobId) {
    const job = this._state.deliveryJobs.find(job => job.id === jobId);
    if (!job || job.status !== 'offered' || !this._state.online || !this._jobCanDispatch(job)) return [];
    return this._state.couriers
      .filter(courier => courier.available && courier.verificationStatus === 'demo_eligible' && courier.capacityKg >= job.weightKg && SIZES[courier.sizeCapacity] >= SIZES[job.size] && Number.isFinite(courier.etaMinutesByZone[job.pickupZoneId]) && !this._state.deliveryJobs.some(other => other.courierId === courier.id && ACTIVE_ASSIGNMENT.includes(other.status)))
      .map(courier => ({ ...copy(courier), etaMinutes: courier.etaMinutesByZone[job.pickupZoneId] }))
      .sort((a, b) => a.etaMinutes - b.etaMinutes || a.capacityKg - b.capacityKg || a.id.localeCompare(b.id));
  }

  setCourierAvailability(courierId, available) {
    return this._run('courier.availability', { courierId, available }, () => {
      check(typeof available === 'boolean', 'INVALID_AVAILABILITY', 'La disponibilidad debe ser verdadera o falsa.');
      const courier = this._courier(courierId); courier.available = available;
      return courier;
    });
  }

  acceptDelivery(jobId, courierId, { idempotencyKey } = {}) {
    return this._run('delivery.accept', { jobId, courierId }, () => {
      this._online(); const job = this._job(jobId);
      if (job.status === 'accepted' && job.courierId === courierId) return job;
      check(job.status === 'offered', 'DELIVERY_ALREADY_ASSIGNED', 'El envío ya está asignado o no está disponible.');
      const eligible = this.eligibleCouriers(jobId).find(courier => courier.id === courierId);
      check(eligible, 'COURIER_INELIGIBLE', 'El repartidor no está disponible, no cubre la zona o no tiene la capacidad necesaria.');
      job.courierId = courierId; job.status = 'accepted'; job.acceptedAt = this._now(); job.updatedAt = this._now(); job.pickupEtaMinutes = eligible.etaMinutes;
      return job;
    }, idempotencyKey);
  }

  _assigned(job, courierId) { check(job.courierId === courierId && Boolean(courierId), 'WRONG_COURIER', 'La operación corresponde al repartidor que aceptó este envío.'); }
  _proof(job, kind, courierId) { job.proofs.push({ kind, courierId, codeValidated: true, at: this._now(), isExample: true }); job.updatedAt = this._now(); }

  confirmPickup(jobId, { courierId, code, idempotencyKey } = {}) {
    return this._run('delivery.pickup', { jobId, courierId, code }, () => {
      this._online(); const job = this._job(jobId); this._assigned(job, courierId);
      check(String(code) === job.pickupCode, 'INVALID_PICKUP_CODE', 'El código de recogida no coincide. No uses el código de entrega.');
      if (job.status === 'picked_up') return job;
      check(job.status === 'accepted', 'INVALID_DELIVERY_STATE', 'Primero debe aceptar el envío un repartidor elegible.');
      check(this._jobCanDispatch(job), 'DISPATCH_NO_LONGER_AVAILABLE', 'El pedido o la reserva han cambiado; hay que resolverlo antes de recoger.');
      if (job.kind === 'retail') super._fulfill(this._order(job.orderId), job.sellerId, 'out_for_delivery');
      if (job.kind === 'classified') this._deal(job.dealId).status = 'in_transit';
      job.status = 'picked_up'; job.pickedUpAt = this._now(); this._proof(job, 'pickup', courierId);
      return job;
    }, idempotencyKey);
  }

  confirmDelivery(jobId, { courierId, code, idempotencyKey } = {}) {
    return this._run('delivery.complete', { jobId, courierId, code }, () => {
      this._online();
      return this._completeCourierDelivery(this._job(jobId), { courierId, code });
    }, idempotencyKey);
  }

  _completeCourierDelivery(job, { courierId, code, source = 'online' }) {
    this._assigned(job, courierId);
    check(String(code) === job.deliveryCode, 'INVALID_DELIVERY_CODE', 'El código de entrega no coincide. El código de recogida no acredita la entrega.');
    if (job.status === 'delivered') return job;
    check(job.status === 'picked_up', 'INVALID_DELIVERY_STATE', 'Hay que recoger el paquete y resolver cualquier intento fallido antes de entregarlo.');
    check(!job.pendingOfflineEventId || source === 'offline_sync', 'PENDING_OFFLINE_PROOF', 'Hay una prueba pendiente. Sincronízala antes de realizar otra confirmación.');
    if (job.kind === 'retail') {
      const order = this._order(job.orderId);
      super._fulfill(order, job.sellerId, 'delivered');
      const sub = this._sub(order, job.sellerId);
      if (sub.deliveryException?.jobId === job.id) sub.deliveryException = { ...sub.deliveryException, status: 'resolved', resolution: 'delivery_confirmed', resolvedAt: this._now() };
      for (const incident of this._state.incidents.filter(incident => incident.deliveryJobId === job.id && incident.status === 'open')) {
        incident.status = 'resolved'; incident.resolution = 'delivery_confirmed'; incident.resolvedAt = this._now();
      }
    }
    if (job.kind === 'classified') {
      const deal = this._deal(job.dealId); deal.status = 'completed'; deal.completedAt = this._now();
      this._listing(deal.listingId).status = 'sold';
    }
    job.status = 'delivered'; job.deliveredAt = this._now(); job.pendingOfflineEventId = null; this._proof(job, 'delivery', courierId);
    if (source !== 'online') job.proofs[job.proofs.length - 1].source = source;
    this._markCourierPaymentReview(job);
    this._movement('courier_earned', job.id, job.currency, job.payoutCents, { courierId, jobId: job.id, source: job.kind === 'retail' ? 'retail_shipping_included' : 'independent_transport' });
    return job;
  }

  _onRefundCommitted(orderId) {
    for (const job of this._state.deliveryJobs) if (job.orderId === orderId) this._markCourierPaymentReview(job);
  }

  _markCourierPaymentReview(job, state = this._state) {
    if (job.kind !== 'retail' || !['delivered', 'returned'].includes(job.status) || job.settledAt || job.settlementReview) return false;
    const captured = this._captured(job.orderId, state);
    if (!captured || captured !== this._refunded(job.orderId, true, state)) return false;
    job.settlementReview = { status: 'pending', reason: 'retail_payment_review', orderId: job.orderId, createdAt: this._now(), payoutCents: job.payoutCents };
    return true;
  }

  resolveCourierSettlementReview(jobId, { note = '', idempotencyKey } = {}) {
    return this._run('courier.review.release', { jobId, note }, () => {
      this._online(); const job = this._job(jobId);
      check(['delivered', 'returned'].includes(job.status) && job.settlementReview, 'NO_SETTLEMENT_REVIEW', 'No hay una remuneración retenida para este servicio completado.');
      if (job.settlementReview.status === 'released') return job;
      check(clean(note).length >= 8, 'REVIEW_NOTE_REQUIRED', 'Describe la comprobación de la recepción o retorno y la remuneración acordada.');
      job.settlementReview = { ...job.settlementReview, status: 'released', note: clean(note, 1000), reviewedAt: this._now() };
      this._movement('courier_review_released', job.id, job.currency, 0, { jobId: job.id, courierId: job.courierId, payoutCents: job.payoutCents, note: job.settlementReview.note });
      return job;
    }, idempotencyKey);
  }

  reviewRejectedCourierProof(eventId, { note = '', idempotencyKey } = {}) {
    return this._run('courier.offline.review', { eventId, note }, () => {
      this._online();
      const event = this._state.offlineCourierEvents.find(row => row.id === eventId);
      check(event?.status === 'rejected' && event.rejectionCode === 'PAYMENT_REQUIRED', 'PROOF_NOT_REVIEWABLE', 'Sólo se revisa aquí una prueba histórica rechazada por el reembolso del pedido.');
      if (event.review?.status === 'accepted') return this._job(event.jobId);
      check(clean(note).length >= 8, 'REVIEW_NOTE_REQUIRED', 'Describe la evidencia de recepción que se ha revisado.');
      const job = this._job(event.jobId);
      check(!job.pendingOfflineEventId, 'PENDING_OFFLINE_PROOF', 'Sincroniza primero la nueva prueba pendiente de este envío.');
      this._completeCourierDelivery(job, { courierId: event.courierId, code: event.providedCode, source: 'historical_proof_review' });
      // Preserve the original rejection; append an explicit subsequent decision.
      event.review = { status: 'accepted', note: clean(note, 1000), reviewedAt: this._now() };
      return job;
    }, idempotencyKey);
  }

  captureCourierDeliveryOffline(jobId, { courierId, code, note = '', idempotencyKey } = {}) {
    return this._run('courier.offline.capture', { jobId, courierId, code, note }, () => {
      check(!this._state.online, 'OFFLINE_CAPTURE_ONLY', 'Esta acción guarda una prueba mientras la conexión simulada está desactivada.');
      const job = this._job(jobId); this._assigned(job, courierId);
      check(job.status === 'picked_up', 'INVALID_DELIVERY_STATE', 'Sólo puede guardarse una prueba de entrega después de la recogida.');
      check(String(code) === job.deliveryCode, 'INVALID_DELIVERY_CODE', 'La prueba pendiente necesita el código de entrega, distinto del de recogida.');
      const existing = this._state.offlineCourierEvents.find(event => event.jobId === jobId && event.status === 'pending');
      if (existing) return existing;
      const event = { id: this._id('COFF'), jobId, courierId, providedCode: String(code), note: clean(note, 1000), status: 'pending', capturedAt: this._now(), syncedAt: null, rejectionReason: null, isExample: true };
      this._state.offlineCourierEvents.push(event); job.pendingOfflineEventId = event.id; job.updatedAt = this._now();
      return event;
    }, idempotencyKey);
  }

  syncCourierDeliveries() {
    return this._run('courier.offline.sync', {}, () => {
      this._online(); const accepted = []; const rejected = [];
      const ids = this._state.offlineCourierEvents.filter(event => event.status === 'pending').map(event => event.id);
      for (const id of ids) {
        const beforeEvent = copy(this._state);
        try {
          const event = this._state.offlineCourierEvents.find(event => event.id === id);
          this._completeCourierDelivery(this._job(event.jobId), { courierId: event.courierId, code: event.providedCode, source: 'offline_sync' });
          event.status = 'accepted'; event.syncedAt = this._now(); accepted.push(copy(event));
        } catch (error) {
          this._state = beforeEvent;
          const event = this._state.offlineCourierEvents.find(event => event.id === id);
          event.status = 'rejected'; event.syncedAt = this._now(); event.rejectionReason = error.message; event.rejectionCode = error.code || 'INVALID_OPERATION';
          const job = this._job(event.jobId); job.pendingOfflineEventId = null; job.updatedAt = this._now();
          rejected.push(copy(event));
        }
      }
      return { accepted, rejected };
    });
  }

  reportRecipientAbsent(jobId, { courierId, note = 'Destinatario ausente en el intento de entrega' } = {}) {
    return this._run('delivery.recipient_absent', { jobId, courierId, note }, () => {
      this._online(); const job = this._job(jobId); this._assigned(job, courierId);
      check(job.status === 'picked_up', 'INVALID_DELIVERY_STATE', 'Sólo puede registrarse un intento fallido después de la recogida.');
      check(!job.pendingOfflineEventId, 'PENDING_OFFLINE_PROOF', 'Sincroniza la prueba pendiente antes de registrar otro intento.');
      check(clean(note).length >= 3, 'INCIDENT_DETAIL_REQUIRED', 'Describe el intento de entrega.');
      job.status = 'recipient_absent'; job.updatedAt = this._now();
      job.attempts.push({ id: this._id('ATT'), outcome: 'recipient_absent', courierId, note: clean(note, 600), at: this._now() });
      this._retailException(job, 'recipient_absent', note);
      return job;
    });
  }

  rescheduleDelivery(jobId, { window } = {}) {
    return this._run('delivery.reschedule', { jobId, window }, () => {
      const job = this._job(jobId);
      check(job.status === 'recipient_absent', 'INVALID_DELIVERY_STATE', 'Sólo se reprograma un envío cuyo intento ha fallado.');
      check(clean(window).length >= 3, 'DELIVERY_WINDOW_REQUIRED', 'Indica la nueva franja acordada con el destinatario.');
      job.status = 'picked_up'; job.rescheduledWindow = clean(window, 160); job.updatedAt = this._now();
      job.attempts.push({ id: this._id('ATT'), outcome: 'rescheduled', window: job.rescheduledWindow, at: this._now() });
      this._retailException(job, 'rescheduled', `Nueva franja: ${job.rescheduledWindow}`);
      return job;
    });
  }

  requestReturn(jobId, { reason = 'Retorno acordado tras intento fallido' } = {}) {
    return this._run('delivery.return_requested', { jobId, reason }, () => {
      const job = this._job(jobId);
      if (job.status === 'return_requested') return job;
      check(['picked_up', 'recipient_absent'].includes(job.status), 'INVALID_DELIVERY_STATE', 'Sólo se retorna un paquete recogido y aún no entregado.');
      check(!job.pendingOfflineEventId, 'PENDING_OFFLINE_PROOF', 'Sincroniza la prueba de entrega pendiente antes de solicitar un retorno.');
      check(clean(reason).length >= 3, 'RETURN_REASON_REQUIRED', 'Describe por qué debe retornar el paquete.');
      job.status = 'return_requested'; job.returnReason = clean(reason, 600); job.updatedAt = this._now();
      if (job.kind === 'classified') this._deal(job.dealId).status = 'returning';
      this._retailException(job, 'return_requested', reason);
      return job;
    });
  }

  confirmReturn(jobId, { courierId, code, idempotencyKey } = {}) {
    return this._run('delivery.return_complete', { jobId, courierId, code }, () => {
      this._online(); const job = this._job(jobId); this._assigned(job, courierId);
      check(String(code) === job.returnCode, 'INVALID_RETURN_CODE', 'El código de retorno al remitente no coincide.');
      if (job.status === 'returned') return job;
      check(job.status === 'return_requested', 'INVALID_DELIVERY_STATE', 'Primero hay que acordar y solicitar el retorno.');
      job.status = 'returned'; job.returnedAt = this._now(); this._proof(job, 'return', courierId);
      if (job.kind === 'classified') this._deal(job.dealId).status = 'returned';
      this._projectRetailReturn(job, this._state);
      this._retailException(job, 'returned', 'Retorno acreditado. Resolver por separado revisión física, inventario y eventual devolución económica.');
      this._markCourierPaymentReview(job);
      this._movement('courier_earned', job.id, job.currency, job.payoutCents, { courierId, jobId, outcome: 'returned', note: 'El retorno demo completa el servicio con la tarifa inicial; no añade cargos ni acredita devolución del artículo.' });
      return job;
    }, idempotencyKey);
  }

  _projectRetailReturn(job, state) {
    if (job.kind !== 'retail' || job.status !== 'returned' || !job.proofs?.some(p => p.kind === 'return' && p.codeValidated)) return false;
    const order = state.orders.find(o => o.id === job.orderId);
    const sub = order?.sellerOrders.find(s => s.sellerId === job.sellerId);
    if (!sub?.stockConsumed || !['out_for_delivery', 'returned'].includes(sub.status)) return false;
    const previous = sub.status;
    sub.status = 'returned';
    const aggregate = this._parcelStatus(order);
    const changed = previous !== sub.status || order.status !== aggregate;
    order.status = aggregate;
    return changed;
  }

  _retailException(job, status, note) {
    if (job.kind !== 'retail') return;
    const order = this._order(job.orderId); const sub = this._sub(order, job.sellerId);
    sub.deliveryException = { jobId: job.id, status, note: clean(note, 600), at: this._now() };
    let incident = this._state.incidents.find(item => item.deliveryJobId === job.id && item.status === 'open');
    if (!incident) {
      incident = { id: this._id('INC'), orderId: order.id, deliveryJobId: job.id, type: 'delivery', note: clean(note, 1200), lineId: null, status: 'open', createdAt: this._now() };
      this._state.incidents.push(incident);
    } else incident.note = clean(note, 1200);
  }

  _cancelJob(job, reason) {
    if (job.status === 'cancelled') return job;
    check(BEFORE_PICKUP.includes(job.status), 'ALREADY_PICKED_UP', 'Después de recoger hay que entregar o retornar. Cancelar no devuelve físicamente el paquete.');
    if (job.paymentStatus === 'paid_demo') {
      const refund = { id: this._id('TREF'), jobId: job.id, currency: job.currency, amountCents: job.feeCents, status: 'refunded_demo', type: 'refund', createdAt: this._now(), isExample: true };
      this._state.transportPayments.push(refund);
      this._movement('transport_refund', refund.id, job.currency, refund.amountCents, { jobId: job.id });
      job.paymentStatus = 'refunded_demo';
    }
    job.status = 'cancelled'; job.cancelReason = clean(reason, 600); job.cancelledAt = this._now(); job.updatedAt = this._now();
    return job;
  }

  cancelDelivery(jobId, { reason = 'Cancelación antes de la recogida' } = {}) {
    return this._run('delivery.cancel', { jobId, reason }, () => this._cancelJob(this._job(jobId), reason));
  }

  // Preserve the base API while preventing a second screen from bypassing the
  // pickup/delivery evidence of an already linked courier job.
  _fulfill(order, sellerId, status) {
    const job = this._state.deliveryJobs?.find(job => job.kind === 'retail' && job.orderId === order.id && job.sellerId === sellerId && job.status !== 'cancelled');
    if (job && ['out_for_delivery', 'delivered'].includes(status) && this._sub(order, sellerId).status !== status) check(false, 'USE_LINKED_DELIVERY', 'Este subpedido ya tiene un envío. Confirma la recogida y la entrega desde su recorrido con los códigos correspondientes.');
    return super._fulfill(order, sellerId, status);
  }

  _refreshOrder(order) {
    super._refreshOrder(order);
    for (const job of this._state.deliveryJobs || []) {
      if (job.kind === 'retail' && job.orderId === order.id && BEFORE_PICKUP.includes(job.status) && this._sub(order, job.sellerId).status === 'cancelled') this._cancelJob(job, 'Subpedido anulado antes de la recogida.');
    }
  }

  courierBalance(courierId, currency = 'CUP') {
    const jobs = this._state.deliveryJobs.filter(job => job.courierId === courierId && job.currency === currency && ['delivered', 'returned'].includes(job.status));
    const earnedCents = sum(jobs, job => job.payoutCents);
    const settledCents = sum(this._state.courierSettlements.filter(item => item.courierId === courierId && item.currency === currency), item => item.amountCents);
    const heldCents = sum(jobs.filter(job => !job.settledAt && job.settlementReview?.status === 'pending'), job => job.payoutCents);
    return { courierId, currency, earnedCents, payableCents: Math.max(0, earnedCents - settledCents), eligibleCents: Math.max(0, earnedCents - settledCents - heldCents), heldCents, settledCents };
  }

  settleCourier(courierId, { currency = 'CUP', idempotencyKey } = {}) {
    return this._run('courier.settle', { courierId, currency }, () => {
      this._online(); this._courier(courierId);
      check(['CUP', 'USD'].includes(currency), 'INVALID_CURRENCY', 'Selecciona CUP o USD; los saldos no se convierten ni se mezclan.');
      const balance = this.courierBalance(courierId, currency);
      check(balance.eligibleCents > 0, 'NO_ELIGIBLE_BALANCE', 'No hay transporte completado pendiente de liquidación en esta moneda.');
      const jobs = this._state.deliveryJobs.filter(job => job.courierId === courierId && job.currency === currency && ['delivered', 'returned'].includes(job.status) && !job.settledAt && job.settlementReview?.status !== 'pending');
      const settlement = { id: this._id('CSET'), courierId, currency, amountCents: balance.eligibleCents, jobIds: jobs.map(job => job.id), status: 'paid_demo', createdAt: this._now(), isExample: true };
      this._state.courierSettlements.push(settlement);
      for (const job of jobs) job.settledAt = this._now();
      this._movement('courier_settlement', settlement.id, currency, settlement.amountCents, { courierId, jobIds: settlement.jobIds });
      return settlement;
    }, idempotencyKey);
  }

  contributeSolidarity(campaignId, { donorName, basketCount = 1, idempotencyKey } = {}) {
    return this._run('solidarity.contribute', { campaignId, donorName, basketCount }, () => {
      this._online();
      const campaign = this._state.solidarityCampaigns.find(row => row.id === campaignId);
      check(campaign, 'CAMPAIGN_NOT_FOUND', 'No existe esa campaña de ejemplo.');
      check(clean(donorName).length >= 2 && integer(basketCount) && basketCount >= 1 && basketCount <= 100, 'INVALID_CONTRIBUTION', 'Indica un nombre y entre 1 y 100 cestas enteras.');
      const contribution = { id: this._id('SOL'), campaignId, donorName: clean(donorName, 100), basketCount, currency: campaign.currency, costs: copy(campaign.costs), amountCents: campaign.costs.totalCents * basketCount, appliedCents: 0, status: 'funded_demo', createdAt: this._now(), isExample: true };
      this._state.solidarityContributions.push(contribution);
      this._movement('solidarity_funding', contribution.id, contribution.currency, contribution.amountCents, { restrictedPurpose: true, campaignId, platformRevenue: false });
      return contribution;
    }, idempotencyKey);
  }

  applySolidarity(contributionId, { beneficiaryName, note = '', idempotencyKey } = {}) {
    return this._run('solidarity.apply', { contributionId, beneficiaryName, note }, () => {
      const contribution = this._state.solidarityContributions.find(row => row.id === contributionId);
      check(contribution, 'CONTRIBUTION_NOT_FOUND', 'No existe esa aportación.');
      check(contribution.status === 'funded_demo' && contribution.appliedCents === 0, 'CONTRIBUTION_ALREADY_APPLIED', 'La aportación ya tiene destino; no puede aplicarse dos veces.');
      check(clean(beneficiaryName).length >= 2, 'BENEFICIARY_REQUIRED', 'Indica el destinatario o grupo ficticio de la aplicación.');
      const application = { id: this._id('SAPP'), contributionId, campaignId: contribution.campaignId, beneficiaryName: clean(beneficiaryName, 140), basketCount: contribution.basketCount, currency: contribution.currency, amountCents: contribution.amountCents, costs: Object.fromEntries(Object.entries(contribution.costs).map(([key, value]) => [key, value * contribution.basketCount])), note: clean(note, 1000), status: 'allocated_demo', deliveryStatus: 'not_evidenced', createdAt: this._now(), isExample: true };
      this._state.solidarityApplications.push(application);
      contribution.appliedCents = contribution.amountCents; contribution.status = 'applied'; contribution.appliedAt = this._now();
      this._movement('solidarity_application', application.id, application.currency, application.amountCents, { contributionId, restrictedPurpose: true, platformRevenue: false, deliveryEvidenced: false });
      return application;
    }, idempotencyKey);
  }
}
