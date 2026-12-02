/* Customer and courier experiences backed by the shared PlatformSimulation. */
const ui = { search: '', availability: 'all', courierId: 'COURIER-BIKE', sendJobId: null };
const stateOf = sim => typeof sim.snapshot === 'function' ? sim.snapshot() : sim.snapshot || sim.state || {};
const escapeFallback = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const h = (ctx, value) => (ctx.escape || escapeFallback)(String(value ?? ''));
const glyph = (ctx, name, size=24) => typeof ctx.icon === 'function' ? ctx.icon(name,size) : '';
const cash = (value, currency='CUP') => new Intl.NumberFormat('es-ES', {style:'currency',currency,currencyDisplay:'code'}).format((Number(value)||0)/100);
const intent = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const labels = {available:'Disponible',reserved:'Reservado',sold:'Vendido',awaiting_payment:'Transporte pendiente de confirmar',offered:'Buscando repartidor',accepted:'Recogida asignada',picked_up:'Paquete recogido',recipient_absent:'Receptor ausente',return_requested:'Regreso solicitado',returned:'Devuelto al origen',closed_return:'Regreso cerrado · artículo disponible',delivered:'Entregado',cancelled:'Cancelado',in_transit:'En traslado',completed:'Acuerdo completado',returning:'En regreso',rescheduled:'Entrega reprogramada',pending:'Pendiente',paid_demo:'Transporte confirmado · demo',included_in_order:'Incluido en el pedido',funded_by_solidarity:'Incluido en la aportación solidaria',refunded_demo:'Transporte devuelto · demo',funded_demo:'Aportación registrada · demo',applied:'Destino asignado'};
const sizeLabel = value => ({small:'Pequeño',medium:'Mediano',large:'Voluminoso'}[value] || value || 'Por indicar');
const vehicleLabel = value => ({bike:'Bicicleta',bicycle:'Bicicleta',moto:'Moto',motorcycle:'Moto',motorbike:'Moto',van:'Furgoneta'}[value] || value || 'Vehículo');
const jobKind = value => ({retail:'Compra en tienda',classified:'Compra entre particulares',standalone:'Envío independiente',solidarity:'amaCuba Solidaria'}[value] || 'Envío');
const zoneName = (state,id) => state.zones?.find(zone=>zone.id===id)?.name || id || 'Zona de ejemplo';
const button = (ctx,text,action,attrs={},variant='button',disabled=false) => `<button type="button" class="${variant}" data-eco-action="${action}" ${Object.entries(attrs).map(([key,value])=>`data-${key}="${h(ctx,value)}"`).join(' ')} ${disabled?'disabled':''}>${h(ctx,text)}</button>`;
const go = (ctx,text,target,variant='button-secondary') => button(ctx,text,'go',{target},variant);
const tag = (ctx,status,text='') => `<span class="eco-tag ${['available','delivered','sold','completed','applied','funded_demo'].includes(status)?'eco-tag-good':['awaiting_payment','recipient_absent','reserved','return_requested'].includes(status)?'eco-tag-warn':['cancelled'].includes(status)?'eco-tag-bad':''}">${h(ctx,text || labels[status] || status)}</span>`;
const note = (ctx,text,kind='',title='') => `<div class="eco-note ${kind?`eco-note-${kind}`:''}">${glyph(ctx,kind==='warning'?'alert':kind==='good'?'check':'help',24)}<div>${title?`<strong>${h(ctx,title)}</strong>`:''}<p>${h(ctx,text)}</p></div></div>`;
const empty = (ctx,title,text,actions='') => `<div class="eco-empty">${glyph(ctx,'package',34)}<h3>${h(ctx,title)}</h3><p>${h(ctx,text)}</p>${actions?`<div class="eco-actions">${actions}</div>`:''}</div>`;
const stat = (ctx,title,value,description='') => `<article class="eco-stat"><span>${h(ctx,title)}</span><strong>${h(ctx,value)}</strong>${description?`<p>${h(ctx,description)}</p>`:''}</article>`;
const field = (ctx,label,name,{type='text',value='',required=true,placeholder='',min,max,step,maxLength,help='',inputmode=''}={}) => `<label>${h(ctx,label)}<input type="${type}" name="${name}" value="${h(ctx,value)}" ${required?'required':''} ${placeholder?`placeholder="${h(ctx,placeholder)}"`:''} ${min!==undefined?`min="${min}"`:''} ${max!==undefined?`max="${max}"`:''} ${step?`step="${step}"`:''} ${maxLength?`maxlength="${maxLength}"`:''} ${inputmode?`inputmode="${inputmode}"`:''}>${help?`<span>${h(ctx,help)}</span>`:''}</label>`;
const zoneSelect = (ctx,state,name='zoneId',value='centro-habana',title='Zona de entrega de ejemplo') => `<label>${h(ctx,title)}<select name="${name}" required>${(state.zones || []).filter(zone=>zone.covered).map(zone=>`<option value="${h(ctx,zone.id)}" ${zone.id===value?'selected':''}>${h(ctx,zone.name)}</option>`).join('')}</select></label>`;
const sizeSelect = (selected='small') => `<label>Tamaño del paquete<select name="size"><option value="small" ${selected==='small'?'selected':''}>Pequeño · cabe en una mochila</option><option value="medium" ${selected==='medium'?'selected':''}>Mediano · caja manejable</option><option value="large" ${selected==='large'?'selected':''}>Voluminoso · requiere furgoneta</option></select></label>`;
const partyFields = (ctx,prefix,title,defaults={}) => `<fieldset><legend>${h(ctx,title)}</legend><div class="eco-form eco-form-grid">${field(ctx,'Nombre de ejemplo',`${prefix}Name`,{value:defaults.name || '',maxLength:100})}${field(ctx,'Teléfono de ejemplo',`${prefix}Phone`,{type:'tel',value:defaults.phone || '+53 5000 0000',maxLength:30})}</div><div style="margin-top:18px">${field(ctx,'Dirección de ejemplo',`${prefix}Address`,{value:defaults.address || '',maxLength:220})}</div></fieldset>`;
const newest = list => [...(list || [])].reverse();
const currentJobs = state => (state.deliveryJobs || []).filter(job=>!['delivered','cancelled','returned'].includes(job.status));

function furniture(kind='chair') {
  if (kind==='shelf') return `<svg viewBox="0 0 400 280" role="img" aria-label="Ilustración de una estantería de ejemplo"><ellipse cx="200" cy="250" rx="142" ry="18" fill="#cedde9"/><path d="M102 35h196v206H102z" fill="#d9ab74" stroke="#7d5636" stroke-width="7"/><path d="M114 48h172v181H114z" fill="#f4d9b4"/><path d="M108 106h184M108 171h184" stroke="#7d5636" stroke-width="10"/><path d="M105 242v15m190-15v15" stroke="#7d5636" stroke-width="9"/><path d="M132 58v43m16-43v43m17-39v39" stroke="#004883" stroke-width="11"/><rect x="210" y="64" width="48" height="36" rx="7" fill="#fecc00"/><rect x="137" y="125" width="67" height="40" rx="6" fill="#91b3cc"/><path d="M237 163v-31m-12 0h25m-17-17h9l8 17h-25z" stroke="#004883" stroke-width="5" fill="#fff"/><rect x="225" y="188" width="42" height="35" rx="7" fill="#fff5c9"/></svg>`;
  if (kind==='parcel') return `<svg viewBox="0 0 400 280" role="img" aria-label="Ilustración de un paquete de ejemplo"><ellipse cx="200" cy="247" rx="145" ry="18" fill="#cedde9"/><path d="m77 101 121-60 128 60v131l-128 37-121-38z" fill="#deb789" stroke="#8c6945" stroke-width="6"/><path d="m77 101 121 48 128-48M198 149v119" fill="none" stroke="#8c6945" stroke-width="6"/><path d="m136 72 124 48v46l-37 12v-43L98 91" fill="#fff4bb"/><path d="M116 159v37m-12-23 12-14 12 14m10-6v38m-12-23 12-14 12 14" fill="none" stroke="#004883" stroke-width="5" stroke-linecap="round"/><rect x="237" y="191" width="49" height="20" rx="4" fill="#fff"/></svg>`;
  return `<svg viewBox="0 0 400 280" role="img" aria-label="Ilustración de una silla de ejemplo"><ellipse cx="200" cy="250" rx="137" ry="18" fill="#cedde9"/><path d="m123 231 17-119m134 119-17-119" stroke="#536b80" stroke-width="12" stroke-linecap="round"/><path d="m144 100 109 132m-2-132L140 233" stroke="#7a94a8" stroke-width="9" stroke-linecap="round"/><path d="M130 43q0-13 14-13h110q14 0 14 13l-9 73H139z" fill="#e5bb83" stroke="#7b5a36" stroke-width="6"/><path d="m119 126 159-1 8 36q-79 20-176 0z" fill="#f4d6ad" stroke="#7b5a36" stroke-width="6"/><path d="M149 55h99m-99 20h99m-97 20h95" stroke="#c2935c" stroke-width="5" stroke-linecap="round"/></svg>`;
}
const listingArt = listing => furniture(/shelf|estanter|estante/i.test(`${listing.id} ${listing.title}`)?'shelf':/chair|silla/i.test(`${listing.id} ${listing.title}`)?'chair':'parcel');

