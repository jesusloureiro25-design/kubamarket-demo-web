/* Internal product views. All business state comes from the shared simulation. */
import { buildFinanceOverview } from './finance.js';
const ui = { sellerId: 'amacuba', operationsTab: 'orders', currency:'USD' };
const currencyContext=(ctx,currency)=>({...ctx,money:(value,explicit)=>ctx.money(value,explicit||currency||'USD')});
const currencySwitch=()=>`<div class="currency-pills" aria-label="Moneda de los importes">${['USD','CUP'].map(c=>`<button type="button" data-ops-action="finance-currency" data-currency="${c}" class="${ui.currency===c?'active':''}" aria-pressed="${ui.currency===c}">Ver importes ${c}</button>`).join('')}</div><p class="ops-help">Importes separados por moneda. Los pedidos operativos pueden pertenecer a cualquiera de las dos tarifas; no se convierten ni se suman CUP y USD.</p>`;

const roleNames = {
  seller: ['Vendedor', 'store', 'Tu tienda, con cada pedido a la vista', 'Consulta tu catálogo, prepara lo vendido y entiende qué importe queda disponible.'],
  operations: ['Operaciones', 'package', 'Del pedido al paquete correcto', 'Prepara con las unidades reservadas, comprueba el contenido y deja cada envío listo para su siguiente paso.'],
  delivery: ['Reparto', 'truck', 'Cada entrega termina con una confirmación', 'Consulta el destino, registra la recepción y conserva el trabajo pendiente cuando falta conexión.'],
  finance: ['Finanzas', 'wallet', 'Cada movimiento tiene una explicación', 'Revisa comercio, transporte, repartidores y fondos solidarios por moneda. Cada registro conserva su referencia.'],
  direction: ['Dirección', 'chart', 'Decidir con lo que ha ocurrido', 'Los indicadores cambian con las acciones realizadas. Revisa también las solicitudes de nuevas tiendas.'],
  b2b: ['Empresas', 'building', 'Una cotización clara, una versión aceptada', 'Prepara una compra para tu negocio con cantidades, destino y precio completo antes de aceptar.']
};
const labels = {
  pending_payment:'Pendiente de cobro', awaiting_payment:'Pendiente de cobro', unpaid:'Sin cobrar',
  paid:'Cobrado', preparing:'En preparación', ready:'Listo', out_for_delivery:'En reparto',
  delivered:'Entregado', partially_delivered:'Entrega parcial', cancelled:'Cancelado',
  unknown:'Confirmación pendiente', declined:'Pago rechazado', partially_refunded:'Devolución parcial',
  refunded:'Devuelto', pending:'Pendiente', succeeded:'Confirmado', approved:'Aprobada',
  rejected:'Rechazada', accepted:'Aceptada', draft:'Por aceptar', open:'Abierta', synced:'Sincronizada'
};
const aliases = { vendedor:'seller', operaciones:'operations', almacen:'operations', 'almacén':'operations', reparto:'delivery', finanzas:'finance', dirección:'direction', direccion:'direction', empresas:'b2b' };
const cents = value => Number.isFinite(value) ? value : null;
const stateOf = sim => typeof sim.snapshot === 'function' ? sim.snapshot() : sim.snapshot || sim.state;
const escapeFallback = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const h = (ctx, value) => (ctx.escape || escapeFallback)(String(value ?? ''));
const money = (ctx, value, currency) => cents(value) === null ? 'Por confirmar' : ctx.money(value,currency);
const icon = (ctx, name, size = 20) => typeof ctx.icon === 'function' ? ctx.icon(name,size) : '';
const label = (ctx, status) => labels[status] || (ctx.statusLabel ? ctx.statusLabel(status) : status || 'Por confirmar');
const tag = (ctx, status, text) => `<span class="ops-tag ${['delivered','approved','succeeded','accepted'].includes(status)?'ops-tag-good':['unknown','pending','pending_payment','draft','ready'].includes(status)?'ops-tag-warn':['rejected','declined','cancelled'].includes(status)?'ops-tag-alert':''}">${h(ctx,text || label(ctx,status))}</span>`;
const sellerOf = (state,id) => state.sellers.find(s => s.id === id);
const sellerName = (state,id) => sellerOf(state,id)?.name || id;
const date = value => {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Sin fecha registrada';
  return new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
};
const actionButton = (ctx,text,action,attrs='',secondary=false,disabled=false) => `<button type="button" class="${secondary?'button-secondary':'button'}" data-ops-action="${action}" ${attrs} ${disabled?'disabled':''}>${h(ctx,text)}</button>`;
const kpi = (ctx,title,value,note='') => `<article class="ops-kpi"><span class="ops-kpi-label">${h(ctx,title)}</span><strong class="ops-kpi-value">${h(ctx,value)}</strong>${note?`<span class="ops-kpi-note">${h(ctx,note)}</span>`:''}</article>`;
const sectionHead = (ctx,title,description='') => `<div class="ops-section-head"><div><h2>${h(ctx,title)}</h2>${description?`<p>${h(ctx,description)}</p>`:''}</div></div>`;
const empty = (ctx,title,description,button='Ir a la tienda') => `<div class="ops-empty"><h3>${h(ctx,title)}</h3><p>${h(ctx,description)}</p>${button?`<div class="ops-actions">${actionButton(ctx,button,'go-buyer')}</div>`:''}</div>`;
const paymentConfirmed = order => ['paid','partially_refunded'].includes(order.paymentStatus);
const orderLines = (order,sub) => order.lines.filter(line => sub.lineIds?.includes(line.id) || line.sellerId === sub.sellerId);
const orderNumber = order => order.number || order.id;
const subOrders = (state,sellerId) => state.orders.flatMap(order => order.sellerOrders.filter(sub=>!sellerId || sub.sellerId===sellerId).map(sub=>({order,sub})));
const byNewest = (a,b) => String(b.createdAt).localeCompare(String(a.createdAt));
const intent = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const attrOrder = (ctx,order,sub) => `data-order-id="${h(ctx,order.id)}" data-seller-id="${h(ctx,sub.sellerId)}"`;
const inputField = (ctx,title,name,options={}) => `<label>${h(ctx,title)}<input name="${h(ctx,name)}" type="${options.type||'text'}" ${options.required?'required':''} ${options.value!==undefined?`value="${h(ctx,options.value)}"`:''} ${options.placeholder?`placeholder="${h(ctx,options.placeholder)}"`:''} ${options.min!==undefined?`min="${options.min}"`:''} ${options.max!==undefined?`max="${options.max}"`:''} ${options.step?`step="${options.step}"`:''} ${options.autocomplete?`autocomplete="${options.autocomplete}"`:''}>${options.help?`<span class="ops-help">${h(ctx,options.help)}</span>`:''}</label>`;

