/** Family and solidarity workflows. Local examples only; no external identity, money or messaging. */
import { PlatformSimulation } from './ecosystem.js';
import { coherent } from './descubrir.js';
import { validateShoppingContext } from './shopping-context.js';

const copy = value => JSON.parse(JSON.stringify(value));
const clean = (value, max = 500) => String(value ?? '').trim().slice(0,max);
const requireValue = (ok,code,message) => { if (!ok) { const error = new Error(message); error.code = code; throw error; } };
const sum = (rows, pick) => rows.reduce((n,row)=>n+pick(row),0);
const solidarityProjection = (fulfillment, job) => {
 if(!fulfillment)return {deliveryStatus:'not_evidenced'};
 if(fulfillment.status==='closed')return {status:'closed',deliveryStatus:'closed_demo'};
 const stages={
  awaiting_payment:['prepared','prepared_demo'],offered:['offered','offered_demo'],accepted:['accepted','accepted_demo'],
  picked_up:['in_transit','in_transit_demo'],recipient_absent:['in_transit','recipient_absent_demo'],
  return_requested:['in_transit','return_requested_demo'],returned:['returned','returned_demo'],
  delivered:['delivered','received_demo'],cancelled:['prepared','prepared_demo']
 };
 const stage=job?stages[job.status]:['prepared','prepared_demo'];
 requireValue(stage,'INVALID_SOLIDARITY_STATUS','El estado del envío solidario no tiene una proyección válida.');
 return {status:stage[0],deliveryStatus:stage[1]};
};

export const AUDIT_GATES = Object.freeze([
 {id:'legal',priority:'P0',area:'Contratos y privacidad',owner:'Dirección + asesoría',finding:'Términos y privacidad del staging contienen Lorem ipsum.',closure:'Textos aplicables a las entidades, países, datos, contratación y devoluciones; revisión y despliegue acreditados.',source:'https://staging.amacuba.shop/policy/terms'},
 {id:'payment',priority:'P0',area:'Ruta de cobro y liquidación',owner:'Finanzas + tecnología',finding:'No se ha acreditado el recorrido completo de un pago y su liquidación real.',closure:'Entidad, proveedor y países habilitados; cobro, rechazo, devolución y conciliación verificados. Resolver semanal frente a cada 15 días.',source:'https://staging.amacuba.shop/content/faq'},
 {id:'coverage',priority:'P0',area:'Cobertura y precio final',owner:'Operaciones + producto',finding:'Carrito observado: envío 0 USD y aviso de destino sin cobertura.',closure:'Destino servido confirmado por zona; sin total definitivo ni pago cuando no existe una entrega disponible.',source:'https://staging.amacuba.shop/explore/cart'},
 {id:'stock',priority:'P0',area:'Existencias y contenido',owner:'Compras + almacén',finding:'Catálogo visible; contenido exacto y stock físico no auditados.',closure:'Ficha con cantidades, variante, ubicación y reservas; prueba de última unidad y trazabilidad física.',source:'https://staging.amacuba.shop/products'},
 {id:'release',priority:'P0',area:'Versión real y aceptación',owner:'Responsable técnico',finding:'La aprobación comunicada de PR no acredita qué versión está desplegada.',closure:'Repositorio → PR → commit → CI → versión desplegada → prueba de aceptación; acceso para revisar Odoo y última milla.',source:''},
 {id:'refunds',priority:'P0',area:'Incidencias y devoluciones',owner:'Atención + finanzas',finding:'La auditoría reprodujo en la maqueta un cierre indebido de incidencias al devolver dinero.',closure:'Reembolso separado del caso y del retorno físico; trasladar y verificar la regla en el sistema real.',source:''},
 {id:'courier',priority:'P1',area:'Repartidores y custodia',owner:'Operaciones Cuba',finding:'La maqueta representa perfiles, capacidad y códigos; no acredita una red contratada.',closure:'Admisión, zonas, turnos, cargas, reintentos, retorno, responsabilidad y remuneración medidos.',source:''},
 {id:'economics',priority:'P1',area:'Precio, margen y capacidad',owner:'Dirección + finanzas',finding:'Conviven planes 5/3/1 %, escenarios históricos y una hipótesis de comisión del 10 %.',closure:'Una política por servicio, moneda y unidad de coste; contribución tras captación y caja de 13 semanas.',source:'https://staging.amacuba.shop/sell-with-us'},
 {id:'continuity',priority:'P1',area:'Conectividad y recuperación',owner:'Tecnología + QA',finding:'Los flujos offline de la maqueta son estados de laboratorio.',closure:'Pruebas de pérdida de red, duplicación, reconexión, restauración y permisos en dispositivos reales.',source:''},
 {id:'training',priority:'P1',area:'Equipo y materiales',owner:'Producto + operaciones',finding:'Existen vídeos de 2:22 y 11:00; el de formación corresponde al alcance anterior.',closure:'Guiones, formación y responsables actualizados para mercado local, particulares, reparto y Solidaria.',source:''}
]);