function routeFigure(ctx,job) {
  return `<figure class="eco-route"><svg viewBox="0 0 620 210" role="img" aria-label="Esquema ilustrativo de recogida y entrega; no representa una ruta real"><rect width="620" height="210" fill="#e8f1f7"/><g fill="#d7e6ef"><rect x="25" y="20" width="100" height="60" rx="10"/><rect x="150" y="15" width="90" height="75" rx="10"/><rect x="278" y="16" width="95" height="55" rx="10"/><rect x="408" y="14" width="175" height="65" rx="10"/><rect x="22" y="120" width="150" height="70" rx="10"/><rect x="212" y="132" width="80" height="60" rx="10"/><rect x="330" y="113" width="115" height="77" rx="10"/><rect x="477" y="118" width="115" height="72" rx="10"/></g><path d="M86 102H264V101H516" fill="none" stroke="#fff" stroke-width="28" stroke-linecap="round"/><path d="M86 102H264V101H516" fill="none" stroke="#004883" stroke-width="6" stroke-dasharray="9 9" stroke-linecap="round"/><circle cx="86" cy="102" r="23" fill="#004883"/><circle cx="516" cy="101" r="23" fill="#fecc00"/><path d="m76 103 7 7 13-15" stroke="white" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M509 94h14v14h-14z" fill="none" stroke="#004883" stroke-width="3"/><circle cx="302" cy="102" r="21" fill="white" stroke="#004883" stroke-width="3"/><path d="M289 96h16v12h-16zm16 4h6l5 5v3h-11" fill="none" stroke="#004883" stroke-width="2.5"/><circle cx="294" cy="110" r="3" fill="#004883"/><circle cx="311" cy="110" r="3" fill="#004883"/></svg><figcaption>Ruta ilustrada · Sin GPS ni tráfico real</figcaption></figure><div class="eco-route-stops"><div class="eco-route-stop"><span>A</span><div><strong>${h(ctx,job.pickup?.name || 'Punto de recogida')}</strong><p>${h(ctx,job.pickup?.address || 'Origen pendiente')}</p></div></div><div class="eco-route-stop"><span>B</span><div><strong>${h(ctx,job.recipient?.name || 'Persona que recibe')}</strong><p>${h(ctx,job.recipient?.address || 'Destino pendiente')}</p></div></div></div>`;
}

function steps(ctx,job) {
  const values=['offered','accepted','picked_up','delivered'];
  let current=values.indexOf(job.status);
  if(job.status==='awaiting_payment')current=-1;
  if(['recipient_absent','return_requested','returned'].includes(job.status))current=2;
  return `<ol class="eco-progress" aria-label="Estado del envío">${['Solicitud confirmada','Recogida asignada','Paquete recogido','Entrega confirmada'].map((text,index)=>`<li class="${index<current?'is-complete':index===current?'is-current':''}" ${index===current?'aria-current="step"':''}><span class="eco-step-number">${index+1}.</span>${h(ctx,text)}</li>`).join('')}</ol>`;
}

function listingCard(ctx,state,listing) {
  return `<article class="eco-card eco-listing"><div class="eco-listing-art">${listingArt(listing)}<span class="eco-illustration-label">Ilustración de ejemplo</span></div><div class="eco-listing-body"><div class="eco-tags">${tag(ctx,listing.status)}<span class="eco-tag">Particular · usado</span></div><h3>${h(ctx,listing.title)}</h3><p class="eco-muted">${h(ctx,listing.sellerName)} · ${h(ctx,zoneName(state,listing.zoneId))}</p><p class="eco-price">${h(ctx,cash(listing.priceCents,listing.currency))}</p><p>${h(ctx,listing.description)}</p><p class="eco-muted">1 unidad · ${h(ctx,sizeLabel(listing.size))} · ${h(ctx,listing.weightKg)} kg</p><div class="eco-actions">${button(ctx,listing.status==='available'?'Ver y acordar compra':'Ver anuncio','listing-detail',{'listing-id':listing.id},listing.status==='available'?'button':'button-secondary')}</div></div></article>`;
}

function dealCard(ctx,state,deal) {
  const listing=(state.listings || []).find(item=>item.id===deal.listingId);
  const job=(state.deliveryJobs || []).find(item=>item.id===deal.deliveryJobId);
  const canArrange=deal.status==='reserved' && (!job || job.status==='cancelled');
  return `<article class="eco-card"><div class="eco-card-head"><div><h3>${h(ctx,listing?.title || 'Acuerdo entre particulares')}</h3><p>Para ${h(ctx,deal.recipient?.name || deal.buyerName)} · ${h(ctx,deal.id)}</p></div>${tag(ctx,deal.status)}</div><p><strong>${h(ctx,cash(deal.priceCents,deal.currency))}</strong> · Precio del artículo acordado entre las partes.</p><p class="eco-small eco-muted">KubaMarket no ha cobrado este artículo ni activado una protección de compra.</p><div class="eco-actions">${canArrange?button(ctx,job?'Organizar otro transporte':'Organizar transporte','listing-delivery',{'deal-id':deal.id}):''}${job?button(ctx,'Ver el transporte','show-job',{'job-id':job.id},'button-secondary'):''}${canArrange?button(ctx,'Confirmar entrega en mano','handover-dialog',{'deal-id':deal.id},'button-secondary'):''}${deal.status==='reserved'?button(ctx,'Cancelar acuerdo','cancel-deal-dialog',{'deal-id':deal.id},'button-secondary'):''}${deal.status==='returned'?button(ctx,'Volver a ofrecer el artículo','relist-return',{'deal-id':deal.id},'button-secondary'):''}</div>${deal.status==='returned'?note(ctx,'El artículo volvió al origen. Revisa su estado antes de ofrecer de nuevo esta unidad. No se ha acreditado una devolución del pago entre particulares.','warning'):''}</article>`;
}

function renderSecondhand(ctx,state) {
  const all=state.listings || [];
  const listings=all.filter(item=>(ui.availability==='all' || item.status===ui.availability) && (!ui.search || `${item.title} ${item.description} ${item.sellerName}`.toLocaleLowerCase('es').includes(ui.search.toLocaleLowerCase('es'))));
  const deals=(state.listingDeals || []).filter(deal=>deal.status!=='cancelled');
  return `<section class="eco-hero"><div class="eco-hero-copy"><p class="eco-eyebrow">${glyph(ctx,'heart')}Entre particulares · La Habana</p><h1>Otra vida para lo que ya no usas.</h1><p>Encuentra un artículo, acuerda la compra con su dueño y organiza cómo recogerlo.</p><div class="eco-actions">${go(ctx,'Publicar un anuncio','sell','button button-yellow')}${go(ctx,'Necesito una entrega','send')}</div></div><div class="eco-hero-art">${furniture('chair')}<span class="eco-illustration-label">Ilustración de ejemplo</span></div></section>${note(ctx,'Anuncios, personas y precios ficticios. El acuerdo del artículo es entre las partes; el transporte se confirma por separado. No hay cobro ni protección de compra C2C activos.','','Así funciona esta demostración')}<form class="eco-toolbar" data-eco-form="filter-listings"><label>Buscar un artículo<input type="search" name="search" value="${h(ctx,ui.search)}" placeholder="Silla, estantería…"></label><label>Disponibilidad<select name="availability"><option value="all" ${ui.availability==='all'?'selected':''}>Todos los anuncios</option><option value="available" ${ui.availability==='available'?'selected':''}>Solo disponibles</option><option value="reserved" ${ui.availability==='reserved'?'selected':''}>Reservados</option><option value="sold" ${ui.availability==='sold'?'selected':''}>Vendidos</option></select></label><div class="eco-actions"><button class="button" type="submit">Buscar anuncios</button>${ui.search||ui.availability!=='all'?button(ctx,'Quitar filtros','clear-listings',{},'button-secondary'):''}</div></form><div class="eco-head"><div><h2>Artículos cerca de tu familia</h2><p>${listings.length} anuncios de ejemplo · Precios en CUP · Una unidad por anuncio.</p></div></div>${listings.length?`<div class="eco-grid">${listings.map(item=>listingCard(ctx,state,item)).join('')}</div>`:empty(ctx,'No hay artículos con esos filtros','Puedes cambiar la búsqueda o publicar tu primer anuncio.',go(ctx,'Publicar un anuncio','sell'))}${deals.length?`<section class="eco-section"><div class="eco-head"><div><h2>Acuerdos de esta demostración</h2><p>La reserva del artículo y el transporte mantienen estados separados.</p></div></div><div class="eco-grid-two">${newest(deals).map(deal=>dealCard(ctx,state,deal)).join('')}</div></section>`:''}`;
}