function lineList(ctx,lines) {
  return `<ul class="ops-list">${lines.map(line=>`<li><span>${h(ctx,line.qty)} × ${h(ctx,line.title)}${line.unit?`<span class="ops-help">${h(ctx,line.unit)}</span>`:''}</span><strong>${h(ctx,money(ctx,line.subtotalCents))}</strong></li>`).join('')}</ul>`;
}
function fulfillmentSteps(ctx,status,mode) {
  const steps = mode==='pickup' ? [['paid','Cobrado'],['preparing','Preparación'],['ready','Listo'],['delivered','Recogido']] : [['paid','Cobrado'],['preparing','Preparación'],['ready','Listo'],['out_for_delivery','Reparto'],['delivered','Entregado']];
  const current = steps.findIndex(([key])=>key===status);
  return `<ol class="ops-steps" aria-label="Proceso del envío">${steps.map(([key,text],index)=>`<li class="${index<current?'is-complete':key===status?'is-current':''}" ${key===status?'aria-current="step"':''}>${h(ctx,text)}</li>`).join('')}</ol>`;
}
function incidentDetails(ctx,order) {
  return `<details class="ops-details"><summary>Registrar una incidencia</summary><p class="ops-help">Describe lo ocurrido para que Atención y Finanzas puedan seguir el mismo caso.</p><form class="ops-form" data-ops-form="incident" data-order-id="${h(ctx,order.id)}"><label>Qué ha ocurrido<select name="type"><option value="delivery">Problema de entrega</option><option value="contents">Falta o error de contenido</option><option value="damage">Producto dañado</option><option value="other">Otro motivo</option></select></label><label>Detalle del caso<textarea name="note" required placeholder="Qué falta, qué se ha comprobado y qué necesita el destinatario."></textarea></label><div class="ops-actions"><button class="button-secondary" type="submit">Guardar incidencia</button></div></form></details>`;
}
function orderCard(ctx,state,order,sub,{mode='read',followed=false}={}) {
  ctx=currencyContext(ctx,order.currency||'USD');
  const pendingEvent = state.offlineEvents.find(e=>e.orderId===order.id && e.sellerId===sub.sellerId && e.status==='pending');
  let actions = '';
  const attrs = attrOrder(ctx,order,sub);
  const blocked = paymentConfirmed(order) && refundable(state,order) === 0;
  if (mode==='prepare' && blocked) actions += '<p class="ops-help" role="status">Preparación bloqueada por devolución íntegra comprometida.</p>';
  if (mode==='prepare' && paymentConfirmed(order) && !blocked) {
    if (sub.status==='paid') actions += actionButton(ctx,'Comenzar preparación','fulfill',`${attrs} data-status="preparing"`);
    if (sub.status==='preparing') actions += actionButton(ctx,'Contenido comprobado: marcar listo','fulfill',`${attrs} data-status="ready"`);
    if (sub.status==='ready') actions += order.mode==='pickup' ? actionButton(ctx,'Confirmar recogida','fulfill',`${attrs} data-status="delivered"`) : state.deliveryJobs?.some(j=>j.orderId===order.id&&j.sellerId===sub.sellerId&&j.channel)?'<span>Custodia reservada al canal local.</span>':actionButton(ctx,'Ofrecer a repartidores de la simulación','create-retail-delivery',attrs);
  }
  if (mode==='delivery' && paymentConfirmed(order)) {
    if (sub.status==='ready') actions += actionButton(ctx,'Iniciar reparto','fulfill',`${attrs} data-status="out_for_delivery"`,false,!state.online);
    if (sub.status==='out_for_delivery' && !pendingEvent && state.online) actions += actionButton(ctx,'Confirmar recepción','fulfill',`${attrs} data-status="delivered"`);
  }
  actions += actionButton(ctx,'Ver pedido','view-order',`data-order-id="${h(ctx,order.id)}"`,true);
  const instructions = mode==='prepare' && sub.status==='preparing' ? 'Comprueba productos y cantidades antes de marcar el paquete como listo.' : mode==='delivery' && sub.status==='out_for_delivery' ? 'Confirma la recepción únicamente cuando el destinatario haya recibido el paquete.' : '';
  return `<article class="ops-card${followed?' ops-card-followed':''}"><div class="ops-card-head"><div><div class="ops-card-title"><h3>${h(ctx,orderNumber(order))}</h3>${tag(ctx,sub.status)}${followed?'<span class="ops-tag ops-tag-followed">Pedido en seguimiento</span>':''}</div><p class="ops-meta">${h(ctx,sellerName(state,sub.sellerId))} · ${h(ctx,date(order.createdAt))}</p></div>${order.kind==='b2b'?'<span class="ops-tag">Empresa</span>':''}</div>${mode==='delivery'?`<div class="ops-callout">${icon(ctx,'map')}<div><h3>${h(ctx,order.recipient?.name || 'Destinatario pendiente')}</h3><p>${h(ctx,order.recipient?.address || 'Dirección pendiente')} · ${h(ctx,order.zoneLabel || '')}</p><p class="ops-help">${h(ctx,order.recipient?.phone || '')}${order.recipient?.reference?` · ${h(ctx,order.recipient.reference)}`:''}</p></div></div>`:`<p class="ops-meta">Para ${h(ctx,order.recipient?.name || 'destinatario por confirmar')} · ${h(ctx,order.zoneLabel || 'destino pendiente')} · ${order.mode==='pickup'?'Recogida':'Entrega a domicilio'}</p>`}${lineList(ctx,orderLines(order,sub))}<div class="ops-total"><span>Total de esta tienda, con entrega</span><strong>${h(ctx,money(ctx,sub.totals.totalCents))}</strong></div>${fulfillmentSteps(ctx,sub.status,order.mode)}${sub.deliveryException&&sub.deliveryException.status!=='resolved'?`<div class="ops-callout ops-callout-warn"><div><h3>Incidencia de transporte</h3><p>${h(ctx,sub.deliveryException.note)}</p><button class="button-secondary" data-ops-action="go-delivery">Consultar el envío</button></div></div>`:''}${instructions?`<p class="ops-help" style="margin-top:16px">${h(ctx,instructions)}</p>`:''}${pendingEvent?`<div class="ops-callout ops-callout-warn">${icon(ctx,'clock')}<div><h3>Recepción guardada, pendiente de sincronizar</h3><p>El pedido conserva su estado de reparto hasta que se acepte la confirmación.</p></div></div>`:''}<div class="ops-actions">${actions}</div>${mode==='delivery' && sub.status==='out_for_delivery' && !pendingEvent && !state.online?`<form class="ops-form" data-ops-form="offline-delivery" ${attrs}><label>Nota de recepción<textarea name="note" required placeholder="Indica quién recibió el paquete y cualquier observación."></textarea></label><button class="button ops-button-yellow" type="submit">Guardar entrega pendiente</button><span class="ops-help">Se conserva en este dispositivo. Sincroniza cuando vuelvas a tener conexión.</span></form>`:''}${mode==='delivery'||mode==='prepare'?incidentDetails(ctx,order):''}</article>`;
}

function renderSeller(ctx,state) {
  ctx=currencyContext(ctx,ui.currency);
  const seller = sellerOf(state,ui.sellerId) || state.sellers[0];
  if (!seller) return empty(ctx,'Tu primera tienda empieza aquí','Solicita el alta de una tienda para revisar su recorrido.');
  ui.sellerId = seller.id;
  const balance = ctx.sim.merchantBalance(seller.id,ui.currency);
  const orders = subOrders(state,seller.id);
  const active = orders.filter(({sub})=>!['delivered','cancelled'].includes(sub.status));
  const products = state.products.filter(p=>p.sellerId===seller.id);
  return `${currencySwitch()}<div class="ops-hero"><div><p class="ops-eyebrow">${icon(ctx,'store')}Vista de tienda</p><h1>${h(ctx,seller.name)}</h1><p class="ops-lead">${seller.isPlatformStore?'La tienda principal mantiene sus ventas y existencias identificadas.':'Tus pedidos y tus importes se presentan separados de los de otras tiendas.'}</p></div><label class="ops-selector">Tienda que estás revisando<select data-ops-select="seller">${state.sellers.map(s=>`<option value="${h(ctx,s.id)}" ${s.id===seller.id?'selected':''}>${h(ctx,s.name)}</option>`).join('')}</select></label></div><div class="ops-kpis">${kpi(ctx,'Pedidos por atender',active.length,'De esta tienda')}${kpi(ctx,'Referencias de catálogo',products.length,'Productos propios de esta vista')}${kpi(ctx,seller.isPlatformStore?'Ventas de la tienda':'Disponible para liquidar',money(ctx,seller.isPlatformStore?balance.grossSalesCents:balance.eligibleCents),seller.isPlatformStore?'Ventas propias identificadas':'Tras entrega y ajustes')}${kpi(ctx,'Estado de admisión',label(ctx,seller.status),seller.isPlatformStore?'Tienda principal':'Las condiciones comerciales siguen siendo ejemplos')}</div><section class="ops-section">${sectionHead(ctx,'Pedidos de tu tienda','Cada preparación y cada envío mantiene su propio estado.')}${active.length?active.map(({order,sub})=>orderCard(ctx,state,order,sub,{mode:'prepare'})).join(''):empty(ctx,'No hay pedidos pendientes en esta tienda','Puedes crear una compra y seguirla desde aquí.')}</section>${!seller.isPlatformStore?`<section class="ops-section ops-card">${sectionHead(ctx,'Así se forma tu saldo','La venta de un tercero no se convierte en ingreso propio de la plataforma.')}<dl class="ops-summary"><div><dt>Ventas registradas</dt><dd>${h(ctx,money(ctx,balance.grossSalesCents))}</dd></div><div><dt>Comisión del ejemplo</dt><dd>${h(ctx,money(ctx,balance.commissionCents))}</dd></div><div><dt>Devoluciones confirmadas</dt><dd>${h(ctx,money(ctx,balance.refundsCents))}</dd></div><div><dt>Ya liquidado</dt><dd>${h(ctx,money(ctx,balance.settledCents))}</dd></div><div><dt>Retenido o pendiente</dt><dd>${h(ctx,money(ctx,balance.heldCents))}</dd></div><div><dt>Disponible</dt><dd>${h(ctx,money(ctx,balance.eligibleCents))}</dd></div></dl>${balance.recoveryDueCents>0?`<div class="ops-callout ops-callout-warn"><p>Hay ${h(ctx,money(ctx,balance.recoveryDueCents))} por recuperar tras ajustes de ventas ya liquidadas. Ese importe no es dinero disponible.</p></div>`:''}<div class="ops-actions">${actionButton(ctx,'Revisar liquidaciones en Finanzas','go-finance','',true)}</div></section>`:''}<section class="ops-section">${sectionHead(ctx,'Añadir otra tienda','La solicitud se revisa antes de habilitar una nueva tienda.')}<div class="ops-card"><form class="ops-form" data-ops-form="apply-merchant"><div class="ops-form-grid">${inputField(ctx,'Nombre de la tienda','name',{required:true,placeholder:'Nombre comercial'})}${inputField(ctx,'Persona o correo de contacto','contact',{required:true,placeholder:'Contacto para la revisión'})}</div>${inputField(ctx,'Qué productos ofrece','category',{required:true,placeholder:'Por ejemplo, alimentos de despensa'})}<p class="ops-help">El alta aprobada no publica productos automáticamente. Después deben completarse catálogo, existencias y condiciones.</p><div class="ops-actions"><button class="button-secondary" type="submit">Enviar a revisión</button>${actionButton(ctx,'Ver solicitudes en Dirección','go-direction','',true)}</div></form></div></section>`;
}