export class FoundationSimulation extends PlatformSimulation {
 constructor(options={}) {
  super(options);
  let upgraded=this._foundationStatusesMigrated===true;
  if (!this._state.foundationVersion) {
   Object.assign(this._state,this._foundationInitial());
   upgraded=true;
  }
  if(upgraded){
   this._syncSolidarityStates(this._state);
   this._validateState(this._state);
   try { this._persist(); } catch { this._state.storageWarning='Los estados actualizados están en memoria; no se aceptarán cambios si no pueden guardarse.'; }
  }
  this._foundationStatusesMigrated=false;
 }
 _initialState(){ return {...super._initialState(),...this._foundationInitial()}; }
 _foundationInitial(){return {foundationVersion:1,familyRequests:[],courierApplications:[],solidarityFulfillments:[],solidarityStock:{onHand:20,reserved:0,quarantine:0},launchTasks:AUDIT_GATES.map(g=>({id:g.id,status:'todo',owner:g.owner,note:'',updatedAt:null}))};}
 _migrateCommerceState(state){
  const migrated=super._migrateCommerceState(state);
  this._foundationStatusesMigrated=this._syncSolidarityStates(migrated);
  return migrated;
 }
 _syncSolidarityStates(state){
  if(!state?.foundationVersion||!Array.isArray(state.solidarityApplications)||!Array.isArray(state.solidarityFulfillments)||!Array.isArray(state.deliveryJobs))return false;
  let changed=false;
  const jobs=new Map(state.deliveryJobs.map(job=>[job.id,job]));
  const preparations=new Map(state.solidarityFulfillments.map(f=>[f.applicationId,f]));
  for(const application of state.solidarityApplications){
   const f=preparations.get(application.id);const projection=solidarityProjection(f,f?jobs.get(f.deliveryJobId):null);
   if(f&&f.status!==projection.status){f.status=projection.status;changed=true;}
   if(application.deliveryStatus!==projection.deliveryStatus){application.deliveryStatus=projection.deliveryStatus;changed=true;}
  }
  return changed;
 }
 _run(action,payload,operation,key){
  return super._run(action,payload,()=>{const data=operation();this._syncSolidarityStates(this._state);return data;},key);
 }
 _validateState(state){
  super._validateState(state);
  if(!state.foundationVersion)return;
  requireValue(state.foundationVersion===1,'INVALID_FOUNDATION','Versión de los nuevos recorridos no válida.');
  for(const key of ['familyRequests','courierApplications','solidarityFulfillments','launchTasks'])requireValue(Array.isArray(state[key])&&state[key].length<=20000,'INVALID_FOUNDATION',`Falta ${key}.`);
  const stock=state.solidarityStock;
  requireValue(stock&&[stock.onHand,stock.reserved,stock.quarantine].every(n=>Number.isSafeInteger(n)&&n>=0)&&stock.reserved<=stock.onHand,'INVALID_SOLIDARITY_STOCK','Las existencias solidarias no cuadran.');
  requireValue(stock.reserved===sum(state.solidarityFulfillments.filter(f=>['prepared','offered','accepted'].includes(f.status)),f=>f.basketCount),'INVALID_SOLIDARITY_RESERVATION','Las reservas solidarias no coinciden con los paquetes pendientes.');
  for(const f of state.solidarityFulfillments){
   requireValue(state.solidarityApplications.some(a=>a.id===f.applicationId),'INVALID_SOLIDARITY_LINK','Falta la aplicación solidaria.');
   requireValue(state.solidarityFulfillments.filter(other=>other.applicationId===f.applicationId).length===1,'DUPLICATE_SOLIDARITY','Una asignación no puede prepararse dos veces.');
   const activeJobs=state.deliveryJobs.filter(j=>j.kind==='solidarity'&&j.solidarityFulfillmentId===f.id&&j.status!=='cancelled');
   requireValue(activeJobs.length<=1,'DUPLICATE_SOLIDARITY_DELIVERY','Una preparación solidaria sólo puede conservar un envío no cancelado.');
   if(f.deliveryJobId)requireValue(activeJobs.length===1&&activeJobs[0].id===f.deliveryJobId,'INVALID_SOLIDARITY_LINK','El envío solidario activo y su preparación deben coincidir.');
   else requireValue(!activeJobs.length,'INVALID_SOLIDARITY_LINK','Una preparación sin envío no puede conservar una oferta activa.');
   if(f.status==='closed')requireValue(state.deliveryJobs.find(j=>j.id===f.deliveryJobId)?.status==='delivered'&&f.receiptRef,'SOLIDARITY_NOT_DELIVERED','El cierre necesita recepción y justificante de ejemplo.');
   requireValue(f.status===solidarityProjection(f,state.deliveryJobs.find(j=>j.id===f.deliveryJobId)).status,'INVALID_SOLIDARITY_STATUS','La preparación solidaria debe seguir el estado de su envío.');
  }
  for(const application of state.solidarityApplications){
   const f=state.solidarityFulfillments.find(f=>f.applicationId===application.id);
   const projection=solidarityProjection(f,state.deliveryJobs.find(j=>j.id===f?.deliveryJobId));
   requireValue(application.deliveryStatus===projection.deliveryStatus,'INVALID_SOLIDARITY_STATUS','La asignación solidaria debe seguir el estado acreditado de su envío.');
  }
  for(const request of state.familyRequests)if(request.orderId)requireValue(state.orders.some(o=>o.id===request.orderId),'INVALID_FAMILY_LINK','Falta el pedido familiar.');
 }
 createFamilyRequest({requesterName,payerName,payerCountry='España',recipient,zoneId='centro-habana',items,note='',idempotencyKey}={}){
  return this._run('family.request',{requesterName,payerName,payerCountry,recipient,zoneId,items,note},()=>{
   requireValue(clean(requesterName).length>=2&&clean(payerName).length>=2,'INVALID_FAMILY','Identifica a quien propone y a quien revisará la compra.');
   const context=validateShoppingContext({segment:'diaspora',currency:'USD',country:payerCountry});
   const validRecipient=this._deliveryRecipient(recipient,zoneId);
   const quote=this._quote({items,zoneId,mode:'delivery',currency:'USD'});
   requireValue(quote.available,'FAMILY_NOT_AVAILABLE',quote.issues[0]?.message||'Revisa los productos y el destino.');
   quote.shoppingContext=context;quote.shoppingSegment=context.segment;
   const row={id:this._id('FAM'),requesterName:clean(requesterName,100),payerName:clean(payerName,100),payerCountry:context.country,recipient:validRecipient,zoneId,items:quote.lines.map(l=>({productId:l.productId,qty:l.qty})),quote:copy(quote),note:clean(note),status:'proposed',orderId:null,createdAt:this._now(),isExample:true};
   this._state.familyRequests.push(row);return row;
  },idempotencyKey);
 }
 acceptFamilyRequest(requestId,{idempotencyKey}={}){
  return this._run('family.accept',{requestId},()=>{
   const request=this._state.familyRequests.find(r=>r.id===requestId);
   requireValue(request,'FAMILY_NOT_FOUND','No existe esa propuesta familiar.');
   if(request.orderId)return this._order(request.orderId);
   requireValue(request.status==='proposed','FAMILY_NOT_OPEN','Esta propuesta ya no está disponible.');
   const context=validateShoppingContext({segment:'diaspora',currency:'USD',country:request.payerCountry});
   const quote=this._quote({items:request.items,zoneId:request.zoneId,mode:'delivery',currency:'USD'});
   requireValue(quote.available,'FAMILY_NOT_AVAILABLE',quote.issues[0]?.message||'Revisa disponibilidad.');
   quote.shoppingContext=context;quote.shoppingSegment=context.segment;
   const order=this._newOrder(quote,request.recipient,{buyerName:request.payerName,kind:'retail'});
   order.familyRequestId=request.id;order.shoppingContext=context;order.shoppingSegment=context.segment;
   request.orderId=order.id;request.status='accepted';request.acceptedAt=this._now();
   return order;
  },idempotencyKey);
 }
 cancelFamilyRequest(requestId){return this._run('family.cancel',{requestId},()=>{const row=this._state.familyRequests.find(r=>r.id===requestId);requireValue(row?.status==='proposed','FAMILY_NOT_OPEN','Sólo se puede retirar una propuesta todavía sin aceptar.');row.status='cancelled';return row;});}
 applyCourier({name,vehicle,capacityKg,zoneId='centro-habana',phone,acceptRules=false,idempotencyKey}={}){
  return this._run('courier.apply',{name,vehicle,capacityKg,zoneId,phone,acceptRules},()=>{
   requireValue(clean(name).length>=2&&clean(phone).replace(/\D/g,'').length>=7,'INVALID_COURIER_APPLICATION','Indica un nombre y un contacto de ejemplo.');
   const limits={Bicicleta:8,Moto:20,Furgoneta:150};
   requireValue(Object.hasOwn(limits,vehicle)&&Number.isFinite(capacityKg)&&capacityKg>0&&capacityKg<=limits[vehicle],'INVALID_CAPACITY','La carga debe respetar la capacidad del vehículo del ejemplo.');
   this._covered(zoneId);requireValue(acceptRules===true,'COURIER_RULES_REQUIRED','Acepta las reglas de recogida, custodia y retorno de la demostración.');
   const row={id:this._id('CAP'),name:clean(name,100),phone:clean(phone,30),vehicle,capacityKg,zoneId,status:'pending',createdAt:this._now(),isExample:true};this._state.courierApplications.push(row);return row;
  },idempotencyKey);
 }
 reviewCourier(applicationId,{decision,identityChecked=false,vehicleChecked=false,note=''}={}){
  return this._run('courier.review',{applicationId,decision,identityChecked,vehicleChecked,note},()=>{
   const row=this._state.courierApplications.find(r=>r.id===applicationId);
   requireValue(row,'APPLICATION_NOT_FOUND','No existe esa solicitud.');
   requireValue(['approved','rejected'].includes(decision)&&clean(note).length>=8,'REVIEW_REQUIRED','Indica una decisión y el motivo de la revisión.');
   if(row.status!=='pending'){requireValue(row.status===decision,'ALREADY_REVIEWED','La solicitud ya recibió otra decisión.');return row;}
   if(decision==='approved'){
    requireValue(identityChecked&&vehicleChecked,'CHECKS_REQUIRED','Completa las dos comprobaciones de ejemplo antes de habilitar el perfil.');
    const id=this._id('COURIER');const sizeCapacity=row.vehicle==='Bicicleta'?'small':row.vehicle==='Moto'?'medium':'large';
    this._state.couriers.push({id,name:row.name,vehicle:row.vehicle,capacityKg:row.capacityKg,sizeCapacity,available:false,verificationStatus:'demo_eligible',etaMinutesByZone:{[row.zoneId]:8},isExample:true,applicationId});row.courierId=id;
   }
   row.status=decision;row.note=clean(note);row.reviewedAt=this._now();return row;
  });
 }
 _deliveryRecipient(recipient,zoneId){
  const valid=this._recipient(recipient,'delivery');
  requireValue(coherent(valid.address,zoneId),'ZONE_ADDRESS_MISMATCH','La dirección de entrega no coincide con su municipio.');
  return valid;
 }
 prepareSolidarity(applicationId,{recipient,zoneId='centro-habana',idempotencyKey}={}){
  return this._run('solidarity.prepare',{applicationId,recipient,zoneId},()=>{
   this._online();const application=this._state.solidarityApplications.find(a=>a.id===applicationId);
   requireValue(application,'APPLICATION_NOT_FOUND','Primero asigna una aportación a un beneficiario.');
   const existing=this._state.solidarityFulfillments.find(f=>f.applicationId===applicationId);if(existing)return existing;
   requireValue(zoneId==='centro-habana','SOLIDARITY_BUDGET_COVERAGE','El presupuesto de esta campaña cubre Centro Habana en la maqueta. Otra zona necesita un presupuesto nuevo.');
   this._covered(zoneId);const valid=this._deliveryRecipient(recipient,zoneId);const stock=this._state.solidarityStock;
   requireValue(stock.onHand-stock.reserved>=application.basketCount,'INSUFFICIENT_SOLIDARITY_STOCK','No quedan suficientes cestas en el inventario solidario de ejemplo.');
   const row={id:this._id('SFUL'),applicationId,contributionId:application.contributionId,basketCount:application.basketCount,recipient:valid,zoneId,status:'prepared',deliveryJobId:null,receiptRef:null,createdAt:this._now(),isExample:true};
   stock.reserved+=row.basketCount;this._state.solidarityFulfillments.push(row);application.deliveryStatus='prepared_demo';return row;
  },idempotencyKey);
 }
 correctSolidarityAddress(fulfillmentId,address){
  return this._run('solidarity.correctAddress',{fulfillmentId,address},()=>{
   this._online();const f=this._state.solidarityFulfillments.find(row=>row.id===fulfillmentId);
   requireValue(f?.status==='prepared'&&!f.deliveryJobId&&!coherent(f.recipient.address,f.zoneId),'CORRECTION_NOT_AVAILABLE','Sólo se corrigen preparaciones bloqueadas por un municipio incorrecto y sin envío activo.');
   f.recipient=this._deliveryRecipient({...f.recipient,address},f.zoneId);
   return f;
  });
 }
 dispatchSolidarity(fulfillmentId,{idempotencyKey}={}){
  return this._run('solidarity.dispatch',{fulfillmentId},()=>{
   this._online();const f=this._state.solidarityFulfillments.find(r=>r.id===fulfillmentId);requireValue(f,'FULFILLMENT_NOT_FOUND','Prepara primero la cesta.');
   if(f.deliveryJobId&&this._job(f.deliveryJobId).status!=='cancelled')return this._job(f.deliveryJobId);
   requireValue(f.status==='prepared','SOLIDARITY_NOT_READY','La ayuda debe estar preparada.');
   const application=this._state.solidarityApplications.find(a=>a.id===f.applicationId);const weightKg=Math.round(f.basketCount*.8*100)/100;
   const job=this._newDelivery({kind:'solidarity',label:`Solidaria · ${application.beneficiaryName}`,pickup:{name:'amaCuba Solidaria · ejemplo',phone:'+53 00000000',address:'Almacén solidario ficticio, Centro Habana'},recipient:f.recipient,zoneId:f.zoneId,pickupZoneId:'centro-habana',weightKg,size:weightKg<=8?'small':weightKg<=20?'medium':'large',feeCents:application.costs.deliveryCents,currency:'USD',paymentStatus:'funded_by_solidarity',solidarityFulfillmentId:f.id});
   job.rateNote='Entrega presupuestada en la aportación solidaria; sin cobro adicional. Reparto 80/20 ficticio.';f.deliveryJobId=job.id;f.status='offered';return job;
  },idempotencyKey);
 }
 _jobCanDispatch(job){if(job.kind==='solidarity')return this._state.solidarityFulfillments.some(f=>f.id===job.solidarityFulfillmentId&&['offered','accepted'].includes(f.status));return super._jobCanDispatch(job);}
 _proof(job,kind,courierId){
  super._proof(job,kind,courierId);
  if(job.kind!=='solidarity')return;
  const f=this._state.solidarityFulfillments.find(r=>r.id===job.solidarityFulfillmentId);const stock=this._state.solidarityStock;
  if(kind==='pickup'&&['offered','accepted'].includes(f.status)){stock.reserved-=f.basketCount;stock.onHand-=f.basketCount;f.status='in_transit';}
  if(kind==='return'&&f.status!=='returned'){stock.quarantine+=f.basketCount;f.status='returned';}
 }
 _completeCourierDelivery(job,details){
  const result=super._completeCourierDelivery(job,details);
  if(job.kind==='solidarity'){
   const f=this._state.solidarityFulfillments.find(r=>r.id===job.solidarityFulfillmentId);
   if(f.status==='closed')return result;
   f.status='delivered';f.deliveredAt=job.deliveredAt;
   this._state.solidarityApplications.find(a=>a.id===f.applicationId).deliveryStatus='received_demo';
   const movement=this._state.ecosystemLedger.find(r=>r.type==='courier_earned'&&r.referenceId===job.id);if(movement)movement.source='solidarity_budget';
  }
  return result;
 }
 _cancelJob(job,reason){const result=super._cancelJob(job,reason);if(job.kind==='solidarity'){const f=this._state.solidarityFulfillments.find(r=>r.id===job.solidarityFulfillmentId);if(f&&f.deliveryJobId===job.id&&['offered','accepted'].includes(f.status)){f.status='prepared';f.deliveryJobId=null;}}return result;}
 payTransport(jobId,options={}){if(this._state.deliveryJobs.find(j=>j.id===jobId)?.kind==='solidarity')return {ok:false,error:{code:'TRANSPORT_ALREADY_INCLUDED',message:'La aportación solidaria ya incluye este transporte.'}};return super.payTransport(jobId,options);}
 closeSolidarity(fulfillmentId,{receiptRef,note='',idempotencyKey}={}){
  return this._run('solidarity.close',{fulfillmentId,receiptRef,note},()=>{
   const f=this._state.solidarityFulfillments.find(r=>r.id===fulfillmentId);requireValue(f,'FULFILLMENT_NOT_FOUND','No existe esa entrega solidaria.');
   if(f.status==='closed')return f;
   requireValue(f.status==='delivered'&&this._job(f.deliveryJobId).status==='delivered','SOLIDARITY_NOT_DELIVERED','La recepción debe estar confirmada antes del cierre.');
   requireValue(clean(receiptRef).length>=5,'RECEIPT_REQUIRED','Añade una referencia de justificante de ejemplo.');
   const application=this._state.solidarityApplications.find(a=>a.id===f.applicationId);
   f.status='closed';f.receiptRef=clean(receiptRef,150);f.note=clean(note);f.closedAt=this._now();application.deliveryStatus='closed_demo';
   this._movement('solidarity_expense_demo',f.id,application.currency,application.amountCents,{restrictedPurpose:true,platformRevenue:false,receiptRef:f.receiptRef,applicationId:application.id,goodsCents:application.costs.goodsCents,deliveryCents:application.costs.deliveryCents});return f;
  },idempotencyKey);
 }
 updateLaunchTask(taskId,{status,owner,note}={}){return this._run('launch.update',{taskId,status,owner,note},()=>{const row=this._state.launchTasks.find(t=>t.id===taskId);requireValue(row&&['todo','doing','review'].includes(status),'INVALID_TASK','Selecciona un control y un estado válido.');requireValue(clean(owner).length>=2,'OWNER_REQUIRED','Asigna un responsable.');if(status==='review')requireValue(clean(note).length>=15,'EVIDENCE_REQUIRED','Anota la evidencia que deberá revisar el equipo.');row.status=status;row.owner=clean(owner,100);row.note=clean(note,1200);row.updatedAt=this._now();return row;});}
}