function renderSell(ctx,state) {
  return `<header class="eco-head"><div><p class="eco-eyebrow">${glyph(ctx,'user')}Tu espacio de particular</p><h1>Publica con todos los detalles.</h1><p>Cuenta cómo está el artículo, cuánto cuesta y qué necesita su recogida.</p></div>${go(ctx,'Ver anuncios','secondhand')}</header><div class="eco-split"><section class="eco-card"><h2>Nuevo anuncio de ejemplo</h2><form class="eco-form" data-eco-form="publish-listing">${field(ctx,'Título del artículo','title',{placeholder:'Ejemplo: mesa auxiliar usada',maxLength:120})}<label>Estado, medidas y detalles<textarea name="description" required maxlength="1200" placeholder="Explica el uso, las marcas o defectos, las medidas y si se entrega desmontado."></textarea></label><div class="eco-form-grid">${field(ctx,'Precio del artículo · CUP','price',{type:'number',min:'0.01',step:'0.01',placeholder:'2500.00',inputmode:'decimal',help:'Precio ficticio en pesos cubanos, sin conversión a USD.'})}${field(ctx,'Peso preparado para transportar · kg','weightKg',{type:'number',value:'5',min:'0.1',max:'150',step:'0.1',inputmode:'decimal'})}</div><div class="eco-form-grid">${sizeSelect()}${zoneSelect(ctx,state,'zoneId','centro-habana','Zona de recogida del artículo')}</div>${partyFields(ctx,'pickup','Quién entrega el artículo',{name:'Alex · persona ficticia',address:'Dirección de ejemplo 16, Centro Habana'})}<label class="eco-check"><input type="checkbox" name="exampleAcknowledged" required><span>Estoy publicando un artículo de ejemplo. La ilustración no sustituye las fotografías ni una revisión del estado real.</span></label><div class="eco-actions"><button class="button button-yellow" type="submit">Publicar anuncio de ejemplo</button></div></form></section><aside class="eco-stack"><section class="eco-card"><h2>Qué verá la otra persona</h2><ul class="eco-item-list"><li><span>Precio y moneda</span><strong>CUP</strong></li><li><span>Estado y defectos</span><strong>Tu descripción</strong></li><li><span>Recogida compatible</span><strong>Tamaño y peso</strong></li><li><span>Disponibilidad</span><strong>Una unidad</strong></li></ul><p class="eco-small eco-muted">Esta maqueta usa ilustraciones. La carga de fotografías y la conversación entre las partes quedan para el desarrollo.</p></section>${note(ctx,'El importe del artículo no se cobra aquí. Reservar registra el acuerdo declarado por las partes. La entrega en mano o el traslado completado retiran el artículo de los disponibles.','','De anuncio a acuerdo')}</aside></div><section class="eco-section"><div class="eco-head"><div><h2>Anuncios y acuerdos</h2><p>En esta demo puedes revisar todos los perfiles de ejemplo.</p></div></div><div class="eco-grid">${(state.listings || []).map(item=>listingCard(ctx,state,item)).join('')}</div>${(state.listingDeals || []).length?`<div class="eco-stack" style="margin-top:24px">${newest(state.listingDeals).map(deal=>dealCard(ctx,state,deal)).join('')}</div>`:''}</section>`;
}

function jobHistory(ctx,job) {
  const records=[...(job.attempts || []),...(job.proofs || [])].sort((a,b)=>String(a.at || '').localeCompare(String(b.at || '')));
  if(!records.length)return '';
  return `<details class="eco-details"><summary>Registro de intentos y confirmaciones (${records.length})</summary><ul class="eco-log">${records.map(item=>`<li><strong>${h(ctx,labels[item.outcome] || labels[item.type] || labels[item.status] || ({pickup:'Recogida confirmada',delivery:'Entrega confirmada',return:'Regreso confirmado',recipient_absent:'Receptor ausente',rescheduled:'Entrega reprogramada'}[item.kind]) || item.label || 'Evento registrado')}</strong><span>${h(ctx,item.note || item.window || item.message || (item.type==='delivery' || item.kind==='delivery'?'Código de recepción validado en esta demo.':'Cambio registrado en esta demostración.'))}</span></li>`).join('')}</ul></details>`;
}

function codeCards(ctx,job) {
  if(['cancelled','delivered','returned'].includes(job.status))return '';
  return `<details class="eco-details"><summary>Ver como remitente o receptor · códigos de prueba</summary><p class="eco-small eco-muted">Cambio de papel dentro de la demostración. Comparte cada código en su momento; los datos y la comprobación son locales.</p><div class="eco-grid-two"><div class="eco-code-handoff"><h3>Como remitente</h3><p>Da este código cuando el repartidor recoja el paquete.</p><strong class="eco-code">${h(ctx,job.pickupCode)}</strong></div><div class="eco-code-handoff"><h3>Como receptor</h3><p>Da este código después de recibir y revisar el paquete.</p><strong class="eco-code">${h(ctx,job.deliveryCode)}</strong></div></div>${job.status==='return_requested'?`<div class="eco-code-handoff"><h3>Regreso al origen</h3><p>El remitente confirma que vuelve a tener el paquete.</p><strong class="eco-code">${h(ctx,job.returnCode)}</strong></div>`:''}</details>`;
}

function customerJob(ctx,state,job) {
  const courier=(state.couriers || []).find(person=>person.id===job.courierId);
  const eligible=job.status==='offered' && ctx.sim.eligibleCouriers?ctx.sim.eligibleCouriers(job.id):[];
  return `<article class="eco-card eco-job" id="eco-job-${h(ctx,job.id)}"><div class="eco-card-head"><div><p class="eco-eyebrow">${h(ctx,jobKind(job.kind))}</p><h3>${h(ctx,job.label)}</h3><p>${h(ctx,job.id)} · ${h(ctx,zoneName(state,job.zoneId))}</p></div>${tag(ctx,job.status)}</div>${routeFigure(ctx,job)}<dl class="eco-facts"><div><dt>Paquete</dt><dd>${h(ctx,sizeLabel(job.size))} · ${h(ctx,job.weightKg)} kg</dd></div><div><dt>Transporte del ejemplo</dt><dd>${h(ctx,cash(job.feeCents,job.currency))}</dd></div></dl><p class="eco-small">${tag(ctx,job.paymentStatus)}${job.kind==='retail'?' · Ya forma parte del total del pedido; no se cobra otra vez.':''}</p>${courier?`<p class="eco-small eco-muted">Recogida asignada a ${h(ctx,courier.name)} · ${h(ctx,vehicleLabel(courier.vehicle))}.</p>`:''}${steps(ctx,job)}${(state.offlineCourierEvents || []).some(event=>event.jobId===job.id && event.status==='pending')?note(ctx,'Hay una prueba de recepción guardada sin conexión. El estado no cambia a entregado hasta su sincronización y validación.','warning'):''}${job.status==='awaiting_payment'?note(ctx,'Revisa el origen, el destino y la tarifa de ejemplo. La confirmación siguiente simula el transporte; no solicita datos bancarios.','warning'):''}${job.status==='offered'?note(ctx,eligible.length?`${eligible.length} perfiles compatibles en esta simulación. Entra en Reparto para aceptar la oferta.`:'Ahora no hay un perfil disponible que cumpla capacidad y cobertura. Cambia de perfil en Reparto o libera una entrega en curso.'):''}${job.status==='recipient_absent'?note(ctx,'El paquete sigue bajo la responsabilidad del repartidor. Reprograma la entrega o registra su regreso al origen.','warning'):''}<div class="eco-actions">${job.status==='awaiting_payment'?button(ctx,'Confirmar transporte simulado','pay-transport',{'job-id':job.id},'button button-yellow'):''}${['offered','accepted','picked_up','recipient_absent','return_requested'].includes(job.status)?go(ctx,'Ir al espacio de reparto','delivery'):''}${['awaiting_payment','offered','accepted'].includes(job.status)?button(ctx,'Cancelar este envío','cancel-job-dialog',{'job-id':job.id},'button-secondary'):''}</div>${job.status==='awaiting_payment'?`<details class="eco-details"><summary>Probar una confirmación rechazada</summary><p>El envío conserva su estado pendiente y puede volver a intentarse.</p>${button(ctx,'Simular transporte rechazado','decline-transport',{'job-id':job.id},'button-secondary')}</details>`:''}${job.status==='recipient_absent'?resolutionForms(ctx,job):''}${codeCards(ctx,job)}${jobHistory(ctx,job)}</article>`;
}