function renderInventory(ctx,state) {
  return `<section>${sectionHead(ctx,'Inventario disponible para prometer','La existencia física y la reserva se muestran por separado.')}<div class="ops-product-grid">${state.products.map(product=>{
    const stock=state.inventory[product.id] || {onHand:0,reserved:0};
    return `<article class="ops-card"><div class="ops-card-head"><div><h3>${h(ctx,product.title)}</h3><p class="ops-meta">${h(ctx,sellerName(state,product.sellerId))} · ${h(ctx,product.unit)}</p></div>${icon(ctx,'package',24)}</div><div class="ops-stock-numbers"><div><span>Existencia</span><strong>${stock.onHand}</strong></div><div><span>Reservado</span><strong>${stock.reserved}</strong></div><div><span>Disponible</span><strong>${stock.onHand-stock.reserved}</strong></div></div><details class="ops-details"><summary>Registrar un ajuste</summary><form class="ops-form" data-ops-form="stock" data-product-id="${h(ctx,product.id)}">${inputField(ctx,'Unidades que entran o salen','delta',{type:'number',step:'1',required:true,placeholder:'Ej.: 5 o −2',help:'Usa un número positivo para añadir unidades y uno negativo para retirarlas.'})}${inputField(ctx,'Motivo del ajuste','reason',{required:true,placeholder:'Recepción, recuento o retirada comprobada'})}<button class="button-secondary" type="submit">Guardar ajuste de existencias</button><p class="ops-help">El ajuste no puede dejar menos existencias que unidades reservadas. Una devolución de dinero no repone mercancía.</p></form></details></article>`;
  }).join('')}</div></section>`;
}
function renderOperationsQueue(ctx,state) {
  const all = subOrders(state).filter(({sub,order})=>['paid','preparing','ready'].includes(sub.status) && paymentConfirmed(order)).sort((a,b)=>Number(b.order.id===ctx.currentOrderId)-Number(a.order.id===ctx.currentOrderId));
  const waiting = state.orders.filter(order=>['unknown','unpaid','declined'].includes(order.paymentStatus) && order.status!=='cancelled');
  return `<section>${sectionHead(ctx,'Cola de preparación','Solo los pedidos con cobro confirmado pasan a preparación.')}${all.length?all.map(({order,sub})=>orderCard(ctx,state,order,sub,{mode:'prepare',followed:order.id===ctx.currentOrderId})).join(''):empty(ctx,'La cola de preparación está al día','Crea un pedido y confirma su cobro para recorrer la preparación.')} ${waiting.length?`<div class="ops-callout ops-callout-warn">${icon(ctx,'clock')}<div><h3>${waiting.length} pedido${waiting.length===1?'':'s'} pendiente${waiting.length===1?'':'s'} de cobro</h3><p>Una confirmación pendiente no autoriza preparar ni entregar. Revisa primero el estado del pago.</p><div class="ops-actions">${waiting.map(order=>actionButton(ctx,`Revisar ${orderNumber(order)}`,'view-order',`data-order-id="${h(ctx,order.id)}"`,true)).join('')}</div></div></div>`:''}</section>`;
}
function renderWarehouse(ctx,state) {
  const orders=subOrders(state).filter(({order})=>refundable(state,order)>0);
  return `<div class="ops-kpis">${kpi(ctx,'Por preparar',orders.filter(({sub})=>sub.status==='paid').length,'Cobro confirmado')}${kpi(ctx,'En preparación',orders.filter(({sub})=>sub.status==='preparing').length,'Contenido en comprobación')}${kpi(ctx,'Listos',orders.filter(({sub})=>sub.status==='ready').length,'Para reparto o recogida')}${kpi(ctx,'Unidades reservadas',Object.values(state.inventory).reduce((n,s)=>n+s.reserved,0),'No se ofrecen dos veces')}</div><div class="ops-tabs" aria-label="Vista de operaciones"><button type="button" data-ops-action="warehouse-tab" data-tab="orders" aria-pressed="${ui.operationsTab==='orders'}">Pedidos</button><button type="button" data-ops-action="warehouse-tab" data-tab="inventory" aria-pressed="${ui.operationsTab==='inventory'}">Inventario</button></div>${ui.operationsTab==='inventory'?renderInventory(ctx,state):renderOperationsQueue(ctx,state)}`;
}

function renderDelivery(ctx,state) {
  const deliveries=subOrders(state).filter(({order,sub})=>order.mode==='delivery' && ['ready','out_for_delivery'].includes(sub.status));
  const pending=state.offlineEvents.filter(e=>e.status==='pending');
  const rejected=state.offlineEvents.filter(e=>e.status==='rejected');
  const completed=subOrders(state).filter(({order,sub})=>order.mode==='delivery' && sub.status==='delivered');
  return `<div class="ops-callout ${state.online?'':'ops-callout-warn'}">${icon(ctx,state.online?'check':'clock')}<div><h3>${state.online?'Conexión disponible':'Sin conexión en esta simulación'}</h3><p>${state.online?'Las confirmaciones pueden validarse con el estado del pedido.':'La recepción se guarda como pendiente. El pedido no aparecerá entregado hasta sincronizar.'}</p><div class="ops-actions">${actionButton(ctx,state.online?'Probar sin conexión':'Restablecer conexión','toggle-online','',true)}${pending.length?actionButton(ctx,`Sincronizar ${pending.length} ${pending.length===1?'recepción':'recepciones'}`,'sync-offline','',false,!state.online):''}</div></div></div><div class="ops-kpis">${kpi(ctx,'En ruta o por salir',deliveries.length,'Envíos a domicilio')}${kpi(ctx,'Recepciones pendientes',pending.length,'Guardadas en este dispositivo')}${kpi(ctx,'Entregas confirmadas',completed.length,'Con estado aceptado')}</div><section>${sectionHead(ctx,'Tu recorrido de entrega','Los pedidos de recogida se confirman desde Operaciones.')}${deliveries.length?deliveries.map(({order,sub})=>orderCard(ctx,state,order,sub,{mode:'delivery'})).join(''):empty(ctx,'No hay paquetes pendientes de reparto','Prepara un pedido de entrega a domicilio y márcalo listo desde Operaciones.','Ir a la tienda')}</section>${rejected.length?`<section class="ops-section">${sectionHead(ctx,'Confirmaciones que necesitan revisión','No se fuerza una entrega cuando el estado del pedido ya no permite aceptarla.')}<div class="ops-card"><ul class="ops-list">${rejected.map(event=>`<li><span>${h(ctx,event.orderId)}<span class="ops-help">${h(ctx,event.error?.message || event.error || event.reason || 'Revisar estado actual del pedido.')}</span></span>${tag(ctx,'rejected','Revisar')}</li>`).join('')}</ul></div></section>`:''}${completed.length?`<section class="ops-section">${sectionHead(ctx,'Recepciones confirmadas','El historial sigue visible después de completar el envío.')}<div class="ops-card"><ul class="ops-list">${completed.slice(-5).reverse().map(({order,sub})=>`<li><span>${h(ctx,orderNumber(order))} · ${h(ctx,order.recipient.name)}<span class="ops-help">${h(ctx,sellerName(state,sub.sellerId))} · ${h(ctx,date(sub.deliveredAt))}</span></span>${tag(ctx,'delivered')}</li>`).join('')}</ul></div></section>`:''}`;
}

