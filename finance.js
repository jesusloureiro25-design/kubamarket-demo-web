/** Read-only financial view. Books keep their scope; no currency conversion or cash/profit inference. */
const sum = (rows, pick) => rows.reduce((total, row) => total + pick(row), 0);
const independent = job => ['standalone', 'classified'].includes(job.kind);
const completed = job => ['delivered', 'returned'].includes(job.status);

export function buildFinanceOverview(sim, currency = 'USD') {
  if (!['USD', 'CUP'].includes(currency)) throw new RangeError('Selecciona USD o CUP.');
  const state = typeof sim.snapshot === 'function' ? sim.snapshot() : sim.snapshot;
  const commerce = sim.metrics({ currency });
  const jobs = (state.deliveryJobs || []).filter(job => job.currency === currency);
  const jobById = new Map(jobs.map(job => [job.id, job]));
  const independentJobs = jobs.filter(independent);
  const independentIds = new Set(independentJobs.map(job => job.id));
  const payments = (state.transportPayments || []).filter(payment => payment.currency === currency && independentIds.has(payment.jobId));
  const charges = payments.filter(payment => payment.type === 'charge' && payment.status === 'succeeded_demo');
  const refunds = payments.filter(payment => payment.type === 'refund' && payment.status === 'refunded_demo');
  const settlements = (state.courierSettlements || []).filter(row => row.currency === currency);
  const jobSettled = job => settlements.some(row => row.jobIds?.includes(job.id));
  const transportRows = independentJobs.map(job => {
    const capturedCents = sum(charges.filter(row => row.jobId === job.id), row => row.amountCents);
    const refundedCents = sum(refunds.filter(row => row.jobId === job.id), row => row.amountCents);
    const earnedCents = completed(job) ? job.payoutCents : 0;
    const settledCents = earnedCents && jobSettled(job) ? earnedCents : 0;
    return {
      id: job.id, label: job.label, kind: job.kind, status: job.status, createdAt: job.createdAt,
      capturedCents, refundedCents, netCapturedCents: capturedCents - refundedCents,
      earnedCents, settledCents, payableCents: earnedCents - settledCents,
      paymentReferences: payments.filter(row => row.jobId === job.id && ['succeeded_demo', 'refunded_demo'].includes(row.status)).map(row => row.id),
    };
  });
  const courierRows = (state.couriers || []).map(courier => {
    const balance = sim.courierBalance(courier.id, currency);
    return { ...balance, heldCents: balance.heldCents || 0, name: courier.name, jobIds: jobs.filter(job => job.courierId === courier.id && completed(job)).map(job => job.id) };
  }).filter(row => row.jobIds.length || row.earnedCents || row.payableCents || row.heldCents || row.settledCents);
  const reviews = jobs.filter(job => job.settlementReview?.status === 'pending');
  const contributions = (state.solidarityContributions || []).filter(row => row.currency === currency);
  const applications = (state.solidarityApplications || []).filter(row => row.currency === currency);
  const ecosystemLedger = (state.ecosystemLedger || []).filter(row => row.currency === currency);
  const closed = ecosystemLedger.filter(row => row.type === 'solidarity_expense_demo');
  const fundedCents = sum(contributions, row => row.amountCents);
  const allocatedCents = sum(applications, row => row.amountCents);
  const closedCents = sum(closed, row => row.amountCents);

  const commercialNames = { capture: 'Cobro de compra', refund: 'Devolución de compra', settlement: 'Liquidación a comercio' };
  const ecosystemNames = {
    transport_payment: 'Cobro de transporte independiente', transport_refund: 'Devolución de transporte independiente',
    courier_earned: 'Remuneración de reparto devengada', courier_settlement: 'Liquidación a repartidor',
    courier_review_released: 'Revisión de remuneración',
    solidarity_funding: 'Aportación solidaria', solidarity_application: 'Asignación solidaria · sin nuevo cobro',
    solidarity_expense_demo: 'Cierre del presupuesto solidario de ejemplo',
  };
  const commercialMovements = (state.ledger || []).filter(row => (row.currency || 'USD') === currency).map(row => {
    const amountCents = sum(row.entries, line => line.debitCents);
    return {
      id: row.id, type: row.type, scope: 'Comercio', label: commercialNames[row.type] || row.type,
      referenceId: row.referenceId, relatedIds: row.type === 'settlement' ? [...(row.evidence?.orderIds || []), ...(row.evidence?.allocations || []).map(x => x.settlementId).filter(Boolean)] : [row.orderId].filter(Boolean),
      allocations: row.evidence?.allocations || [], amountCents,
      currency, createdAt: row.createdAt, balanced: amountCents === sum(row.entries, line => line.creditCents),
      note: 'Asiento comercial; el transporte de la compra ya está incluido cuando corresponde.',
    };
  });
  const ecosystemMovements = ecosystemLedger.map(row => {
    const job = jobById.get(row.jobId || row.referenceId);
    const solidarity = row.type.startsWith('solidarity_') || job?.kind === 'solidarity';
    const retail = job?.kind === 'retail';
    const scope = solidarity ? 'Solidaria' : retail ? 'Reparto de compra' : row.type === 'courier_settlement' ? 'Liquidación de reparto' : 'Transporte independiente';
    return {
      id: row.id, type: row.type, scope, label: ecosystemNames[row.type] || row.type,
      referenceId: row.referenceId, relatedIds: [...new Set([row.jobId, row.courierId, row.contributionId, row.applicationId, ...(row.jobIds || [])].filter(Boolean))],
      amountCents: row.amountCents, currency, createdAt: row.createdAt, balanced: null,
      note: row.type === 'courier_earned' ? 'Obligación devengada; no es un cobro nuevo ni una liquidación.'
        : row.type === 'solidarity_application' ? 'Destino reservado para la ayuda; no acredita entrega ni salida de dinero.'
          : row.type === 'solidarity_expense_demo' ? 'Cierre de presupuesto ficticio; su reparto está incluido.'
            : row.type === 'solidarity_funding' ? 'Fondos con destino restringido; no son ingreso comercial.'
              : row.type === 'courier_review_released' ? 'Revisión que habilita la liquidación; no crea cobro, devengo ni pago nuevos.'
              : row.type === 'courier_settlement' ? 'Salida registrada al repartidor; puede reunir varios encargos de esta moneda.'
                : 'Sólo transporte; el precio del artículo entre particulares queda fuera.',
    };
  });
  return {
    currency, commerce,
    transport: {
      jobs: transportRows, capturedCents: sum(charges, row => row.amountCents), refundedCents: sum(refunds, row => row.amountCents),
      netCapturedCents: sum(charges, row => row.amountCents) - sum(refunds, row => row.amountCents),
      earnedCents: sum(transportRows, row => row.earnedCents), settledCents: sum(transportRows, row => row.settledCents),
      payableCents: sum(transportRows, row => row.payableCents),
    },
    couriers: {
      rows: courierRows, reviews,
      earnedCents: sum(courierRows, row => row.earnedCents), payableCents: sum(courierRows, row => row.payableCents),
      heldCents: sum(courierRows, row => row.heldCents), eligibleCents: sum(courierRows, row => row.eligibleCents),
      settledCents: sum(courierRows, row => row.settledCents),
    },
    solidarity: {
      fundedCents, allocatedCents, closedCents, unallocatedCents: fundedCents - allocatedCents,
      assignedPendingClosureCents: allocatedCents - closedCents, pendingClosureCents: fundedCents - closedCents,
      contributionCount: contributions.length, applicationCount: applications.length,
    },
    movements: [...commercialMovements, ...ecosystemMovements].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id.localeCompare(a.id)),
  };
}