function renderSend(ctx,state) {
  const jobs=newest(state.deliveryJobs).filter(job=>!job.channel);
  if(ui.sendJobId)jobs.sort((a,b)=>Number(b.id===ui.sendJobId)-Number(a.id===ui.sendJobId));
  return `<section class="eco-hero"><div class="eco-hero-copy"><p class="eco-eyebrow">${glyph(ctx,'truck')}Entrega de tienda o de particular</p><h1>Recoger aquí.<br>Entregar en buenas manos.</h1><p>Organiza un traslado aunque la compra se haya acordado fuera del catálogo.</p><div class="eco-actions">${go(ctx,'Ver espacio del repartidor','delivery','button button-yellow')}</div></div><div class="eco-hero-art">${furniture('parcel')}<span class="eco-illustration-label">Ilustración de ejemplo</span></div></section><div class="eco-split"><section class="eco-card"><h2>Solicitar una entrega</h2><p class="eco-muted">Usa datos ficticios. La tarifa aparecerá antes de confirmar el transporte.</p><form class="eco-form" data-eco-form="create-delivery">${field(ctx,'Qué vamos a transportar','label',{value:'Caja de ejemplo',maxLength:120})}${partyFields(ctx,'pickup','A · Quién entrega',{name:'Alex · persona ficticia',address:'Dirección de ejemplo 16, Centro Habana'})}${partyFields(ctx,'recipient','B · Quién recibe',{name:'Elena · persona ficticia',address:'Dirección de ejemplo 120, Centro Habana'})}<div class="eco-form-grid">${zoneSelect(ctx,state,'pickupZoneId','centro-habana','Zona de recogida de ejemplo')}${zoneSelect(ctx,state)}</div>${sizeSelect()}${field(ctx,'Peso total preparado · kg','weightKg',{type:'number',value:'3',min:'0.1',max:'150',step:'0.1',inputmode:'decimal'})}<div class="eco-actions"><button class="button button-yellow" type="submit">Ver tarifa y crear solicitud</button></div><p class="eco-small eco-muted">No confirma un cobro. La solicitud puede revisarse o cancelarse.</p></form></section><aside class="eco-stack"><section class="eco-card"><p class="eco-eyebrow">${glyph(ctx,'map')}Una recogida, un destino</p><h2>Cada paso queda claro.</h2><ul class="eco-item-list"><li><span>Antes de confirmar</span><strong>Tarifa en CUP</strong></li><li><span>Antes de asignar</span><strong>Capacidad compatible</strong></li><li><span>Al recoger y entregar</span><strong>Códigos distintos</strong></li><li><span>Si no puede completarse</span><strong>Incidencia y regreso</strong></li></ul><p class="eco-small eco-muted">Cobertura, precios, perfiles y tiempos son ejemplos para probar el funcionamiento.</p></section>${note(ctx,'Si el envío nace de una compra en tienda, conserva su referencia y la tarifa ya incluida. Una compra entre particulares mantiene separado el precio del artículo.','','Cada importe con su motivo')}</aside></div><section class="eco-section" id="eco-deliveries"><div class="eco-head"><div><h2>Tus entregas en esta demostración</h2><p>Tiendas, particulares y traslados independientes comparten el seguimiento.</p></div></div>${jobs.length?`<div class="eco-stack">${jobs.map(job=>customerJob(ctx,state,job)).join('')}</div>`:empty(ctx,'Tu primera entrega empieza arriba','Crea la solicitud para conocer la tarifa y pasar al espacio del repartidor.')}</section>`;
}

function resolutionForms(ctx,job) {
  return `<div class="eco-grid-two" style="margin-top:22px"><form class="eco-form" data-eco-form="reschedule" data-job-id="${h(ctx,job.id)}"><h3>Reprogramar</h3>${field(ctx,'Nueva ventana acordada','window',{placeholder:'Ejemplo: mañana de 10 a 12',maxLength:180})}<button class="button-secondary" type="submit">Registrar nueva visita</button></form><form class="eco-form" data-eco-form="request-return" data-job-id="${h(ctx,job.id)}"><h3>Regresar al origen</h3>${field(ctx,'Motivo del regreso','reason',{placeholder:'Ejemplo: receptor no disponible',maxLength:220})}<button class="button-secondary" type="submit">Solicitar regreso del paquete</button></form></div>`;
}

function offerCard(ctx,state,job,courier,eligible) {
  return `<article class="eco-card"><div class="eco-card-head"><div><p class="eco-eyebrow">${h(ctx,jobKind(job.kind))}</p><h3>${h(ctx,job.label)}</h3><p>${h(ctx,job.id)}</p></div>${tag(ctx,'offered','Oferta compatible')}</div><div class="eco-route-stops"><div class="eco-route-stop"><span>A</span><div><strong>Recogida en ${h(ctx,zoneName(state,job.pickupZoneId))}</strong><p>Ubicación aproximada antes de aceptar</p></div></div><div class="eco-route-stop"><span>B</span><div><strong>Entrega en ${h(ctx,zoneName(state,job.zoneId))}</strong><p>Dirección completa tras la asignación</p></div></div></div><dl class="eco-facts"><div><dt>Llegada estimada al origen</dt><dd>${h(ctx,eligible.etaMinutes)} min · ejemplo</dd></div><div><dt>Importe del reparto</dt><dd>${h(ctx,cash(job.payoutCents,job.currency))}</dd></div><div><dt>Carga</dt><dd>${h(ctx,job.weightKg)} kg · ${h(ctx,sizeLabel(job.size))}</dd></div><div><dt>Recorrido</dt><dd>1 recogida · 1 entrega</dd></div></dl><div class="eco-actions">${button(ctx,'Aceptar esta recogida','accept-delivery',{'job-id':job.id,'courier-id':courier.id},'button button-yellow')}</div><p class="eco-small eco-muted" style="margin-top:16px">ETA calculada con datos ficticios de zona. El paquete debe estar preparado.</p></article>`;
}

function courierJob(ctx,state,job,courier) {
  const pending=(state.offlineCourierEvents || []).find(event=>event.jobId===job.id && event.status==='pending');
  const formType=pending?null:job.status==='accepted'?'pickup':job.status==='picked_up'?'deliver':job.status==='return_requested'?'return':null;
  const offlineDelivery=formType==='deliver' && !state.online;
  const titles={pickup:['Confirmar recogida','Código que facilita el remitente','Validar código y recoger'],deliver:['Confirmar entrega','Código que facilita el receptor','Validar código y entregar'],return:['Confirmar regreso','Código que facilita el remitente','Validar regreso al origen']};
  return `<article class="eco-card eco-job"><div class="eco-card-head"><div><p class="eco-eyebrow">Tu recorrido activo · ${h(ctx,jobKind(job.kind))}</p><h3>${h(ctx,job.label)}</h3><p>${h(ctx,job.id)}</p></div>${tag(ctx,job.status)}</div>${routeFigure(ctx,job)}${steps(ctx,job)}${pending?note(ctx,'La prueba está guardada en este dispositivo. La entrega sigue pendiente hasta que se sincronice y valide.','warning','Recepción pendiente de sincronización'):''}${formType?`<section class="eco-code-handoff"><h3>${titles[formType][0]}</h3><p class="eco-small eco-muted">${formType==='pickup'?'Comprueba el paquete y su estado antes de registrarlo bajo tu responsabilidad.':formType==='deliver'?'Solicita el código cuando la persona haya recibido el paquete.':'Confirma que el paquete vuelve a estar en manos de su remitente.'}</p><form class="eco-form" data-eco-form="${offlineDelivery?'offline-delivery':formType}" data-job-id="${h(ctx,job.id)}" data-courier-id="${h(ctx,courier.id)}">${field(ctx,titles[formType][1],'code',{placeholder:'Introduce el código de prueba',maxLength:30,help:'Para recorrer ambos papeles, abre la tarjeta del remitente o receptor.'})}${offlineDelivery?'<label>Nota de la recepción de ejemplo<textarea name="note" required maxlength="500" placeholder="Describe quién recibió el paquete y lo que se comprobó."></textarea></label>':''}<div class="eco-actions"><button class="button button-yellow" type="submit" ${!state.online&&!offlineDelivery?'disabled':''}>${offlineDelivery?'Guardar prueba pendiente':titles[formType][2]}</button>${button(ctx,'Abrir tarjeta de remitente / receptor','job-codes',{'job-id':job.id},'button-secondary')}</div></form></section>`:''}${job.status==='picked_up' && !pending && state.online?`<details class="eco-details"><summary>Registrar que el receptor está ausente</summary><form class="eco-form" data-eco-form="recipient-absent" data-job-id="${h(ctx,job.id)}" data-courier-id="${h(ctx,courier.id)}"><label>Qué has comprobado<textarea name="note" required maxlength="500" placeholder="Ejemplo: se llamó al contacto de prueba y se acordó otra visita."></textarea></label><button class="button-secondary" type="submit">Guardar incidencia</button></form></details>`:''}${job.status==='recipient_absent'?`${note(ctx,'La entrega sigue pendiente. El paquete continúa contigo hasta que se confirme su entrega o regreso.','warning')}${resolutionForms(ctx,job)}`:''}${jobHistory(ctx,job)}</article>`;
}

function connectionPanel(ctx,state) {
  const events=state.offlineCourierEvents || [];
  const pending=events.filter(event=>event.status==='pending');
  const rejected=events.filter(event=>event.status==='rejected' && event.review?.status!=='accepted');
  const reviewed=events.filter(event=>event.review?.status==='accepted');
  const reviewable=rejected.filter(event=>event.rejectionCode==='PAYMENT_REQUIRED' && ['picked_up','delivered'].includes(state.deliveryJobs.find(job=>job.id===event.jobId)?.status));
  return `<section class="eco-card" style="margin:24px 0"><div class="eco-card-head"><div><h3>${state.online?'Conexión simulada activa':'Modo sin conexión simulado'}</h3><p>${pending.length?`${pending.length} prueba(s) pendiente(s) de sincronizar.`:'Puedes probar qué ocurre si falta conexión al entregar.'}</p></div>${tag(ctx,state.online?'available':'pending',state.online?'Conectado · demo':'Sin conexión · demo')}</div><div class="eco-actions">${button(ctx,state.online?'Probar sin conexión':'Restablecer conexión','toggle-online',{},'button-secondary')}${pending.length && state.online?button(ctx,'Sincronizar pruebas pendientes','sync-courier',{},'button button-yellow'):''}</div>${!state.online?`<p class="eco-small eco-muted" style="margin-top:16px">Una recepción puede guardarse como prueba pendiente. Aceptar, recoger o devolver requiere restablecer la conexión de la demo.</p>`:''}${rejected.length?note(ctx,`${rejected.length} prueba(s) conserva(n) un rechazo anterior. Revisa su evidencia y el estado del envío antes de decidir.`,'warning'):''}${reviewable.map(event=>`<details class="eco-details"><summary>Revisar recepción histórica · ${h(ctx,event.jobId)}</summary><p>La versión anterior rechazó esta prueba por el reembolso. Revisarla permite acreditar la recepción física; conserva el rechazo original y deja la remuneración pendiente de revisión económica.</p><p class="eco-small">${h(ctx,event.id)} · ${h(ctx,event.note || 'Sin nota adicional en la captura original.')}</p><form class="eco-form" data-eco-form="review-rejected-proof" data-event-id="${h(ctx,event.id)}"><label>Evidencia revisada<textarea name="note" required minlength="8" maxlength="1000" placeholder="Describe cómo se ha comprobado la recepción física."></textarea></label><button class="button-secondary" type="submit" ${!state.online?'disabled':''}>Acreditar recepción revisada</button></form></details>`).join('')}${reviewed.length?note(ctx,`${reviewed.length} recepción(es) histórica(s) acreditada(s) mediante revisión. El rechazo original permanece en el historial.`,'good'):''}</section>`;
}