function refundable(state,order) {
  const captured=state.payments.filter(p=>p.orderId===order.id && p.status==='succeeded').reduce((n,p)=>n+p.amountCents,0);
  const committed=state.refunds.filter(r=>r.orderId===order.id && ['pending','succeeded'].includes(r.status)).reduce((n,r)=>n+r.amountCents,0);
  return Math.max(0,captured-committed);
}
function refundScope(value) {
  if(value==='general')return {};
  if(value.startsWith('line:'))return {lineId:value.slice(5)};
  if(value.startsWith('sub:'))return {subOrderId:value.slice(4)};
  throw Error('Selecciona el alcance de la devolución.');
}
function refundSelector(ctx,state,order) {
  const options=[['general','Pedido: prorrateo general entre todas las cuentas'],...order.lines.map(l=>['line:'+l.id,`Artículo: ${l.title} · ${sellerName(state,l.sellerId)} (sin porte)`]),...order.sellerOrders.map(sub=>['sub:'+sub.id,`Subpedido: ${sellerName(state,sub.sellerId)} (incluido su porte)`])];
  return `<label>Qué se devuelve<select name="scope" required><option value="">Selecciona el alcance</option>${options.map(([value,name])=>`<option value="${h(ctx,value)}">${h(ctx,name)}</option>`).join('')}</select></label>`;
}
function refundCard(ctx,state,order) {
  ctx=currencyContext(ctx,order.currency||'USD');
  const available=refundable(state,order);
  const related=state.incidents.filter(i=>i.orderId===order.id);
  return `<article class="ops-card"><div class="ops-card-head"><div><h3>${h(ctx,orderNumber(order))}</h3><p class="ops-meta">${h(ctx,order.recipient?.name || order.buyerName)} · ${h(ctx,label(ctx,order.paymentStatus))}</p></div><div><p class="ops-mini-label">Saldo reembolsable</p><strong>${h(ctx,money(ctx,available))}</strong></div></div>${related.length?`<p class="ops-meta">${related.length} incidencia${related.length===1?'':'s'} registrada${related.length===1?'':'s'}: ${h(ctx,related.at(-1).note)}</p>`:''}${available>0?`<details class="ops-details"><summary>Preparar una devolución</summary><form class="ops-form" data-ops-form="refund" data-order-id="${h(ctx,order.id)}">${refundSelector(ctx,state,order)}<div class="ops-form-grid">${inputField(ctx,`Importe a devolver (${order.currency||'USD'})`,'amount',{required:true,type:'number',min:'0.01',max:(available/100).toFixed(2),step:'0.01',value:(available/100).toFixed(2)})}<label>Confirmación<select name="confirmation"><option value="confirm">Confirmar devolución ahora</option><option value="pending">Dejar pendiente de confirmación</option></select></label></div>${inputField(ctx,'Motivo de la devolución','reason',{required:true,placeholder:'Qué se devuelve y por qué'})}<p class="ops-help">El límite descuenta devoluciones confirmadas y pendientes. Devolver dinero no incorpora mercancía al almacén ni cierra incidencias. Resuelve cada caso desde Dirección cuando exista evidencia.</p><output class="ops-help" data-refund-preview aria-live="polite"></output><button class="button" type="submit">Revisar reparto</button></form></details>`:`<p class="ops-help" style="margin-top:16px">Todo el importe cobrado está devuelto o comprometido en devoluciones pendientes.</p>`}<div class="ops-actions">${actionButton(ctx,'Ver pedido','view-order',`data-order-id="${h(ctx,order.id)}"`,true)}</div></article>`;
}
function renderMerchantBalances(ctx,state) {
  ctx=currencyContext(ctx,ui.currency);
  const sellers=state.sellers.filter(s=>!s.isPlatformStore);
  return `<section class="ops-section">${sectionHead(ctx,'Liquidaciones a tiendas','Disponible tras la entrega, descontando devoluciones, pendientes y pagos anteriores.')}${sellers.map(seller=>{
    const b=ctx.sim.merchantBalance(seller.id,ui.currency);
    return `<article class="ops-card"><div class="ops-card-head"><div><h3>${h(ctx,seller.name)}</h3><p class="ops-meta">El dinero debido a esta tienda se mantiene separado.</p></div>${tag(ctx,seller.status)}</div><dl class="ops-summary"><div><dt>Deuda neta</dt><dd>${h(ctx,money(ctx,b.payableCents))}</dd></div><div><dt>Disponible hoy</dt><dd>${h(ctx,money(ctx,b.eligibleCents))}</dd></div><div><dt>Ya liquidado</dt><dd>${h(ctx,money(ctx,b.settledCents))}</dd></div><div><dt>Retenido</dt><dd>${h(ctx,money(ctx,b.heldCents))}</dd></div><div><dt>Devolución pendiente</dt><dd>${h(ctx,money(ctx,b.pendingRefundCents))}</dd></div><div><dt>Recuperación pendiente</dt><dd>${h(ctx,money(ctx,b.recoveryDueCents))}</dd></div></dl><div class="ops-actions">${actionButton(ctx,'Liquidar importe disponible','settle',`data-seller-id="${h(ctx,seller.id)}" data-currency="${ui.currency}"`,false,b.eligibleCents<=0)}</div>${b.eligibleCents<=0?'<p class="ops-help" style="margin-top:14px">No hay saldo elegible para una nueva liquidación.</p>':''}</article>`;
  }).join('') || empty(ctx,'Todavía no hay tiendas terceras','La tienda principal registra ventas propias y no genera liquidaciones a sí misma.',null)}</section>`;
}
function renderTransportFinance(ctx,overview) {
  const t=overview.transport;
  const names={awaiting_payment:'Pendiente de cobro',offered:'Buscando repartidor',accepted:'Aceptado',picked_up:'Recogido',recipient_absent:'Destinatario ausente',return_requested:'Retorno solicitado',delivered:'Entregado',returned:'Retornado',cancelled:'Cancelado'};
  return `<section class="ops-section">${sectionHead(ctx,'Transporte independiente','Encargos directos y envíos entre particulares. Excluye el reparto ya incluido en compras y en Solidaria.')}<div class="ops-kpis">${kpi(ctx,'Cobros de transporte',money(ctx,t.capturedCents),'Confirmados en esta moneda')}${kpi(ctx,'Devoluciones de transporte',money(ctx,t.refundedCents),'Confirmadas al cancelar')}${kpi(ctx,'Cobrado menos devuelto',money(ctx,t.netCapturedCents),'No equivale a ingreso propio ni beneficio')}${kpi(ctx,'Debido por estos encargos',money(ctx,t.payableCents),'Remuneración pendiente a repartidores')}</div>${t.jobs.length?`<details class="ops-details"><summary>Encargos y referencias (${t.jobs.length})</summary>${t.jobs.map(job=>`<article class="ops-card"><div class="ops-card-head"><div><h3>${h(ctx,job.id)} · ${h(ctx,job.label)}</h3><p class="ops-meta">${job.kind==='classified'?'Envío entre particulares':'Encargo directo'}</p></div>${tag(ctx,job.status,names[job.status]||job.status)}</div><dl class="ops-summary"><div><dt>Cobrado</dt><dd>${h(ctx,money(ctx,job.capturedCents))}</dd></div><div><dt>Devuelto</dt><dd>${h(ctx,money(ctx,job.refundedCents))}</dd></div><div><dt>Devengado al repartidor</dt><dd>${h(ctx,money(ctx,job.earnedCents))}</dd></div><div><dt>Liquidado</dt><dd>${h(ctx,money(ctx,job.settledCents))}</dd></div><div><dt>Pendiente al repartidor</dt><dd>${h(ctx,money(ctx,job.payableCents))}</dd></div></dl><p class="ops-help">Referencias de cobro y devolución: ${h(ctx,job.paymentReferences.join(' · ')||'Sin movimiento confirmado')}</p></article>`).join('')}</details>`:'<p class="ops-help">Todavía no hay encargos de transporte independiente en esta moneda.</p>'}<div class="ops-actions">${actionButton(ctx,'Gestionar encargos y liquidaciones de reparto','go-delivery','',true)}</div></section>`;
}
function renderCourierFinance(ctx,overview) {
  const c=overview.couriers;
  return `<section class="ops-section">${sectionHead(ctx,'Saldos de repartidores','Incluye reparto de compras, encargos independientes y ayudas solidarias. Esos importes son obligaciones, no nuevos cobros.')}<div class="ops-kpis">${kpi(ctx,'Remuneración devengada',money(ctx,c.earnedCents),'Por servicios acreditados')}${kpi(ctx,'Pendiente de liquidar',money(ctx,c.payableCents),'Incluye importes en revisión')}${kpi(ctx,'Retenido para revisión',money(ctx,c.heldCents),'Necesita resolución antes de liquidar')}${kpi(ctx,'Disponible para liquidar',money(ctx,c.eligibleCents),'Tras los controles del servicio')}</div>${c.rows.length?`<div class="ops-card">${c.rows.map(row=>`<article class="ops-ledger-row"><div><h3>${h(ctx,row.name)}</h3><p class="ops-meta">${h(ctx,row.courierId)} · ${h(ctx,row.jobIds.join(' · '))}</p><p class="ops-help">Liquidado: ${h(ctx,money(ctx,row.settledCents))}. Retenido: ${h(ctx,money(ctx,row.heldCents))}. Disponible: ${h(ctx,money(ctx,row.eligibleCents))}.</p></div><strong class="ops-ledger-amount">${h(ctx,money(ctx,row.payableCents))} pendiente</strong></article>`).join('')}</div>`:'<p class="ops-help">Todavía no hay remuneraciones devengadas en esta moneda.</p>'}${c.reviews.length?`<div class="ops-callout ops-callout-warn"><div><h3>Remuneraciones que requieren revisión</h3><p>La custodia física está acreditada, pero el pedido tiene un reembolso total confirmado o comprometido. Revisa la evidencia antes de habilitar el pago del servicio.</p></div></div>${c.reviews.map(job=>`<article class="ops-card"><h3>${h(ctx,job.id)} · ${h(ctx,job.orderId)}</h3><p class="ops-meta">${h(ctx,job.label)} · ${h(ctx,money(ctx,job.payoutCents))}</p><form class="ops-form" data-ops-form="courier-settlement-review" data-job-id="${h(ctx,job.id)}"><label>Evidencia para liberar la remuneración<textarea name="note" required minlength="8" placeholder="Qué se verificó y por qué corresponde remunerar este servicio."></textarea></label><p class="ops-help">Esta revisión habilita la liquidación acordada. No efectúa el pago, no revierte el reembolso ni añade otro devengo.</p><button class="button button-secondary" type="submit">Liberar remuneración revisada</button></form></article>`).join('')}`:''}<div class="ops-actions">${actionButton(ctx,'Abrir reparto para liquidar','go-delivery','',true)}</div></section>`;
}
function renderSolidarityFinance(ctx,overview) {
  const s=overview.solidarity;
  return `<section class="ops-section">${sectionHead(ctx,'Fondos solidarios','Aportar, asignar y cerrar una ayuda son hechos distintos. Estos fondos no se presentan como ingreso comercial ni caja libre.')}<div class="ops-kpis">${kpi(ctx,'Aportaciones registradas',money(ctx,s.fundedCents),`${s.contributionCount} aportaciones de ejemplo`)}${kpi(ctx,'Asignado a ayudas',money(ctx,s.allocatedCents),'Asignar no acredita una entrega')}${kpi(ctx,'Presupuesto cerrado',money(ctx,s.closedCents),'Recepción y referencia de cierre de ejemplo')}${kpi(ctx,'Fondos sin cierre',money(ctx,s.pendingClosureCents),'Incluye fondos sin asignar')}</div><p class="ops-help">Sin asignar: ${h(ctx,money(ctx,s.unallocatedCents))}. Asignado pendiente de cierre: ${h(ctx,money(ctx,s.assignedPendingClosureCents))}. El presupuesto incluye reparto; no se vuelve a descontar su remuneración aquí. Un cierre de ejemplo no certifica un gasto real.</p><div class="ops-actions"><button class="button-secondary" data-view="solidarity">Consultar las ayudas</button></div></section>`;
}
function renderLedger(ctx,overview) {
  return `<section class="ops-section">${sectionHead(ctx,'Movimientos por actividad y referencia','Comercio, transporte y Solidaria mantienen su alcance. Los importes de esta lista no se suman: incluye cobros, obligaciones, asignaciones y liquidaciones.')}<div class="ops-card ops-ledger">${overview.movements.map(entry=>`<article class="ops-ledger-row"><div><h3>${h(ctx,entry.label)}</h3><p class="ops-meta">${h(ctx,entry.scope)} · ${h(ctx,entry.referenceId)}</p><div class="ops-audit-meta"><span>${h(ctx,date(entry.createdAt))}</span><span>Registro ${h(ctx,entry.id)}</span>${entry.balanced===null?'':`<span>${entry.balanced?'Asiento comercial equilibrado':'Revisión necesaria'}</span>`}</div>${entry.relatedIds.length?`<p class="ops-help">Vínculos: ${h(ctx,entry.relatedIds.join(' · '))}</p>`:''}${entry.allocations?.length?`<ul class="ops-help">${entry.allocations.map(a=>`<li>${h(ctx,a.orderId||a.settlementId)} · ${a.amountCents<0?'Compensación':'Importe'}: ${h(ctx,money(ctx,a.amountCents))}</li>`).join('')}</ul>`:''}<p class="ops-help">${h(ctx,entry.note)}</p></div><strong class="ops-ledger-amount">${entry.type==='courier_review_released'?'Sin movimiento de dinero':h(ctx,money(ctx,entry.amountCents))}</strong></article>`).join('') || '<p class="ops-help">Todavía no hay movimientos registrados en esta moneda.</p>'}</div></section>`;
}
function renderFinance(ctx,state) {
  ctx=currencyContext(ctx,ui.currency);
  const overview=buildFinanceOverview(ctx.sim,ui.currency);
  const metrics=overview.commerce;
  const pending=state.refunds.filter(r=>r.status==='pending'&&(r.currency||'USD')===ui.currency);
  const paidOrders=state.orders.filter(order=>(order.currency||'USD')===ui.currency&&state.payments.some(p=>p.orderId===order.id && p.status==='succeeded'));
  return `${currencySwitch()}<section class="ops-section">${sectionHead(ctx,'Comercio: compras y tiendas','Importes de pedidos comerciales, incluido el transporte de esas compras. Los encargos independientes y Solidaria se muestran después.')}<div class="ops-kpis">${kpi(ctx,'Cobros comerciales',money(ctx,metrics.capturedCents),'Sólo compras confirmadas')}${kpi(ctx,'Devuelto en compras',money(ctx,metrics.refundedCents),'Devoluciones confirmadas')}${kpi(ctx,'Devolución comercial pendiente',money(ctx,metrics.pendingRefundCents),'Importe reservado para resolver')}${kpi(ctx,'Debido a tiendas',money(ctx,metrics.merchantPayableCents),'No es ingreso de la plataforma')}</div></section>${pending.length?`<section class="ops-section">${sectionHead(ctx,'Devoluciones comerciales por confirmar','El saldo permanece reservado mientras se resuelve cada devolución.')}${pending.map(refund=>`<article class="ops-card"><div class="ops-card-head"><div><h3>${h(ctx,refund.id)} · ${h(ctx,money(ctx,refund.amountCents))}</h3><p class="ops-meta">${h(ctx,refund.orderId)} · ${h(ctx,refund.reason)}</p><p class="ops-help">${h(ctx,refund.lineId||refund.subOrderId||'Prorrateo general')} · ${h(ctx,refund.allocations.map(a=>`${sellerName(state,a.sellerId)} (${a.account}): ${money(ctx,a.amountCents)}`).join('; '))}</p></div>${tag(ctx,'pending','Pendiente de confirmación')}</div><div class="ops-actions">${actionButton(ctx,'Confirmar devolución','complete-refund',`data-refund-id="${h(ctx,refund.id)}"`)}</div></article>`).join('')}</section>`:''}<section class="ops-section">${sectionHead(ctx,'Revisión de cobros y devoluciones de compras','Consulta el pedido antes de devolver un importe total o parcial.')}${paidOrders.length?paidOrders.map(order=>refundCard(ctx,state,order)).join(''):empty(ctx,`Sin compras cobradas en ${ui.currency}`,'Los encargos independientes y las aportaciones solidarias tienen sus propios bloques en esta página.')}</section>${renderMerchantBalances(ctx,state)}${renderTransportFinance(ctx,overview)}${renderCourierFinance(ctx,overview)}${renderSolidarityFinance(ctx,overview)}${renderLedger(ctx,overview)}`;
}