function settlementReviewNotice(ctx,job) {
  if (job.settlementReview?.status==='pending') return `${note(ctx,'El servicio está completado. El pedido tiene un reembolso total confirmado o pendiente; la remuneración acordada queda retenida hasta su revisión en Finanzas.','warning','Recepción y liquidación separadas')}<div class="eco-actions">${go(ctx,'Ver revisión en Finanzas','finance')}</div>`;
  if (job.settlementReview?.status==='released') return note(ctx,job.settlementReview.note,'good','Remuneración revisada');
  return '';
}

function readyRetailOrders(state) {
  return (state.orders || []).filter(order=>order.mode==='delivery' && ['paid','partially_refunded'].includes(order.paymentStatus)).flatMap(order=>(order.sellerOrders || []).filter(sub=>sub.status==='ready' && !(state.deliveryJobs || []).some(job=>job.orderId===order.id && job.sellerId===sub.sellerId && job.status!=='cancelled')).map(sub=>({order,sub})));
}

function renderDelivery(ctx,state) {
  const couriers=state.couriers || [];
  const courier=couriers.find(person=>person.id===ui.courierId) || couriers[0];
  if(!courier)return empty(ctx,'El espacio de reparto se está preparando','Necesita los perfiles de ejemplo del motor compartido.');
  ui.courierId=courier.id;
  const active=currentJobs(state).filter(job=>job.courierId===courier.id);
  const offers=(state.deliveryJobs || []).filter(job=>job.status==='offered'&&!job.channel).map(job=>({job,eligible:ctx.sim.eligibleCouriers?.(job.id)?.find(person=>person.id===courier.id)}));
  const compatible=offers.filter(item=>item.eligible).sort((a,b)=>a.eligible.etaMinutes-b.eligible.etaMinutes);
  const ready=readyRetailOrders(state);
  const completed=(state.deliveryJobs || []).filter(job=>job.courierId===courier.id && ['delivered','returned'].includes(job.status));
  const balances=['CUP','USD'].map(currency=>ctx.sim.courierBalance(courier.id,currency));
  const settlements=(state.courierSettlements||[]).filter(item=>item.courierId===courier.id);
  return `<header class="eco-head"><div><p class="eco-eyebrow">${glyph(ctx,'truck')}Espacio del repartidor</p><h1>La próxima entrega, bien preparada.</h1><p>Acepta un recorrido compatible, confirma la recogida y acompaña el paquete hasta su destino.</p></div><label class="eco-selector">Perfil de ejemplo<select data-eco-select="courier" aria-label="Perfil de ejemplo">${couriers.map(person=>`<option value="${h(ctx,person.id)}" ${person.id===courier.id?'selected':''}>${h(ctx,person.name)} · ${h(ctx,vehicleLabel(person.vehicle))}</option>`).join('')}</select></label></header>
  <section class="eco-card eco-driver"><div><h3>${h(ctx,courier.name)} · ${h(ctx,vehicleLabel(courier.vehicle))}</h3><p>Capacidad: ${h(ctx,courier.capacityKg)} kg · Hasta tamaño ${h(ctx,sizeLabel(courier.sizeCapacity).toLowerCase())}</p><span class="eco-availability ${courier.available?'is-on':''}">${courier.available?'Disponible para ofertas':'No disponible para nuevas ofertas'}</span></div><div class="eco-actions">${button(ctx,courier.available?'Dejar de recibir ofertas':'Activar disponibilidad','toggle-courier',{'courier-id':courier.id},courier.available?'button-secondary':'button button-yellow')}</div></section>
  ${connectionPanel(ctx,state)}
  ${active.length?`<section class="eco-section" id="eco-active-delivery"><div class="eco-head"><div><h2>Tu entrega en curso</h2><p>La recogida y la recepción tienen comprobaciones diferentes.</p></div></div><div class="eco-stack">${active.map(job=>courierJob(ctx,state,job,courier)).join('')}</div></section>`:''}
  <section class="eco-section"><div class="eco-head"><div><h2>Ofertas para este perfil</h2><p>Ordenadas por llegada estimada al origen. Una asignación activa por repartidor.</p></div><span class="eco-tag">${compatible.length} compatibles</span></div>${compatible.length?`<div class="eco-grid-two">${compatible.map(({job,eligible})=>offerCard(ctx,state,job,courier,eligible)).join('')}</div>`:active.length?note(ctx,'Termina el recorrido que ya aceptaste antes de recibir otro.'):empty(ctx,courier.available?'No hay ofertas compatibles ahora':'Activa tu disponibilidad para recibir ofertas',courier.available?'Prueba otro vehículo si el paquete supera su capacidad, o crea una entrega nueva.':'La disponibilidad puede cambiar sin borrar el historial.',go(ctx,'Solicitar una entrega','send'))}
  ${offers.some(item=>!item.eligible)&&!active.length?`<details class="eco-details"><summary>Ver ${offers.filter(item=>!item.eligible).length} ofertas incompatibles</summary><ul class="eco-item-list">${offers.filter(item=>!item.eligible).map(({job})=>`<li><span>${h(ctx,job.label)}<small>${h(ctx,job.weightKg)} kg · ${h(ctx,sizeLabel(job.size))} · ${h(ctx,zoneName(state,job.zoneId))}</small></span><strong>Revisa disponibilidad, capacidad y cobertura.</strong></li>`).join('')}</ul></details>`:''}</section>
  <section class="eco-section"><div class="eco-head"><div><h2>Tu saldo de reparto</h2><p>Cada moneda conserva su saldo. Los servicios con devolución total del pedido necesitan revisión económica antes de liquidarse.</p></div></div><div class="eco-grid-two">${balances.map(balance=>`<article class="eco-card"><p class="eco-eyebrow">${balance.currency==='USD'?'Servicios de reparto en USD':'Servicios de reparto en CUP'} · ${h(ctx,balance.currency)}</p><h3>${h(ctx,cash(balance.eligibleCents,balance.currency))}</h3><p class="eco-small">Disponible para liquidar · Importes ficticios</p><p class="eco-small eco-muted">Retenido para revisión: ${h(ctx,cash(balance.heldCents || 0,balance.currency))}</p><p class="eco-small eco-muted">Ya liquidado: ${h(ctx,cash(balance.settledCents,balance.currency))}</p>${balance.eligibleCents>0?button(ctx,`Simular liquidación en ${balance.currency}`,'settle-courier',{'courier-id':courier.id,currency:balance.currency},'button-secondary',!state.online):''}</article>`).join('')}</div>${settlements.length?`<div class="eco-note eco-note-good"><div><strong>Liquidaciones registradas en esta demo</strong><ul>${newest(settlements).slice(0,4).map(item=>`<li>${h(ctx,item.id)} · ${h(ctx,cash(item.amountCents,item.currency))}</li>`).join('')}</ul></div></div>`:''}</section>
  ${completed.length?`<section class="eco-section"><div class="eco-head"><div><h2>Recorridos completados</h2><p>Recogida, recepción y remuneración conservan su referencia.</p></div></div><div class="eco-grid-two">${newest(completed).map(job=>`<article class="eco-card"><div class="eco-card-head"><div><h3>${h(ctx,job.label)}</h3><p>${h(ctx,job.id)}</p></div>${tag(ctx,job.status)}</div><p><strong>${h(ctx,cash(job.payoutCents,job.currency))}</strong> · Reparto de ejemplo.</p><p class="eco-small eco-muted">${job.settledAt?'Liquidación registrada en la simulación.':job.settlementReview?.status==='pending'?'Retenido para revisión económica.':'Pendiente de liquidación.'}</p>${settlementReviewNotice(ctx,job)}${jobHistory(ctx,job)}</article>`).join('')}</div></section>`:''}
  <details class="eco-details"><summary>Gestión de la demo · Pedidos de tiendas listos para recoger</summary><p>En la plataforma, cada comercio crea la oferta cuando ha preparado el paquete. La entrega ya está incluida en el pedido.</p>${ready.length?`<div class="eco-grid-two">${ready.map(({order,sub})=>`<article class="eco-card"><h3>${h(ctx,order.number||order.id)}</h3><p>${h(ctx,state.sellers?.find(seller=>seller.id===sub.sellerId)?.name||sub.sellerId)} · ${h(ctx,order.zoneLabel)}</p>${button(ctx,'Crear oferta de reparto','retail-delivery',{'order-id':order.id,'seller-id':sub.sellerId},'button button-yellow')}</article>`).join('')}</div>`:'<p>No hay paquetes preparados sin una oferta de reparto.</p>'}<div class="eco-actions">${go(ctx,'Ver preparación en almacén','operations')}</div></details>
  <section class="eco-card eco-section"><h2>¿Quieres registrar otro perfil?</h2><p>Prueba la solicitud, la revisión del equipo y la activación de disponibilidad.</p><button class="button button-secondary" data-view="join">Solicitar ser repartidor</button></section>${note(ctx,'Perfiles, capacidad, zonas y tiempos son ficticios. Las ofertas muestran zonas aproximadas; el repartidor asignado recibe los datos del recorrido.','','Cómo se decide una oferta')}`;
}

function renderSolidarity(ctx,state) {
  const campaigns=state.solidarityCampaigns || [];
  const contributions=state.solidarityContributions || [];
  const applications=state.solidarityApplications || [];
  const total=contributions.reduce((sum,item)=>sum+(item.amountCents || 0),0);
  const applied=contributions.reduce((sum,item)=>sum+(item.appliedCents || 0),0);
  return `<section class="eco-hero"><div class="eco-hero-copy"><p class="eco-eyebrow">${glyph(ctx,'heart')}amaCuba Solidaria</p><h1>Ayudar con un destino claro.</h1><p>Elige una cesta, conoce su coste y sigue la asignación a una persona de ejemplo.</p></div><div class="eco-hero-art"><div class="eco-hero-mini">${glyph(ctx,'heart',32)}<strong>Una aportación.<br>Una finalidad visible.</strong><p>Productos, traslado y coordinación se desglosan. La ayuda conserva su propia cuenta.</p></div></div></section>${note(ctx,'Esta demostración registra aportaciones ficticias y su asignación. No recauda dinero, acredita beneficiarios ni confirma la entrega física de una cesta.','','El alcance de esta prueba')}<div class="eco-stats">${stat(ctx,'Aportaciones simuladas',cash(total,'USD'),'Fondo solidario identificado')}${stat(ctx,'Asignado a beneficiarios',cash(applied,'USD'),'No equivale a entrega física')}${stat(ctx,'Pendiente de asignar',cash(total-applied,'USD'),'No es ingreso comercial')}</div><div class="eco-grid-two">${campaigns.map(campaign=>`<section class="eco-card"><div class="eco-campaign-visual"><div style="width:150px;max-width:100%">${furniture('parcel')}</div><div><h3>${h(ctx,campaign.title)}</h3><p>Ilustración orientativa de la cesta</p></div></div><p>${h(ctx,campaign.description)}</p><dl class="eco-summary"><div><dt>Productos</dt><dd>${h(ctx,cash(campaign.costs?.goodsCents,campaign.currency))}</dd></div><div><dt>Entrega prevista</dt><dd>${h(ctx,cash(campaign.costs?.deliveryCents,campaign.currency))}</dd></div><div><dt>Coordinación</dt><dd>${h(ctx,cash(campaign.costs?.coordinationCents,campaign.currency))}</dd></div><div class="eco-summary-total"><dt>Una cesta de ejemplo</dt><dd>${h(ctx,cash(campaign.costs?.totalCents,campaign.currency))}</dd></div></dl><form class="eco-form" data-eco-form="contribute" data-campaign-id="${h(ctx,campaign.id)}">${field(ctx,'Nombre del aportante de ejemplo','donorName',{value:'Familia de ejemplo',maxLength:100})}${field(ctx,'Número de cestas','basketCount',{type:'number',value:'1',min:'1',max:'100',step:'1'})}<button class="button button-yellow" type="submit">Registrar aportación simulada</button><p class="eco-small eco-muted">No se realiza ningún cargo.</p></form></section>`).join('')}<aside class="eco-card"><h2>Así se sigue la ayuda</h2><ol class="eco-item-list"><li><span><strong>1. Se registra la aportación</strong><small>Importe, cesta y coste previstos.</small></span></li><li><span><strong>2. Se asigna un destino</strong><small>Beneficiario ficticio y motivo.</small></span></li><li><span><strong>3. Se prepara la operación real</strong><small>Validación, existencias, entrega y evidencia requieren el desarrollo posterior.</small></span></li></ol><p class="eco-small eco-muted">El fondo solidario se presenta separado de ventas, comisiones y saldos de repartidores. Los costes previstos de la cesta no prueban que ya se hayan pagado.</p></aside></div><section class="eco-section"><div class="eco-head"><div><h2>Aportaciones y destino</h2><p>Una asignación se registra una vez y conserva la referencia de su aportación.</p></div></div>${contributions.length?`<div class="eco-grid-two">${newest(contributions).map(item=>{const application=applications.find(entry=>entry.contributionId===item.id);return `<article class="eco-card"><div class="eco-card-head"><div><h3>${h(ctx,item.donorName)}</h3><p>${h(ctx,item.id)} · ${h(ctx,item.basketCount)} ${item.basketCount===1?'cesta':'cestas'}</p></div>${tag(ctx,application?'applied':item.status,application?'Destino asignado':'Pendiente de asignación')}</div><p><strong>${h(ctx,cash(item.amountCents,item.currency))}</strong> · Aportación simulada.</p>${application?`<div class="eco-note eco-note-good"><div><strong>Para ${h(ctx,application.beneficiaryName)}</strong><p>${h(ctx,application.note || 'Asignación registrada.')}</p></div></div><p class="eco-small eco-muted">Estado: asignación. Entrega física todavía no acreditada.</p>`:`<form class="eco-form" data-eco-form="apply-solidarity" data-contribution-id="${h(ctx,item.id)}">${field(ctx,'Beneficiario de ejemplo','beneficiaryName',{placeholder:'Familia de ejemplo · Centro Habana',maxLength:120})}<label>Motivo y destino de la ayuda<textarea name="note" required maxlength="500" placeholder="Datos ficticios. Explica a qué necesidad responde esta asignación."></textarea></label><button class="button-secondary" type="submit">Asignar esta aportación</button></form>`}</article>`;}).join('')}</div>`:empty(ctx,'La primera aportación tendrá su propia referencia','Elige una cesta para probar la asignación sin realizar cargos.')}</section>`;
}

function renderModel(ctx) {
  const cards=[['store','Tiendas y amaCuba','Compras con vendedor, contenido, total y seguimiento visibles.','Margen de tienda propia y comisión de terceros.','shop','Explorar compras'],['user','Entre particulares','Anuncios de una unidad, acuerdo declarado y entrega en mano o con reparto.','Publicación de ejemplo; opciones de promoción por validar.','secondhand','Ver particulares'],['truck','Entregas cercanas','Recogida y entrega para tiendas, particulares o envíos independientes.','Tarifa de transporte con coste del repartidor separado.','send','Pedir una entrega'],['heart','Compra familiar','Quien paga y quien recibe pueden ser personas diferentes.','Valor dentro de la compra; no necesita una suscripción obligatoria.','shop','Probar una compra'],['building','Para empresas','Cotización con cantidades, destino y aceptación antes del pedido.','Venta por volumen, con sus costes y condiciones visibles.','b2b','Ver empresas'],['shield','amaCuba Solidaria','Aportaciones con coste y asignación identificados.','Fondos separados de los ingresos del comercio.','solidarity','Ver Solidaria']];
  return `<header class="eco-head"><div><p class="eco-eyebrow">${glyph(ctx,'chart')}La visión de KubaMarket</p><h1>Un lugar para comprar, vender y acercar.</h1><p>La confianza se construye conectando el artículo, la persona responsable y la entrega.</p></div></header><section class="eco-business-map"><header><img src="./assets/logo-kubamarket-negative.png" alt="KubaMarket" width="882" height="186"><p>Una experiencia común. Cada actividad con sus cuentas claras.</p></header><div class="eco-model-cells">${cards.map(([icon,title,text,revenue])=>`<article class="eco-model-cell">${glyph(ctx,icon,30)}<h3>${title}</h3><p>${text}</p><p class="eco-model-revenue">${revenue}</p></article>`).join('')}</div></section><section class="eco-section"><div class="eco-head"><div><h2>Recorre el funcionamiento</h2><p>Las acciones de una vista actualizan las demás en esta demostración.</p></div></div><div class="eco-grid">${cards.map(([icon,title,text,revenue,target,action])=>`<article class="eco-card"><p class="eco-eyebrow">${glyph(ctx,icon)}${title}</p><p>${text}</p><div class="eco-actions">${go(ctx,action,target)}</div></article>`).join('')}</div></section><section class="eco-section"><div class="eco-head"><div><h2>Construir por fases</h2><p>La expansión debe seguir lo que podamos demostrar con clientes y operaciones reales.</p></div></div><ol class="eco-phase-list"><li><h3>Probar la compra y la entrega</h3><p>Una zona confirmada de La Habana, un surtido controlado y responsables claros. Medir disponibilidad, cumplimiento, incidencias y coste de cada pedido.</p><p><strong>Para avanzar:</strong> demostrar que las familias reciben lo prometido y que la operación puede sostenerse.</p></li><li><h3>Abrir el mercado local</h3><p>Incorporar tiendas y anuncios particulares con reglas de admisión, descripción, reserva, custodia y atención. Probar vehículos según cada carga.</p><p><strong>Para avanzar:</strong> comprobar demanda repetida, entregas resueltas y responsabilidades entendidas.</p></li><li><h3>Ampliar donde funciona</h3><p>Extender zonas, surtido y compras de empresas donde haya capacidad real. Diseñar la operación solidaria y sus controles por separado.</p><p><strong>Para avanzar:</strong> contar con evidencia de coste, calidad y capacidad; evitar crecer sobre promesas no comprobadas.</p></li></ol></section>${note(ctx,'Pagos reales, identidad, contratos, seguros, validaciones y proveedores necesitan acuerdos y desarrollo. Esta maqueta demuestra decisiones y estados locales; no acredita una operación comercial en Cuba.','','De la simulación a la plataforma')}`;
}