function renderApplications(ctx,state) {
  const pending=state.applications.filter(a=>a.status==='pending');
  const resolved=state.applications.filter(a=>a.status!=='pending');
  return `<section class="ops-section">${sectionHead(ctx,'Admisión de tiendas','Revisar la solicitud es un paso distinto de publicar catálogo o activar la operación.')}${pending.map(app=>`<article class="ops-card"><div class="ops-card-head"><div><h3>${h(ctx,app.name)}</h3><p class="ops-meta">${h(ctx,app.category)} · ${h(ctx,app.contact)}</p><p class="ops-meta">Recibida ${h(ctx,date(app.createdAt))}</p></div>${tag(ctx,'pending','Pendiente de revisión')}</div><form class="ops-form" data-ops-form="review-merchant" data-application-id="${h(ctx,app.id)}"><label>Criterio de revisión<textarea name="note" required placeholder="Anota qué se ha revisado y las condiciones o tareas pendientes."></textarea></label><div class="ops-actions"><button class="button" type="submit" name="decision" value="approved">Aprobar solicitud</button><button class="button-secondary" type="submit" name="decision" value="rejected">Rechazar con motivo</button></div><p class="ops-help">Una nueva tienda aprobada empieza sin productos. Su catálogo y condiciones necesitan una revisión posterior.</p></form></article>`).join('') || empty(ctx,'No quedan solicitudes por revisar','Puedes enviar una solicitud desde la vista Vendedor y volver aquí.',null)}${resolved.length?`<div class="ops-card" style="margin-top:18px"><h3>Revisiones registradas</h3><ul class="ops-list">${[...resolved].reverse().map(app=>`<li><span>${h(ctx,app.name)}<span class="ops-help">${h(ctx,app.note || '')}</span></span>${tag(ctx,app.status)}</li>`).join('')}</ul></div>`:''}</section>`;
}
function renderDirection(ctx,state) {
  ctx=currencyContext(ctx,ui.currency);
  const overview=buildFinanceOverview(ctx.sim,ui.currency);
  const m=overview.commerce;
  const stages=[['awaiting_payment','Pendiente de cobro'],['paid','Cobrado'],['preparing','Preparación'],['ready','Listo'],['out_for_delivery','Reparto'],['partially_delivered','Entrega parcial'],['delivered','Entregado'],['cancelled','Cancelado']];
  const open=state.incidents.filter(i=>i.status==='open');
  return `${currencySwitch()}<div class="ops-kpis">${kpi(ctx,'Pedidos registrados',m.ordersCount,`${m.paidOrdersCount} con cobro confirmado en ${ui.currency}`)}${kpi(ctx,'Pedidos entregados',m.deliveredOrdersCount,'Pedido completo, no solo un envío')}${kpi(ctx,'Cobro por resolver',m.unknownPaymentsCount,'Sin confirmación suficiente')}${kpi(ctx,'Incidencias abiertas',m.openIncidentsCount,'Casos con seguimiento pendiente')}${kpi(ctx,'Cobro comercial neto',money(ctx,m.netCapturedCents),'Compras; no equivale a beneficio')}${kpi(ctx,'Ingreso comercial registrado',money(ctx,m.platformRevenueCents),'Sólo comercio; antes de costes')}${kpi(ctx,'Debido a comercios',money(ctx,m.merchantPayableCents),'Excluye los saldos de reparto')}${kpi(ctx,'Diario comercial',m.ledgerBalanced?'Equilibrado':'Revisar','Asientos de compras y tiendas')}</div><section class="ops-section">${sectionHead(ctx,'Transporte y fondos por moneda','Estos importes amplían el alcance comercial anterior; no forman un total de ingresos o caja libre.')}<div class="ops-kpis">${kpi(ctx,'Cobro neto de transporte independiente',money(ctx,overview.transport.netCapturedCents),'Encargos directos y particulares')}${kpi(ctx,'Debido a repartidores',money(ctx,overview.couriers.payableCents),'Todos los orígenes de reparto')}${kpi(ctx,'Fondos solidarios recibidos',money(ctx,overview.solidarity.fundedCents),'Destino restringido')}${kpi(ctx,'Remuneraciones por revisar',overview.couriers.reviews.length,`${money(ctx,overview.couriers.heldCents)} retenidos`)}</div><p class="ops-help">Fondos solidarios sin cierre: ${h(ctx,money(ctx,overview.solidarity.pendingClosureCents))}. Transporte y ayudas mantienen sus referencias y obligaciones en Finanzas.</p><div class="ops-actions">${actionButton(ctx,'Abrir Finanzas por actividad','go-finance','',true)}</div></section><div class="ops-split"><section class="ops-card">${sectionHead(ctx,'Dónde están los pedidos','El total incluye también los pendientes y cancelados.')}<ul class="ops-list">${stages.map(([status,title])=>`<li><span>${h(ctx,title)}</span><strong>${state.orders.filter(order=>order.status===status).length}</strong></li>`).join('')}</ul></section><section class="ops-card">${sectionHead(ctx,'Qué pide atención','Prioridades derivadas de los registros de esta sesión.')}<ul class="ops-list"><li><span>Confirmaciones de pago pendientes</span><strong>${m.unknownPaymentsCount}</strong></li><li><span>Recepciones por sincronizar</span><strong>${m.offlinePendingCount}</strong></li><li><span>Devoluciones pendientes</span><strong>${h(ctx,money(ctx,m.pendingRefundCents))}</strong></li><li><span>Solicitudes de tienda por revisar</span><strong>${state.applications.filter(a=>a.status==='pending').length}</strong></li><li><span>Cotizaciones empresariales aceptadas</span><strong>${m.b2bAcceptedCount} / ${m.b2bQuotesCount}</strong></li></ul><div class="ops-actions">${actionButton(ctx,'Revisar Finanzas','go-finance','',true)}${actionButton(ctx,'Revisar Reparto','go-delivery','',true)}</div></section></div><div class="ops-callout">${icon(ctx,'chart')}<p>Estos importes no muestran beneficio ni caja libre. Para medir puntualidad, contribución, captación y recompra hacen falta periodos completos, costes y clientes atribuibles.</p></div>${open.length?`<section class="ops-section">${sectionHead(ctx,'Incidencias visibles','Registrar el caso no lo cierra ni confirma una devolución.')}<div class="ops-card"><ul class="ops-list">${open.map(i=>`<li><div style="width:100%"><div class="row-between"><strong>${h(ctx,i.orderId)} · ${h(ctx,i.id)}</strong>${tag(ctx,'open')}</div><p>${h(ctx,i.note)}</p><form class="ops-form incident-resolve-form" data-ops-form="resolve-incident" data-incident-id="${h(ctx,i.id)}"><label>Evidencia y resolución del caso<textarea name="note" required minlength="3" placeholder="Qué se ha resuelto y cómo se comprobó."></textarea></label><label>Reembolso relacionado (opcional)<select name="refundId"><option value="">Resolver sin vincular dinero</option>${state.refunds.filter(r=>r.orderId===i.orderId&&r.status==='succeeded').map(r=>`<option value="${h(ctx,r.id)}">${h(ctx,r.id)} · ${h(ctx,money(ctx,r.amountCents,r.currency||'USD'))}</option>`).join('')}</select></label><p class="ops-help">Cierra sólo este caso. No altera dinero, stock, custodia ni otras incidencias.</p><button class="button button-secondary" type="submit">Resolver esta incidencia</button></form></div></li>`).join('')}</ul></div></section>`:''}${renderApplications(ctx,state)}<section class="ops-card audit-shortcut"><h2>Del ejemplo al sistema real</h2><p>Organiza los hallazgos de la auditoría, asigna responsables y registra la evidencia pendiente de revisión.</p><button class="button button-secondary" data-view="control">Abrir plan de lanzamiento</button></section>`;
}