export function renderEcosystem(view,ctx) {
  const renderers={secondhand:renderSecondhand,sell:renderSell,send:renderSend,delivery:renderDelivery,solidarity:renderSolidarity,model:renderModel};
  const render=renderers[view];
  if(!render)return '';
  const channel=view==='delivery'?(ctx.channelSlot?.('driver')||'')+'<h2>Simulación de reparto · solo este navegador</h2>':'';
  return `<div class="eco-view" data-eco-view="${h(ctx,view)}">${channel}${render(ctx,stateOf(ctx.sim))}</div>`;
}

function decimalToCents(value) {
  const text=String(value ?? '').trim().replace(',','.');
  if(!/^\d+(?:\.\d{1,2})?$/.test(text))return null;
  const [whole,decimal='']=text.split('.');
  const result=Number(whole)*100+Number(decimal.padEnd(2,'0'));
  return Number.isSafeInteger(result)?result:null;
}
function resultNotice(ctx,result,message) {
  if(!result?.ok){ctx.notify(result?.error?.message || 'No se pudo completar este paso. Revisa los datos.','error');return null;}
  if(message)ctx.notify(message,'success');
  ctx.reRender();
  return result.data;
}
function readParty(form,prefix) {
  const data=new FormData(form);
  return {name:String(data.get(`${prefix}Name`) || '').trim(),phone:String(data.get(`${prefix}Phone`) || '').trim(),address:String(data.get(`${prefix}Address`) || '').trim()};
}
function submitKey(form,prefix) {if(!form.dataset.ecoIntent)form.dataset.ecoIntent=intent(prefix);return form.dataset.ecoIntent;}

export function listingModal(ctx,id) {
  const state=stateOf(ctx.sim);
  const listing=ctx.sim.getListing?.(id) || state.listings?.find(item=>item.id===id);
  if(!listing)return;
  ctx.modal({title:listing.title,body:`<div class="eco-modal"><div class="eco-listing-art">${listingArt(listing)}<span class="eco-illustration-label">Ilustración · no es una fotografía del artículo</span></div><div class="eco-tags">${tag(ctx,listing.status)}<span class="eco-tag">Particular · 1 unidad</span></div><h3 style="margin-top:20px">${h(ctx,cash(listing.priceCents,listing.currency))}</h3><p>${h(ctx,listing.description)}</p><p class="eco-muted">${h(ctx,listing.sellerName)} · ${h(ctx,zoneName(state,listing.zoneId))} · ${h(ctx,listing.weightKg)} kg.</p>${note(ctx,'Esta maqueta registra un acuerdo que las partes declaran haber alcanzado. No envía mensajes, cobra el artículo ni activa protección de compra. El transporte, si se solicita, tendrá su propia tarifa.','','Acuerdo entre particulares')}${listing.status==='available'?`<form class="eco-form" data-eco-form="reserve-listing" data-listing-id="${h(ctx,listing.id)}">${field(ctx,'Quién acuerda la compra','buyerName',{value:'Alex · comprador de ejemplo',maxLength:120})}${zoneSelect(ctx,state,'recipientZoneId',listing.zoneId,'Zona donde recibirá el artículo')}${partyFields(ctx,'recipient','Quién recibe el artículo',{name:'Elena · persona ficticia',address:'Dirección de ejemplo 120, Centro Habana'})}<label class="eco-check"><input name="agreementDeclared" type="checkbox" required><span>En esta simulación, ambas partes han acordado el artículo, su estado y el precio. El pago se resuelve entre ellas.</span></label><button class="button button-yellow" type="submit">Registrar acuerdo y reservar</button></form>`:`<p class="eco-small eco-muted">${listing.status==='sold'?'Este artículo ya se ha entregado y no puede reservarse de nuevo.':'Este artículo conserva una reserva activa.'}</p>`}</div>`});
}

function cancellationModal(ctx,type,id) {
  ctx.modal({title:type==='deal'?'Cancelar el acuerdo':'Cancelar el envío',body:`<div class="eco-modal"><p>La operación conservará su historial. Un paquete ya recogido requiere registrar su entrega o regreso.</p><form class="eco-form" data-eco-form="${type==='deal'?'cancel-deal':'cancel-job'}" data-${type==='deal'?'deal':'job'}-id="${h(ctx,id)}">${field(ctx,'Motivo de la cancelación','reason',{maxLength:300,placeholder:'Explica el motivo de ejemplo'})}<button class="button-secondary" type="submit">Confirmar cancelación</button></form></div>`});
}