function quoteCard(ctx,state,quote) {
  ctx=currencyContext(ctx,quote.currency||'USD');
  const expired=Number.isFinite(new Date(quote.expiresAt).getTime()) && new Date(quote.expiresAt).getTime()<Date.now() && quote.status!=='accepted';
  return `<article class="ops-card"><div class="ops-card-head"><div><h3>${h(ctx,quote.buyerName)}</h3><p class="ops-meta">${h(ctx,quote.id)} · Versión ${h(ctx,quote.version)}</p></div>${tag(ctx,quote.status,expired?'Vigencia vencida':undefined)}</div><p class="ops-meta">${h(ctx,quote.zoneLabel)} · ${quote.mode==='pickup'?'Recogida':'Entrega'} · ${h(ctx,quote.promise)}</p>${lineList(ctx,quote.lines)}<div class="ops-total"><span>Mercancía</span><strong>${h(ctx,money(ctx,quote.totals.itemsCents))}</strong></div><div class="ops-total"><span>Entrega por tienda</span><strong>${h(ctx,money(ctx,quote.totals.shippingCents))}</strong></div><div class="ops-total"><span>Total de esta versión</span><strong>${h(ctx,money(ctx,quote.totals.totalCents))}</strong></div><p class="ops-help" style="margin-top:16px">Válida hasta ${h(ctx,date(quote.expiresAt))}. Cotizar no reserva existencias.</p>${quote.status==='accepted'?`<div class="ops-actions">${actionButton(ctx,'Ver pedido aceptado','view-order',`data-order-id="${h(ctx,quote.orderId)}"`)}</div>`:expired?'<p class="ops-help" style="margin-top:16px">Crea una nueva cotización para revisar precio y disponibilidad.</p>':`<details class="ops-details"><summary>Aceptar esta versión</summary><form class="ops-form" data-ops-form="accept-quote" data-quote-id="${h(ctx,quote.id)}"><div class="ops-form-grid">${inputField(ctx,'Persona que recibe','recipientName',{required:true,autocomplete:'name'})}${inputField(ctx,'Teléfono de contacto','phone',{required:true,type:'tel',autocomplete:'tel'})}</div>${inputField(ctx,quote.mode==='pickup'?'Referencia para la recogida (opcional)':'Dirección de entrega','address',{required:quote.mode!=='pickup',autocomplete:'street-address'})}<p class="ops-help">La aceptación comprueba existencias y crea un pedido con esta versión de precio. El estado del cobro se revisa por separado.</p><button class="button" type="submit">Aceptar cotización y crear pedido</button></form></details>`}</article>`;
}
function renderB2B(ctx,state) {
  const products=state.products.filter(p=>sellerOf(state,p.sellerId)?.status==='approved');
  return `<div class="ops-quote-grid"><section class="ops-card">${sectionHead(ctx,'Preparar una cotización','Selecciona cantidades. El precio y la cobertura se comprueban al cotizar.')}<form class="ops-form" data-ops-form="quote">${inputField(ctx,'Nombre de la empresa','buyerName',{required:true,placeholder:'Nombre de tu negocio',autocomplete:'organization'})}<div class="ops-form-grid"><label>Destino<select name="zoneId">${state.zones.map(zone=>`<option value="${h(ctx,zone.id)}">${h(ctx,zone.name)}${zone.covered?'':' · sin cobertura'}</option>`).join('')}</select></label><label>Cómo recibirlo<select name="mode"><option value="delivery">Entrega a domicilio</option><option value="pickup">Recogida</option></select></label></div><div>${products.map(product=>`<div class="ops-product-row"><div><h3>${h(ctx,product.title)}</h3><p class="ops-meta">${h(ctx,sellerName(state,product.sellerId))}</p><p class="ops-meta">${h(ctx,money(ctx,product.priceCents))} · ${h(ctx,product.unit)}</p></div><label>Cantidad<input type="number" name="qty:${h(ctx,product.id)}" value="0" min="0" step="1" inputmode="numeric" aria-label="Cantidad de ${h(ctx,product.title)}"></label></div>`).join('')}</div><p class="ops-help">La cotización empresarial usa la tarifa USD de ejemplo y no aplica un descuento mayorista automático. El total identifica los envíos de cada tienda.</p><button type="submit" class="button ops-button-yellow">Calcular cotización completa</button></form></section><section>${sectionHead(ctx,'Cotizaciones registradas','La versión aceptada permanece vinculada al pedido.')}${state.b2bQuotes.length?[...state.b2bQuotes].sort(byNewest).map(q=>quoteCard(ctx,state,q)).join(''):empty(ctx,'Tu primera cotización aparecerá aquí','Añade una o más cantidades y calcula el total completo.',null)}</section></div>`;
}