export function mountEcosystem(view,ctx) {
  const root=document.querySelector(`[data-eco-view="${view}"]`);
  if(!root)return ()=>{};
  const modalRoot=document.querySelector('#modal-root');
  const roots=[root,modalRoot].filter(Boolean);
  const busy=new WeakSet();
  const run=async(element,callback)=>{
    if(busy.has(element))return;
    busy.add(element);
    const buttons=element.tagName==='FORM'?[...element.querySelectorAll('button[type="submit"]')]:[element];
    buttons.forEach(item=>item.disabled=true);
    try{await callback();}catch(error){ctx.notify(error?.message || 'No se pudo completar el paso. Inténtalo otra vez.','error');}
    finally{busy.delete(element);buttons.forEach(item=>{if(item.isConnected)item.disabled=false;});}
  };
  const click=event=>{
    const element=event.target.closest('[data-eco-action]');
    if(!element || element.disabled || !roots.some(container=>container.contains(element)))return;
    event.preventDefault();
    const action=element.dataset.ecoAction;
    const d=element.dataset;
    if(action==='go'){ctx.changeView(d.target);return;}
    if(action==='clear-listings'){ui.search='';ui.availability='all';ctx.reRender();return;}
    if(action==='listing-detail'){listingModal(ctx,d.listingId);return;}
    if(action==='show-job'){ui.sendJobId=d.jobId;ctx.changeView('send');queueMicrotask(()=>document.getElementById(`eco-job-${d.jobId}`)?.scrollIntoView({block:'start',behavior:'smooth'}));return;}
    if(action==='cancel-deal-dialog'){cancellationModal(ctx,'deal',d.dealId);return;}
    if(action==='cancel-job-dialog'){cancellationModal(ctx,'job',d.jobId);return;}
    if(action==='handover-dialog'){
      ctx.modal({title:'Confirmar una entrega en mano',body:`<div class="eco-modal"><p>Este paso registra que las partes han completado la entrega. No acredita un pago del artículo.</p><form class="eco-form" data-eco-form="handover" data-deal-id="${h(ctx,d.dealId)}"><label class="eco-check"><input type="checkbox" name="agreementConfirmed" required><span>En el ejemplo, el comprador ha recibido y revisado el artículo y ambas partes confirman el acuerdo.</span></label><button class="button button-yellow" type="submit">Confirmar entrega en mano</button></form></div>`});return;
    }
    if(action==='job-codes'){
      const job=ctx.sim.getDeliveryJob(d.jobId);
      if(job)ctx.modal({title:'Tarjeta del remitente y receptor · demo',body:`<div class="eco-modal"><p>Estás viendo otro papel dentro de la simulación. En el producto real cada código debe compartirse con la persona correspondiente.</p><div class="eco-code-handoff"><h3>Remitente · recogida</h3><p>Solo al entregar el paquete al repartidor.</p><strong class="eco-code">${h(ctx,job.pickupCode)}</strong></div><div class="eco-code-handoff"><h3>Receptor · entrega</h3><p>Solo después de recibir el paquete.</p><strong class="eco-code">${h(ctx,job.deliveryCode)}</strong></div>${job.status==='return_requested'?`<div class="eco-code-handoff"><h3>Remitente · regreso</h3><strong class="eco-code">${h(ctx,job.returnCode)}</strong></div>`:''}</div>`});return;
    }
    run(element,async()=>{
      if(action==='settle-courier'){
        resultNotice(ctx,ctx.sim.settleCourier(d.courierId,{currency:d.currency,idempotencyKey:intent('courier-settle')}),'Liquidación simulada registrada. El saldo pendiente se actualiza sin mezclar monedas.');
      }else if(action==='toggle-courier'){
        const courier=stateOf(ctx.sim).couriers.find(person=>person.id===d.courierId);
        resultNotice(ctx,ctx.sim.setCourierAvailability(d.courierId,!courier.available),courier.available?'Perfil fuera de nuevas ofertas.':'Perfil disponible para nuevas ofertas.');
      }else if(action==='listing-delivery'){
        const result=ctx.sim.createListingDelivery(d.dealId,{idempotencyKey:intent('listing-delivery')});
        const job=resultNotice(ctx,result,'Solicitud de transporte creada. Revisa su tarifa de ejemplo.');
        if(result.ok){ui.sendJobId=job?.id || job?.deliveryJobId;ctx.changeView('send');queueMicrotask(()=>document.getElementById(`eco-job-${ui.sendJobId}`)?.scrollIntoView({block:'start',behavior:'smooth'}));}
      }else if(action==='pay-transport' || action==='decline-transport'){
        const result=ctx.sim.payTransport(d.jobId,{outcome:action==='decline-transport'?'declined':'success',idempotencyKey:intent('transport')});
        resultNotice(ctx,result,action==='decline-transport'?'Confirmación rechazada en el ejemplo. El envío sigue pendiente.':'Transporte confirmado en la demo. Ya puede recibir una asignación.');
      }else if(action==='accept-delivery'){
        const accepted=resultNotice(ctx,ctx.sim.acceptDelivery(d.jobId,d.courierId,{idempotencyKey:intent('accept-delivery')}),'Recogida asignada. Confirma el paquete con el remitente.');if(accepted)queueMicrotask(()=>document.getElementById('eco-active-delivery')?.scrollIntoView({block:'start',behavior:'smooth'}));
      }else if(action==='retail-delivery'){
        resultNotice(ctx,ctx.sim.createRetailDelivery(d.orderId,d.sellerId,{idempotencyKey:intent('retail-delivery')}),'Oferta de reparto creada. El transporte sigue incluido en el pedido.');
      }else if(action==='relist-return'){
        resultNotice(ctx,ctx.sim.relistReturnedListing(d.dealId,{idempotencyKey:intent('relist-return')}),'Regreso cerrado. La unidad está disponible de nuevo.');
      }else if(action==='toggle-online'){
        const online=stateOf(ctx.sim).online;
        resultNotice(ctx,ctx.sim.setOnline(!online),online?'Modo sin conexión simulado.':'Conexión simulada restablecida.');
      }else if(action==='sync-courier'){
        const result=ctx.sim.syncCourierDeliveries();
        if(result?.ok){const accepted=result.data?.accepted?.length || 0;const rejected=result.data?.rejected?.length || 0;resultNotice(ctx,result,`${accepted} prueba(s) aceptada(s), ${rejected} rechazada(s). Revisa el estado de cada envío.`);}
        else resultNotice(ctx,result);
      }
    });
  };
  const change=event=>{
    const element=event.target.closest('[data-eco-select]');
    if(!element || !root.contains(element))return;
    if(element.dataset.ecoSelect==='courier'){ui.courierId=element.value;ctx.reRender();}
  };
  const submit=event=>{
    const form=event.target.closest('[data-eco-form]');
    if(!form || !roots.some(container=>container.contains(form)))return;
    event.preventDefault();
    if(!form.reportValidity())return;
    const type=form.dataset.ecoForm;
    const data=new FormData(form);
    const value=name=>String(data.get(name) || '').trim();
    if(type==='filter-listings'){ui.search=value('search');ui.availability=value('availability');ctx.reRender();return;}
    run(form,async()=>{
      let result,message='Cambio registrado en la simulación.',close=false;
      if(type==='publish-listing'){
        const amount=decimalToCents(value('price'));
        if(amount===null || amount<=0){ctx.notify('Introduce un precio en CUP con un máximo de dos decimales.','error');return;}
        const pickup=readParty(form,'pickup');
        result=ctx.sim.publishListing({title:value('title'),description:value('description'),sellerName:pickup.name,priceCents:amount,zoneId:value('zoneId'),pickup,weightKg:Number(value('weightKg')),size:value('size'),idempotencyKey:submitKey(form,'publish')});
        message='Anuncio publicado en esta demostración.';
      }else if(type==='reserve-listing'){
        result=ctx.sim.reserveListing(form.dataset.listingId,{buyerName:value('buyerName'),recipient:readParty(form,'recipient'),recipientZoneId:value('recipientZoneId'),agreementDeclared:data.get('agreementDeclared')==='on',idempotencyKey:submitKey(form,'reserve')});
        message='Acuerdo registrado. El artículo queda reservado, sin cobrarlo.';close=true;
      }else if(type==='create-delivery'){
        result=ctx.sim.createDelivery({label:value('label'),pickup:readParty(form,'pickup'),recipient:readParty(form,'recipient'),zoneId:value('zoneId'),pickupZoneId:value('pickupZoneId'),weightKg:Number(value('weightKg')),size:value('size'),idempotencyKey:submitKey(form,'delivery')});
        message='Solicitud creada. Revisa la tarifa antes de confirmar el transporte.';
      }else if(type==='pickup'){
        result=ctx.sim.confirmPickup(form.dataset.jobId,{courierId:form.dataset.courierId,code:value('code'),idempotencyKey:submitKey(form,'pickup')});
        message='Recogida confirmada. El paquete está bajo la responsabilidad del repartidor.';
      }else if(type==='deliver'){
        result=ctx.sim.confirmDelivery(form.dataset.jobId,{courierId:form.dataset.courierId,code:value('code'),idempotencyKey:submitKey(form,'deliver')});
        message='Entrega confirmada con el código del receptor en la simulación.';
      }else if(type==='return'){
        result=ctx.sim.confirmReturn(form.dataset.jobId,{courierId:form.dataset.courierId,code:value('code'),idempotencyKey:submitKey(form,'return')});
        message='Regreso al origen confirmado. El historial queda conservado.';
      }else if(type==='offline-delivery'){
        result=ctx.sim.captureCourierDeliveryOffline(form.dataset.jobId,{courierId:form.dataset.courierId,code:value('code'),note:value('note'),idempotencyKey:submitKey(form,'offline-delivery')});
        message='Prueba guardada en este dispositivo. La entrega sigue pendiente de sincronización.';
      }else if(type==='review-rejected-proof'){
        result=ctx.sim.reviewRejectedCourierProof(form.dataset.eventId,{note:value('note'),idempotencyKey:submitKey(form,'review-proof')});
        message='Recepción acreditada mediante revisión. El rechazo original se conserva; revisa la remuneración en Finanzas.';
      }else if(type==='recipient-absent'){
        result=ctx.sim.reportRecipientAbsent(form.dataset.jobId,{courierId:form.dataset.courierId,note:value('note')});
        message='Incidencia registrada. Puedes reprogramar o solicitar el regreso.';
      }else if(type==='reschedule'){
        result=ctx.sim.rescheduleDelivery(form.dataset.jobId,{window:value('window')});
        message='Nueva ventana registrada. La entrega sigue pendiente.';
      }else if(type==='request-return'){
        result=ctx.sim.requestReturn(form.dataset.jobId,{reason:value('reason')});
        message='Regreso solicitado. Todavía debe confirmarse la recepción en el origen.';
      }else if(type==='cancel-job'){
        result=ctx.sim.cancelDelivery(form.dataset.jobId,{reason:value('reason')});
        message='Envío cancelado. Revisa el estado del transporte y su historial.';close=true;
      }else if(type==='cancel-deal'){
        result=ctx.sim.cancelListingReservation(form.dataset.dealId,{reason:value('reason')});
        message='Acuerdo cancelado según el estado del artículo.';close=true;
      }else if(type==='handover'){
        result=ctx.sim.confirmListingHandover(form.dataset.dealId,{agreementConfirmed:data.get('agreementConfirmed')==='on',idempotencyKey:submitKey(form,'handover')});
        message='Entrega en mano confirmada. El artículo ya figura como vendido.';close=true;
      }else if(type==='contribute'){
        result=ctx.sim.contributeSolidarity(form.dataset.campaignId,{donorName:value('donorName'),basketCount:Number(value('basketCount')),idempotencyKey:submitKey(form,'solidarity')});
        message='Aportación ficticia registrada en el fondo solidario.';
      }else if(type==='apply-solidarity'){
        result=ctx.sim.applySolidarity(form.dataset.contributionId,{beneficiaryName:value('beneficiaryName'),note:value('note'),idempotencyKey:submitKey(form,'apply-solidarity')});
        message='Destino de la ayuda registrado. La entrega física aún no está acreditada.';
      }else{return;}
      const response=resultNotice(ctx,result,message);
      if(result?.ok){
        if(close)ctx.closeModal();
        if(type==='create-delivery'){
          ui.sendJobId=response?.id;
          queueMicrotask(()=>document.getElementById(`eco-job-${response?.id}`)?.scrollIntoView({block:'start',behavior:'smooth'}));
        }
        if(type==='publish-listing')ctx.changeView('secondhand');
      }
    });
  };
  roots.forEach(container=>{container.addEventListener('click',click);container.addEventListener('submit',submit);});
  root.addEventListener('change',change);
  return ()=>{roots.forEach(container=>{container.removeEventListener('click',click);container.removeEventListener('submit',submit);});root.removeEventListener('change',change);};
}