export function renderOperations(role,ctx) {
  const canonical=aliases[String(role).toLowerCase()] || role;
  const selected=roleNames[canonical] ? canonical : 'operations';
  const state=stateOf(ctx.sim);
  const [name,glyph,title,description]=roleNames[selected];
  const content={seller:renderSeller,operations:renderWarehouse,delivery:renderDelivery,finance:renderFinance,direction:renderDirection,b2b:renderB2B}[selected](ctx,state);
  const hero=selected==='seller'?'':`<header class="ops-hero"><div><p class="ops-eyebrow">${icon(ctx,glyph)}${h(ctx,name)}</p><h1>${h(ctx,title)}</h1><p class="ops-lead">${h(ctx,description)}</p></div></header>`;
  const channel=selected==='seller'?(ctx.channelSlot?.('store',ui.sellerId)||''):'';
  return `<div class="ops-view" data-ops-role="${h(ctx,selected)}">${hero}${channel}${content}</div>`;
}

function decimalToCents(value) {
  const text=String(value).trim().replace(',','.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole,fraction='']=text.split('.');
  const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  return Number.isSafeInteger(result)?result:null;
}
function notifyResult(ctx,result,success) {
  if (!result?.ok) { ctx.notify(result?.error?.message || 'No se pudo completar la acción. Revisa los datos.','error'); return false; }
  ctx.notify(typeof success==='function'?success(result.data):success || 'Cambio registrado.','success');
  ctx.reRender();
  return true;
}
function submitKey(form,prefix) { if(!form.dataset.opsIntent)form.dataset.opsIntent=intent(prefix);return form.dataset.opsIntent; }

export function mountOperations(root,role,ctx) {
  const busy=new WeakSet();
  const run=async(element,callback)=>{
    if(busy.has(element))return;
    busy.add(element);
    const buttons=element.tagName==='FORM'?[...element.querySelectorAll('button[type="submit"]')]:[element];
    buttons.forEach(button=>button.disabled=true);
    try { await callback(); }
    catch(error) { ctx.notify(error?.message || 'No se pudo completar la acción. Inténtalo de nuevo.','error'); }
    finally { busy.delete(element);buttons.forEach(button=>{if(button.isConnected)button.disabled=false;}); }
  };
  const click=event=>{
    const element=event.target.closest('[data-ops-action]');
    if(!element || !root.contains(element) || element.disabled)return;
    event.preventDefault();
    const action=element.dataset.opsAction;
    if(action==='finance-currency'){ui.currency=element.dataset.currency;ctx.reRender();return;}
    if(action==='warehouse-tab'){ui.operationsTab=element.dataset.tab;ctx.reRender();return;}
    if(action==='view-order'){ctx.changeView('order',{orderId:element.dataset.orderId});return;}
    const views={'go-buyer':'buyer','go-finance':'finance','go-direction':'direction','go-delivery':'delivery'};
    if(views[action]){ctx.changeView(views[action]);return;}
    run(element,async()=>{
      let result;
      if(action==='create-retail-delivery'){
        result=ctx.sim.createRetailDelivery(element.dataset.orderId,element.dataset.sellerId);
        if(notifyResult(ctx,result,'Encargo creado. El transporte ya está incluido en el pedido.'))ctx.changeView('delivery',{orderId:element.dataset.orderId});
      } else if(action==='fulfill'){
        result=ctx.sim.fulfill(element.dataset.orderId,element.dataset.sellerId,element.dataset.status);
        notifyResult(ctx,result,element.dataset.status==='delivered'?'Recepción confirmada. El pedido ya refleja la entrega.':`Envío actualizado: ${label(ctx,element.dataset.status)}.`);
      } else if(action==='toggle-online'){
        const online=stateOf(ctx.sim).online;
        result=ctx.sim.setOnline(!online);
        notifyResult(ctx,result,online?'Desconexión activada para el recorrido.':'Conexión restablecida. Ya puedes sincronizar.');
      } else if(action==='sync-offline'){
        result=ctx.sim.syncOffline();
        notifyResult(ctx,result,data=>{
          const accepted=Array.isArray(data.accepted)?data.accepted.length:data.accepted;
          const rejected=Array.isArray(data.rejected)?data.rejected.length:data.rejected;
          return `${accepted} ${accepted===1?'recepción':'recepciones'} confirmada${accepted===1?'':'s'}${rejected?`; ${rejected} necesita${rejected===1?'':'n'} revisión`:''}.`;
        });
      } else if(action==='complete-refund'){
        notifyResult(ctx,ctx.sim.completeRefund(element.dataset.refundId),'Devolución confirmada y movimiento registrado.');
      } else if(action==='settle'){
        result=ctx.sim.settleMerchant(element.dataset.sellerId,{currency:element.dataset.currency||ui.currency,idempotencyKey:submitKey(element,'settlement')});
        notifyResult(ctx,result,data=>`Liquidación registrada: ${money(ctx,data.amountCents,data.currency)}. Su referencia queda en el historial.`);
      }
    });
  };
  const change=event=>{
    const form=event.target.closest('form[data-ops-form="refund"]');
    if(form){
      delete form.dataset.reviewed;form.querySelector('[data-refund-preview]').textContent='';form.querySelector('[type="submit"]').textContent='Revisar reparto';
      if(event.target.name==='scope'){
        const limit=event.target.value?ctx.sim.previewRefund(form.dataset.orderId,refundScope(event.target.value)).availableCents:0;
        form.elements.amount.max=(limit/100).toFixed(2);form.elements.amount.value=form.elements.amount.max;
        if(!limit)form.querySelector('[data-refund-preview]').textContent='No hay saldo disponible para esta selección.';
      }
    }
    if(event.target.matches('[data-ops-select="seller"]')){ui.sellerId=event.target.value;ctx.reRender();}
  };
  const submit=event=>{
    const form=event.target.closest('form[data-ops-form]');
    if(!form || !root.contains(form))return;
    event.preventDefault();
    const submitter=event.submitter;
    if(!form.reportValidity())return;
    const data=new FormData(form);
    const text=name=>String(data.get(name) || '').trim();
    run(form,async()=>{
      let result;
      const kind=form.dataset.opsForm;
      if(kind==='stock'){
        const delta=Number(text('delta'));
        if(!Number.isSafeInteger(delta) || delta===0){ctx.notify('Indica un número entero distinto de cero.','error');return;}
        result=ctx.sim.adjustStock(form.dataset.productId,delta,{reason:text('reason')});
        notifyResult(ctx,result,'Existencias ajustadas. Las reservas se mantienen protegidas.');
      } else if(kind==='incident'){
        result=ctx.sim.openIncident(form.dataset.orderId,{type:text('type'),note:text('note')});
        notifyResult(ctx,result,'Incidencia registrada. El caso sigue abierto para su seguimiento.');
      } else if(kind==='resolve-incident'){
        result=ctx.sim.resolveIncident(form.dataset.incidentId,{note:text('note'),refundId:text('refundId')||null,idempotencyKey:submitKey(form,'resolve-incident')});
        notifyResult(ctx,result,'Esta incidencia queda resuelta. Los demás casos conservan su estado.');
      } else if(kind==='courier-settlement-review'){
        result=ctx.sim.resolveCourierSettlementReview(form.dataset.jobId,{note:text('note'),idempotencyKey:submitKey(form,'courier-settlement-review')});
        notifyResult(ctx,result,'Remuneración revisada y habilitada para liquidar. El reembolso se conserva.');
      } else if(kind==='offline-delivery'){
        result=ctx.sim.captureDeliveryOffline(form.dataset.orderId,form.dataset.sellerId,{note:text('note'),idempotencyKey:submitKey(form,'offline-delivery')});
        notifyResult(ctx,result,'Recepción guardada en este dispositivo. Falta sincronizarla.');
      } else if(kind==='refund'){
        const amountCents=decimalToCents(text('amount'));
        if(!amountCents){ctx.notify('Indica un importe positivo con un máximo de dos decimales.','error');return;}
        const pending=text('confirmation')==='pending';
        const scope=refundScope(text('scope')),orderId=form.dataset.orderId,preview=ctx.sim.previewRefund(orderId,{amountCents,...scope});
        const signature=JSON.stringify([orderId,scope,amountCents,pending,text('reason'),preview]);
        if(form.dataset.reviewed!==signature){
          const names={merchant:'importe del comercio',commission:'comisión',own_goods:'venta propia',delivery:'porte'},state=stateOf(ctx.sim);
          form.querySelector('[data-refund-preview]').textContent='Reparto: '+preview.allocations.map(a=>`${sellerName(state,a.sellerId)} · ${names[a.kind]}: ${money(ctx,a.amountCents,preview.currency)}`).join('; ');
          form.dataset.reviewed=signature;form.querySelector('[type="submit"]').textContent=pending?'Reservar devolución pendiente':'Confirmar este reparto';return;
        }
        result=ctx.sim.refund(orderId,{...scope,amountCents,reason:text('reason'),pending,idempotencyKey:submitKey(form,'refund')});
        notifyResult(ctx,result,pending?'Devolución pendiente: el importe queda reservado.':'Devolución confirmada. El movimiento conserva su referencia.');
      } else if(kind==='apply-merchant'){
        result=ctx.sim.applyMerchant({name:text('name'),contact:text('contact'),category:text('category')});
        notifyResult(ctx,result,'Solicitud enviada a revisión. Puedes revisarla en Dirección.');
      } else if(kind==='review-merchant'){
        result=ctx.sim.reviewMerchant(form.dataset.applicationId,{decision:submitter?.value || 'approved',note:text('note')});
        notifyResult(ctx,result,submitter?.value==='rejected'?'Solicitud rechazada con su motivo registrado.':'Solicitud aprobada. La nueva tienda aún necesita catálogo y condiciones.');
      } else if(kind==='quote'){
        const items=[...data.entries()].filter(([key])=>key.startsWith('qty:')).map(([key,value])=>({productId:key.slice(4),qty:Number(value)})).filter(item=>item.qty>0);
        if(!items.length){ctx.notify('Selecciona al menos una cantidad para preparar la cotización.','error');return;}
        if(items.some(item=>!Number.isSafeInteger(item.qty))){ctx.notify('Las cantidades deben ser números enteros.','error');return;}
        result=ctx.sim.createB2BQuote({buyerName:text('buyerName'),items,zoneId:text('zoneId'),mode:text('mode'),currency:'USD'});
        notifyResult(ctx,result,'Cotización creada con su total completo. Todavía no reserva existencias.');
      } else if(kind==='accept-quote'){
        result=ctx.sim.acceptB2BQuote(form.dataset.quoteId,{recipient:{name:text('recipientName'),phone:text('phone'),address:text('address')},idempotencyKey:submitKey(form,'b2b-accept')});
        if(notifyResult(ctx,result,'Cotización aceptada. El pedido conserva esta versión; falta revisar su cobro.'))ctx.changeView('order',{orderId:result.data.id});
      }
    });
  };
  root.addEventListener('click',click);
  root.addEventListener('change',change);
  root.addEventListener('submit',submit);
  return ()=>{root.removeEventListener('click',click);root.removeEventListener('change',change);root.removeEventListener('submit',submit);};
}
