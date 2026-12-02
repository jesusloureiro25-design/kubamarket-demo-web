/* Proposed business scenarios. No transaction state, real rates or currency conversion. */
const MODE_LABELS={marketplace:'Comercios aliados',own:'Tienda propia amaCuba',c2c:'Entre particulares',delivery:'Envío independiente',b2b:'Empresas / B2B',solidarity:'amaCuba Solidaria'};
const DEFAULTS={mode:'marketplace',currency:'USD',b2bRole:'own',goods:30,margin:26.67,commission:10,service:1,shipping:4,courier:3,preparation:1.5,payment:.9,incidents:.6,otherCosts:0,packages:1.3,ownPreparationPct:100,servicesPerPackage:1,costBasis:'order',cac:4,newCustomerPct:100,funding:33,solidarityAdmin:0,fixedCosts:6000,operatingDays:26,dailyOrders:50,minutesPerPackage:10,productiveMinutes:360,preparers:2,servicesPerCourier:6,couriers:11,reservePct:0,breakevenSource:'calculated',manualContribution:4};
const MODE_PRESETS={
 marketplace:{currency:'USD',goods:30,margin:26.67,commission:10,service:1,shipping:4,courier:3,preparation:1.5,payment:.9,incidents:.6,otherCosts:0,cac:4,newCustomerPct:100,packages:1.3,ownPreparationPct:100,servicesPerPackage:1,costBasis:'order'},
 own:{currency:'USD',goods:30,margin:26.67,commission:10,service:1,shipping:4,courier:3,preparation:1.5,payment:.9,incidents:.6,otherCosts:0,cac:4,newCustomerPct:100,packages:1.3,ownPreparationPct:100,servicesPerPackage:1,costBasis:'order'},
 c2c:{currency:'CUP',goods:18000,margin:0,commission:0,service:0,shipping:700,courier:500,preparation:0,payment:0,incidents:50,otherCosts:0,cac:0,newCustomerPct:100,packages:1,ownPreparationPct:0,servicesPerPackage:1,costBasis:'package'},
 delivery:{currency:'CUP',goods:0,margin:0,commission:0,service:0,shipping:600,courier:450,preparation:0,payment:0,incidents:50,otherCosts:0,cac:0,newCustomerPct:100,packages:1,ownPreparationPct:0,servicesPerPackage:1,costBasis:'package'},
 b2b:{currency:'USD',b2bRole:'own',goods:300,margin:25,commission:10,service:3,shipping:12,courier:10,preparation:4,payment:9,incidents:3,otherCosts:0,cac:4,newCustomerPct:100,packages:2,ownPreparationPct:100,servicesPerPackage:1,costBasis:'order'},
 solidarity:{currency:'USD',goods:24,margin:0,commission:0,service:0,shipping:0,courier:4,preparation:3,payment:1,incidents:1,otherCosts:0,cac:0,newCustomerPct:100,packages:1,ownPreparationPct:100,servicesPerPackage:1,costBasis:'package',funding:33,solidarityAdmin:0}
};
const h=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=(v,digits=2)=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:digits}).format(v);
const money=(cents,currency='USD')=>new Intl.NumberFormat('es-ES',{style:'currency',currency,currencyDisplay:'code'}).format(cents/100);
const cents=value=>Math.round(value*100);
const ROUND_EPS=1e-9;
function readNumber(values,key,errors,{min=0,max=1000000,integer=false}={}){
 const raw=values[key],value=(raw===''||raw===null)?NaN:Number(raw);
 if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value))){const labels={goods:'productos o cesta',margin:'margen de mercancía',commission:'comisión',service:'servicio cobrado',shipping:'entrega cobrada',courier:'coste de reparto',preparation:'coste de preparación',payment:'coste de cobro',incidents:'incidencias y soporte',otherCosts:'otros costes variables',cac:'captación',packages:'paquetes por pedido',ownPreparationPct:'preparación propia',servicesPerPackage:'servicios por paquete',newCustomerPct:'pedidos de clientes nuevos',funding:'aportación prevista',solidarityAdmin:'gestión propia',fixedCosts:'costes fijos',operatingDays:'días de operación',dailyOrders:'pedidos por día',minutesPerPackage:'minutos por paquete',productiveMinutes:'minutos productivos',preparers:'preparadores disponibles',servicesPerCourier:'servicios por repartidor',couriers:'repartidores activos',reservePct:'reserva de capacidad',manualContribution:'contribución manual',monthlyGoods:'venta mensual',monthlyOrders:'pedidos mensuales'};errors[key]='Revisa '+(labels[key]||'el valor introducido')+': debe ser '+(integer?'un número entero ':'un número ')+'entre '+number(min)+' y '+number(max)+'.';return 0;}
 return value;
}
function scenarioValues(input={}){return {...DEFAULTS,...input};}
function validateBase(v,errors){
 if(!Object.hasOwn(MODE_LABELS,v.mode))errors.mode='Selecciona una modalidad disponible.';
 if(!['USD','CUP'].includes(v.currency))errors.currency='Usa USD o CUP como una unidad independiente, sin conversión.';
 if(!['order','package'].includes(v.costBasis))errors.costBasis='Indica si el coste es por pedido o por paquete / servicio.';
 if(v.mode==='b2b'&&!['own','agent'].includes(v.b2bRole))errors.b2bRole='Selecciona venta propia o intermediación B2B.';
}
/** All monetary outputs are integer cents in exactly one currency. */
export function calculateEconomics(input={}){
 const v=scenarioValues(input),errors={};validateBase(v,errors);
 const mode=v.mode,isSolidarity=mode==='solidarity',isC2C=mode==='c2c',isDelivery=mode==='delivery';
 const own=mode==='own'||(mode==='b2b'&&v.b2bRole==='own');
 const agent=mode==='marketplace'||(mode==='b2b'&&v.b2bRole==='agent');
 const n={};
 const active=['service','courier','preparation','payment','incidents','otherCosts','cac','packages','ownPreparationPct','servicesPerPackage','newCustomerPct'];
 if(!isDelivery)active.push('goods');
 if(!isSolidarity)active.push('shipping');
 if(own)active.push('margin');
 if(agent)active.push('commission');
 if(isSolidarity)active.push('funding','solidarityAdmin');
 for(const key of active){
  const rules=key==='packages'?{min:.01,max:1000}:key==='servicesPerPackage'?{max:100}:['margin','commission','ownPreparationPct','newCustomerPct'].includes(key)?{max:100}:{};
  n[key]=readNumber(v,key,errors,rules);
 }
 if(Object.keys(errors).length)return {ok:false,errors};
 const packages=n.packages,preparationShare=n.ownPreparationPct/100,servicesPerOrder=packages*n.servicesPerPackage;
 const preparationUnits=v.costBasis==='package'?packages*preparationShare:preparationShare;
 const courierUnits=v.costBasis==='package'?servicesPerOrder:(servicesPerOrder>0?1:0);
 const preparationCost=Math.round(cents(n.preparation)*preparationUnits);
 const courierCost=Math.round(cents(n.courier)*courierUnits);
 const paymentCost=cents(n.payment),incidentCost=cents(n.incidents),otherCost=cents(n.otherCosts);
 const service=cents(n.service),shipping=cents(n.shipping||0),goods=cents(n.goods||0);
 const acquisition=Math.round(cents(n.cac)*n.newCustomerPct/100);
 const operatingCost=preparationCost+courierCost+paymentCost+incidentCost+otherCost;
 let revenue=0,captured=0,sellerPayable=0,goodsCost=0,commission=0,outsideAgreement=0;
 let restrictedFunding=0,plannedApplication=0,remainingFunds=0,managementCost=0;
 if(isSolidarity){
  restrictedFunding=cents(n.funding);goodsCost=goods;managementCost=cents(n.solidarityAdmin);
  revenue=service;captured=restrictedFunding;plannedApplication=goodsCost+operatingCost+service;
  remainingFunds=restrictedFunding-plannedApplication;
 }else if(isC2C){
  outsideAgreement=goods;revenue=service+shipping;captured=revenue;
 }else if(isDelivery){
  revenue=service+shipping;captured=revenue;
 }else{
  commission=agent?Math.round(goods*n.commission/100):0;
  goodsCost=own?goods-Math.round(goods*n.margin/100):0;
  sellerPayable=agent?goods-commission:0;
  revenue=(own?goods:commission)+service+shipping;captured=goods+service+shipping;
 }
 const contributionBeforeCAC=isSolidarity?revenue-managementCost:revenue-goodsCost-operatingCost;
 const contributionAfterCAC=contributionBeforeCAC-acquisition;
 if(![goods,commission,revenue,captured,sellerPayable,goodsCost,operatingCost,contributionBeforeCAC,contributionAfterCAC,restrictedFunding,plannedApplication,remainingFunds].every(Number.isSafeInteger))return {ok:false,errors:{amount:'Reduce importes o unidades: el escenario supera el rango exacto de cálculo en centavos.'}};
 const warnings=[];
 if(v.costBasis==='order')warnings.push('Los costes por pedido deben ser medias que ya incluyan sus paquetes y servicios. No se multiplican otra vez por el número de paquetes.');
 if(isSolidarity)warnings.push('Aportado, aplicación prevista y remanente no son beneficio. El resultado de empresa usa solo gestión declarada y sus costes propios; no acredita donación, asignación ni entrega real.');
 if(isC2C)warnings.push('El precio del artículo se acuerda entre particulares. La plataforma no lo cobra ni custodia en este escenario; solo modela los servicios separados.');
 if(isDelivery)warnings.push('El valor del contenido no es ingreso de la plataforma. Hay que pactar carga, custodia, reintentos y retorno.');
 if(mode==='b2b')warnings.push('La unidad es una operación cotizada. Incluye en costes los tramos, financiación o incidencias asumidos; la cotización real sigue pendiente.');
 if(preparationShare===0&&n.preparation>0)warnings.push('Con preparación propia al 0 %, este coste de preparación no se imputa a la plataforma. Verifica quién lo soporta en el contrato.');
 if(servicesPerOrder===0&&shipping>0)warnings.push('Hay entrega cobrada sin servicios de reparto modelados. Revisa el cargo o añade los servicios que lo justifican.');
 return {ok:true,mode,currency:v.currency,own,agent,isSolidarity,isC2C,isDelivery,costBasis:v.costBasis,goods,commission,revenue,captured,sellerPayable,outsideAgreement,goodsCost,preparationCost,courierCost,paymentCost,incidentCost,otherCost,operatingCost,acquisition,contributionBeforeCAC,contributionAfterCAC,restrictedFunding,plannedApplication,remainingFunds,managementCost,packages,preparationShare,servicesPerPackage:n.servicesPerPackage,servicesPerOrder,warnings};
}
/** Capacity uses the same packages and preparation share as the unit economics. */
export function calculateCapacity(input={},economics=calculateEconomics(input)){
 const v=scenarioValues(input),errors={};
 if(!economics.ok)return {ok:false,errors:economics.errors};
 const n={};
 for(const key of ['fixedCosts','operatingDays','dailyOrders','minutesPerPackage','productiveMinutes','preparers','servicesPerCourier','couriers','reservePct']){
  const rules={
   fixedCosts:{},operatingDays:{min:1,max:31,integer:true},dailyOrders:{max:100000,integer:true},
   minutesPerPackage:{min:.1,max:1440},productiveMinutes:{min:1,max:1440},
   preparers:{max:1000,integer:true},servicesPerCourier:{min:.1,max:1000},couriers:{max:1000,integer:true},reservePct:{max:80}
  }[key];
  n[key]=readNumber(v,key,errors,rules);
 }
 if(!['calculated','manual'].includes(v.breakevenSource))errors.breakevenSource='Elige contribución calculada o sensibilidad manual.';
 let contribution=economics.contributionAfterCAC;
 if(v.breakevenSource==='manual')contribution=cents(readNumber(v,'manualContribution',errors,{min:-1000000}));
 if(Object.keys(errors).length)return {ok:false,errors};
 const reserveFactor=1-n.reservePct/100;
 const prepCapacityPerPerson=n.productiveMinutes*reserveFactor,servicesPerPerson=n.servicesPerCourier*reserveFactor;
 const packagesPerOrder=economics.packages,ownPackagesPerOrder=packagesPerOrder*economics.preparationShare,servicesPerOrder=economics.servicesPerOrder;
 const workload=orders=>{
  const packages=orders*packagesPerOrder,ownPackages=orders*ownPackagesPerOrder,minutes=ownPackages*n.minutesPerPackage,services=orders*servicesPerOrder;
  const prepEquivalent=minutes/prepCapacityPerPerson,courierEquivalent=services/servicesPerPerson;
  return {orders,packages,ownPackages,minutes,services,prepEquivalent,courierEquivalent,preparersNeeded:Math.max(0,Math.ceil(prepEquivalent-ROUND_EPS)),couriersNeeded:Math.max(0,Math.ceil(courierEquivalent-ROUND_EPS)),missingPrepMinutes:Math.max(0,minutes-n.preparers*prepCapacityPerPerson),missingServices:Math.max(0,services-n.couriers*servicesPerPerson)};
 };
 const prepLimit=ownPackagesPerOrder>0?n.preparers*prepCapacityPerPerson/(ownPackagesPerOrder*n.minutesPerPackage):null;
 const courierLimit=servicesPerOrder>0?n.couriers*servicesPerPerson/servicesPerOrder:null;
 const limits=[prepLimit,courierLimit].filter(x=>x!==null);
 const nominalDailyLimit=limits.length?Math.floor(Math.min(...limits)+ROUND_EPS):null;
 const fixedCosts=cents(n.fixedCosts),monthlyOrders=n.dailyOrders*n.operatingDays;
 if(!Number.isSafeInteger(contribution*monthlyOrders-fixedCosts))return {ok:false,errors:{amount:'Reduce el volumen o el importe: el resultado mensual supera el rango exacto de cálculo.'}};
 const breakEvenState=contribution===0&&fixedCosts===0?'covered_without_surplus':contribution>0?'volume_threshold':contribution<0?'loss_per_unit':'fixed_costs_uncovered';
 const breakEvenOrders=breakEvenState==='covered_without_surplus'?0:contribution>0?Math.max(0,Math.ceil(fixedCosts/contribution-ROUND_EPS)):null;
 const breakEven=breakEvenOrders===null?null:workload(breakEvenOrders/n.operatingDays);
 return {ok:true,currency:economics.currency,source:v.breakevenSource,contribution,fixedCosts,operatingDays:n.operatingDays,planned:workload(n.dailyOrders),monthlyOrders,monthlyBalance:contribution*monthlyOrders-fixedCosts,breakEvenState,breakEvenOrders,breakEven,nominalDailyLimit,prepLimit,courierLimit,reservePct:n.reservePct,preparersAvailable:n.preparers,couriersAvailable:n.couriers,canCoverPlanned:nominalDailyLimit===null||n.dailyOrders<=nominalDailyLimit,canCoverBreakEven:breakEven!==null&&(nominalDailyLimit===null||breakEven.orders<=nominalDailyLimit+ROUND_EPS)};
}
/** Public staging plan prices, observed 29 Nov 2026, compared only on fee + commission. */
export function calculatePlanComparison(input={}){
 const v={monthlyGoods:3000,monthlyOrders:100,...input},errors={};
 const sales=readNumber(v,'monthlyGoods',errors,{max:100000000}),orders=readNumber(v,'monthlyOrders',errors,{max:1000000,integer:true});
 if(sales>0&&orders===0)errors.monthlyOrders='Ventas positivas requieren al menos un pedido para calcular la media.';
 if(Object.keys(errors).length)return {ok:false,errors};
 const salesCents=cents(sales);
 const plans=[['Básico observado',0,5],['Profesional observado',2999,3],['Premium observado',9999,1],['Ejemplo ilustrativo',0,10]].map(([label,fee,rate])=>{
  const commission=Math.round(salesCents*rate/100),revenue=fee+commission;
  return {label,fee,rate,commission,revenue,perOrder:orders?Math.round(revenue/orders):null,proposed:rate===10};
 });
 return {ok:true,currency:'USD',sales:salesCents,orders,plans};
}
function field(label,name,value,help='',max=1000000,step='.01',min=0){
 return '<label data-strategy-field="'+name+'"><span data-field-label="'+name+'">'+label+'</span><input name="'+name+'" type="number" inputmode="decimal" step="'+step+'" min="'+min+'" max="'+max+'" value="'+value+'" required>'+(help?'<small>'+help+'</small>':'')+'</label>';
}
function select(label,name,options,help=''){
 return '<label data-strategy-field="'+name+'"><span data-field-label="'+name+'">'+label+'</span><select name="'+name+'">'+options.map(([value,text])=>'<option value="'+value+'">'+text+'</option>').join('')+'</select>'+(help?'<small>'+help+'</small>':'')+'</label>';
}
function errorHTML(errors){return '<div class="strategy-validation" role="status"><strong>Revisa los datos de esta hipótesis.</strong><p>'+Object.values(errors).map(h).join(' ')+'</p></div>';}
function fact(label,value){return '<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';}
function unitHTML(v){
 if(!v.ok)return errorHTML(v.errors);
 const m=x=>money(x,v.currency),scope=v.isSolidarity?'de gestión propia':'por '+(v.isDelivery?'encargo':v.mode==='b2b'?'operación cotizada':'pedido');
 let facts='';
 if(v.isSolidarity){
  facts+=fact('Aportación prevista al fondo',m(v.restrictedFunding))+fact('Coste previsto de la cesta',m(v.goodsCost))+fact('Preparación, reparto y otros costes de aplicación',m(v.operatingCost))+fact('Gestión declarada dentro del aporte',m(v.revenue))+fact('Aplicación prevista, incluida gestión',m(v.plannedApplication))+fact(v.remainingFunds>=0?'Remanente del fondo · no beneficio':'Financiación que falta',m(Math.abs(v.remainingFunds)))+fact('Coste propio de gestionar · fuera de la cesta',m(v.managementCost));
 }else{
  facts+=fact(v.isC2C?'Cobro de servicios separado del artículo':'Total cobrado en este escenario',m(v.captured))+fact('Ingreso propio',m(v.revenue));
  if(v.isC2C)facts+=fact('Artículo acordado fuera del cobro de plataforma',m(v.outsideAgreement));
  if(v.agent)facts+=fact('Debido al vendedor · no ingreso propio',m(v.sellerPayable));
  if(v.own)facts+=fact('Coste de mercancía propia',m(v.goodsCost));
  facts+=fact('Preparación asumida',m(v.preparationCost))+fact('Reparto asumido',m(v.courierCost))+fact('Cobro, incidencias y otros variables',m(v.paymentCost+v.incidentCost+v.otherCost));
 }
 facts+=fact('Captación atribuida a esta unidad',m(v.acquisition));
 return '<p class="strategy-kicker">Resultado ilustrativo · '+h(v.currency)+'</p><div class="strategy-result-pair"><div><span>Antes de captación</span><strong class="'+(v.contributionBeforeCAC<0?'negative':'')+'">'+m(v.contributionBeforeCAC)+'</strong></div><div><span>Después de captación</span><strong class="'+(v.contributionAfterCAC<0?'negative':'')+'">'+m(v.contributionAfterCAC)+'</strong></div></div><p>Contribución '+scope+'. Todavía excluye costes fijos, impuestos y financiación no introducidos.</p><dl>'+facts+'</dl><div class="strategy-result-note">'+(v.isSolidarity?'El fondo y su remanente se muestran aparte de los ingresos de gestión. Estos importes no prueban aplicación ni entrega física.':v.contributionAfterCAC>0?'Hay contribución positiva en este supuesto. La estructura, la caja y la capacidad todavía deben sostenerse.':v.contributionAfterCAC===0?'Este supuesto cubre los costes incluidos, sin aportar a la estructura.':'La contribución después de captación es negativa. No hay un volumen que por sí solo pague los costes fijos manteniendo estos valores.')+'</div><ul class="strategy-assumption-notes">'+v.warnings.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul>';
}
export function capacityHTML(v){
 if(!v.ok)return errorHTML(v.errors);
 const p=v.planned,b=v.breakEven,m=x=>money(x,v.currency);
 const coveredWithoutSurplus=v.breakEvenState==='covered_without_surplus';
 const equilibriumLabel=coveredWithoutSurplus?'Cubierto sin excedente':v.breakEvenState==='loss_per_unit'?'No viable al operar':v.breakEvenOrders===null?'No alcanzable':number(v.breakEvenOrders,0)+' / mes';
 const equilibriumDetail=coveredWithoutSurplus?'Sin costes fijos y con contribución cero, los costes incluidos quedan cubiertos a cualquier volumen, sin generar excedente. La capacidad operativa sigue limitando lo que puede atenderse.':v.breakEvenState==='loss_per_unit'?'Cada operación tiene contribución negativa. Con volumen positivo aumentan las pérdidas; revisa los importes antes de operar.':b?number(b.orders)+' unidades por día en '+number(v.operatingDays,0)+' días.':'La contribución es cero y hay costes fijos que cubrir. Aumentar volumen no cubre esa estructura.';
 const tableRow=(label,key,digits=2)=>'<tr><th scope="row">'+label+'</th><td>'+number(p[key],digits)+'</td><td>'+(b?number(b[key],digits):'—')+'</td></tr>';
 return '<div class="strategy-capacity-summary"><article><span>Hipótesis mensual</span><strong>'+m(v.monthlyBalance)+'</strong><p>'+number(v.monthlyOrders,0)+' unidades × '+m(v.contribution)+' menos '+m(v.fixedCosts)+' de estructura.</p></article><article><span>Equilibrio aritmético</span><strong>'+equilibriumLabel+'</strong><p>'+equilibriumDetail+'</p></article><article><span>Cupo por los recursos introducidos</span><strong>'+(v.nominalDailyLimit===null?'Sin límite modelado':number(v.nominalDailyLimit,0)+' / día')+'</strong><p>Solo preparación y reparto. Añade límites reales de stock, atención y caja. Reserva de capacidad: '+number(v.reservePct)+' %.</p></article></div><div class="strategy-table-scroll" tabindex="0" aria-label="Comparación entre volumen previsto y equilibrio"><table class="strategy-table"><thead><tr><th scope="col">Carga por día</th><th scope="col">Volumen introducido</th><th scope="col">En equilibrio</th></tr></thead><tbody>'+tableRow('Pedidos / operaciones','orders')+tableRow('Paquetes totales','packages')+tableRow('Paquetes que preparamos','ownPackages')+tableRow('Minutos de preparación','minutes')+tableRow('Jornadas equivalentes de preparación','prepEquivalent')+tableRow('Personas si cubren jornadas completas','preparersNeeded',0)+tableRow('Servicios de reparto','services')+tableRow('Jornadas equivalentes de reparto','courierEquivalent')+tableRow('Repartidores activos con jornada completa','couriersNeeded',0)+tableRow('Minutos de preparación que faltan','missingPrepMinutes')+'</tbody></table></div><div class="strategy-result-note">'+(v.canCoverPlanned?'El volumen introducido cabe nominalmente en los recursos modelados.':'El volumen introducido supera la capacidad modelada. Reduce el cupo o añade horas y recursos.')+' '+(b&&!v.canCoverBreakEven?'El equilibrio exige más capacidad que la disponible. Al contratar refuerzo, actualiza costes y vuelve a calcular.':'')+'</div><p class="strategy-small">Una jornada equivalente es carga de trabajo; el redondeo indica personas si cada una cubre una jornada completa. El refuerzo también puede contratarse por horas. Los repartidores deben estar disponibles, ser aptos para la carga y coincidir con la ventana. No son usuarios registrados ni puestos incluidos en el núcleo de seis.</p><p class="strategy-small">'+(v.source==='manual'?'Se usa una contribución manual después de captación: es una sensibilidad independiente y no sustituye el resultado de la calculadora.':'Se usa la contribución después de captación calculada arriba, en la misma moneda.')+' Los costes fijos son una hipótesis editable, no una nómina ni un presupuesto cotizado del equipo 6 + 1.</p>';
}
function plansHTML(v){
 if(!v.ok)return errorHTML(v.errors);
 return '<div class="strategy-table-scroll" tabindex="0" aria-label="Cuota y comisión de planes observados"><table class="strategy-table"><thead><tr><th>Referencia</th><th>Cuota / mes</th><th>Comisión</th><th>Ingreso / mes</th><th>Ingreso / pedido</th></tr></thead><tbody>'+v.plans.map(p=>'<tr'+(p.proposed?' class="strategy-proposed-row"':'')+'><th scope="row">'+h(p.label)+'</th><td>'+money(p.fee)+'</td><td>'+number(p.rate)+' %</td><td>'+money(p.revenue)+'</td><td>'+(p.perOrder===null?'Sin pedidos':money(p.perOrder))+'</td></tr>').join('')+'</tbody></table></div><p class="strategy-small">Esta comparación suma solo cuota y comisión sobre mercancía. No muestra beneficio: no incorpora costes, otros cargos ni impuestos. Los planes y el ejemplo del 10 % pueden tener servicios y contratos distintos.</p>';
}
function calculatorHTML(){
 return '<section class="strategy-section" id="strategy-economics"><p class="strategy-kicker">Seis actividades · supuestos editables</p><h2>Dinero, paquetes y capacidad conectados.</h2><p class="strategy-intro">Elige una actividad y distingue lo cobrado, lo debido a otros y lo que queda. Cada cifra es una hipótesis de esta maqueta. No se ejecutan cobros ni se modifican pedidos.</p><div class="strategy-preset-actions"><button type="button" class="button button-secondary" data-strategy-preset="original">Ejemplo de tienda y aliado</button><button type="button" class="button button-secondary" data-strategy-preset="packages">Ver costes por paquete</button><button type="button" class="button button-yellow" data-strategy-preset="breakeven">Sensibilidad 6.000 / 4 USD</button></div><p class="strategy-live-summary" id="strategy-inline-summary" aria-live="polite"></p><form id="strategy-cost-form"><div class="strategy-calculator"><div class="strategy-form-panel"><div class="strategy-inputs">'+select('Actividad','mode',Object.entries(MODE_LABELS))+select('Moneda de esta hipótesis','currency',[['USD','USD · dólares'],['CUP','CUP · pesos cubanos']],'Cambiar la etiqueta no convierte importes. Escribe supuestos en esta moneda; nunca se suman CUP y USD.')+select('Modalidad B2B','b2bRole',[['own','Venta de mercancía propia'],['agent','Intermediación a un comercio']])+field('Productos · USD','goods',30,'En C2C se acuerda entre las partes; en Solidaria es el coste de la cesta.')+field('Margen de mercancía propia · %','margin',26.67,'Margen sobre el precio de los productos, no recargo sobre el coste.',100)+field('Comisión sobre mercancía · %','commission',10,'Ejemplo; no tarifa aprobada.',100)+field('Servicio cobrado · USD','service',1)+field('Entrega cobrada · USD','shipping',4)+field('Aportación prevista · USD','funding',33)+field('Coste propio de gestión · USD','solidarityAdmin',0,'Fuera del coste de la cesta; no lo imputa dos veces.')+'</div><fieldset class="strategy-fieldset"><legend>Unidad de trabajo</legend><div class="strategy-inputs">'+field('Paquetes medios por pedido','packages',1.3,'Una compra de dos tiendas puede generar dos paquetes.',1000,'.01',.01)+field('Preparación a nuestro cargo · %','ownPreparationPct',100,'La parte preparada por el aliado no cuenta como trabajo de nuestro almacén.',100)+field('Servicios de reparto por paquete','servicesPerPackage',1,'Un servicio incluye el recorrido pactado; no supone agrupación automática.',100)+select('Base de preparación y reparto','costBasis',[['order','Media por pedido'],['package','Por paquete / servicio']],'Con media por pedido, los importes ya deben incorporar sus paquetes. Con base por paquete, la calculadora los multiplica.')+'</div></fieldset><details class="strategy-controls"><summary>Editar costes y captación</summary><fieldset class="strategy-fieldset"><legend>Costes y captación</legend><div class="strategy-inputs">'+field('Preparación a 100 % propio · USD','preparation',1.5)+field('Reparto · USD','courier',3)+field('Cobro por pedido · USD','payment',.9)+field('Incidencias y soporte por pedido · USD','incidents',.6)+field('Otros variables por pedido · USD','otherCosts',0,'Añade costes asumidos que aún no figuren arriba.')+field('CAC por cliente nuevo · USD','cac',4,'No es gasto por cada repetición. Introduce solo captación atribuible no descontada en otra partida.')+field('Pedidos de clientes nuevos · %','newCustomerPct',100,'Para esta sensibilidad: CAC × proporción de pedidos nuevos. La recompra real se evalúa por cohortes.',100)+'</div></fieldset></details><button type="button" class="button button-secondary strategy-show-result" data-strategy-section="strategy-cost-result">Ver resultado de esta actividad</button><p class="strategy-small" id="strategy-currency-note">Todos los importes se interpretan en USD. No hay conversión de moneda.</p><p class="strategy-small">Si preparación o atención ya están dentro de la nómina fija, introduce aquí solo el coste incremental. El mismo trabajo no se descuenta dos veces. Los servicios de terceros y los impuestos dependen de contratos aún por validar.</p></div><aside id="strategy-cost-result" aria-live="polite"></aside></div><section class="strategy-capacity-panel" id="strategy-capacity"><p class="strategy-kicker">Misma hipótesis de paquetes y servicios</p><h2>¿Qué recursos exige el volumen?</h2><p>Prueba una jornada de 30 o 50 pedidos, y compara con el equilibrio. El coste real de contratar más capacidad debe añadirse al presupuesto.</p><details class="strategy-controls"><summary>Ajustar volumen, recursos y equilibrio</summary><div class="strategy-inputs strategy-capacity-inputs">'+field('Pedidos / operaciones por día','dailyOrders',50,'Volumen supuesto; no demanda observada.',100000,'1')+field('Días de operación por mes','operatingDays',26,'El calendario requiere jornadas, descansos y relevos propios.',31,'1',1)+field('Minutos por paquete preparado','minutesPerPackage',10,'Cronometrar por tipo de cesta y tarea.',1440,'.1',.1)+field('Minutos productivos por preparador / día','productiveMinutes',360,'Ya excluye tareas no productivas y pausas; no sumar horas del coordinador dos veces.',1440,'1',1)+field('Preparadores disponibles','preparers',2,'Personas que cubren esa dedicación. Refuerzo y apoyo se presupuestan.',1000,'1')+field('Servicios por repartidor / jornada','servicesPerCourier',6,'Productividad hipotética; medir espera, trayecto, entrega y retorno.',1000,'.1',.1)+field('Repartidores activos disponibles','couriers',11,'Con disponibilidad y vehículo compatibles; no registrados totales.',1000,'1')+field('Reserva adicional de capacidad · %','reservePct',0,'0 % muestra capacidad nominal sin holgura.',80)+field('Costes fijos mensuales · USD','fixedCosts',6000,'Supuesto ilustrativo. No es la nómina validada de seis o siete personas.')+select('Contribución para el equilibrio','breakevenSource',[['calculated','Usar el resultado después de captación'],['manual','Sensibilidad manual después de captación']])+field('Contribución manual por unidad · USD','manualContribution',4,'Solo se usa al elegir sensibilidad manual.',1000000,'.01',-1000000)+'</div></details><div id="strategy-capacity-result" aria-live="polite"></div></section></form><section class="strategy-plans-panel"><p class="strategy-kicker">Oferta observada y ejemplo propuesto</p><h2>Comparar comisiones sin confundir servicios.</h2><p>El staging publicaba Básico 5 %, Profesional 3 % y Premium 1 % con cuotas distintas el 29 de noviembre de 2026. El 10 % de la calculadora es un ejemplo independiente. No hay un error aritmético por tener escenarios diferentes: falta acordar qué incluye cada oferta.</p><form id="strategy-plans-form"><div class="strategy-inputs">'+field('Mercancía vendida al mes · USD','monthlyGoods',3000,'Comparación independiente en USD; no convierte el escenario CUP.',100000000)+field('Pedidos del comercio al mes','monthlyOrders',100,'No confundir pedidos con el límite publicado de productos.',1000000,'1')+'</div></form><div id="strategy-plans-result" aria-live="polite"></div><p class="strategy-small"><a href="https://staging.amacuba.shop/sell-with-us" target="_blank" rel="noopener">Referencia: oferta de vendedores en staging</a>. La cuota no prueba costes físicos cubiertos, contrato aprobado ni medio de pago admitido. El calendario de liquidación debe acordarse: la oferta observada y la FAQ mostraban frecuencias distintas.</p></section></section>';
}
export function renderStrategy(ctx){
 return `<div class="strategy-view"><header class="strategy-hero"><div><p class="strategy-kicker">Propuesta de negocio · 29 noviembre 2026</p><h1>La ventaja es cumplir.<br><span>Y volver a ser elegidos.</span></h1><p>Una plataforma de comercio para Cuba que conecta a quien compra, a quien recibe y a quien puede resolver la entrega.</p></div><div class="strategy-thesis"><strong>La apuesta inicial</strong><h2>Reposición familiar fiable.</h2><p>Surtido controlado, responsabilidad clara y entrega comprobada. A partir de esa operación, abrir más tiendas, particulares y servicios.</p><span>Hipótesis a validar con compras reales</span></div></header>
 <nav class="strategy-shortcuts" aria-label="Secciones del modelo"><button data-strategy-section="strategy-advantage">Qué nos diferencia</button><button data-strategy-section="strategy-models">Cómo ganamos dinero</button><button data-strategy-section="strategy-economics">Probar la economía</button><button data-strategy-section="strategy-pilot">Plan de lanzamiento</button></nav>
 <section class="strategy-section" id="strategy-advantage"><p class="strategy-kicker">El trabajo que debemos resolver</p><h2>Comprar con menos incertidumbre.</h2><p class="strategy-intro">El residente en Cuba puede comprar y recibir por sí mismo. Quien vive fuera puede comprar para un hogar o negocio en Cuba. En ambos casos importan disponibilidad, precio total y una entrega que se pueda cumplir. Los países y medios de cobro del exterior se validan por circuito.</p><div class="strategy-pillars"><article><span class="round-icon">${ctx.icon('heart',27)}</span><h3>La familia decide mejor</h3><p>Lista compartida local, destinatario separado del pagador y compra para uno mismo o para otra persona. Las sustituciones autorizadas siguen pendientes de desarrollo y validación operativa.</p><span class="strategy-status">Lista compartida y compra familiar representadas localmente</span></article><article><span class="round-icon">${ctx.icon('store',27)}</span><h3>Disponibilidad que se puede cumplir</h3><p>Empezar con existencias controladas, unidades reservadas y responsables de preparación. El catálogo debe crecer al ritmo de la capacidad de reponerlo.</p><span class="strategy-status">Inventario y reservas representados</span></article><article><span class="round-icon">${ctx.icon('truck',27)}</span><h3>Entrega con responsabilidad</h3><p>Asignar por disponibilidad, capacidad y llegada a recogida. Conservar custodia, pruebas y una salida operativa cuando el receptor no está.</p><span class="strategy-status">Recogida, entrega y retorno representados</span></article><article><span class="round-icon">${ctx.icon('refresh',27)}</span><h3>Repetir resulta sencillo</h3><p>Prioridad de producto: repetir la cesta, ajustar presupuesto y programar reposición consentida. Aprender de lo que el hogar compra de nuevo, sin imponer una suscripción.</p><span class="strategy-status">Recompra representada · programación por desarrollar</span></article></div></section>
 <section class="strategy-section strategy-market"><div><p class="strategy-kicker">Qué significa competir</p><h2>El mercado ya tiene soluciones.</h2><p>Un catálogo amplio, la compra desde el exterior o la mensajería cercana no bastan para diferenciar el proyecto. La apuesta debe medirse en disponibilidad, coste total, repetición y resolución de incidencias.</p><p><strong>Hipótesis de posición:</strong> «La compra esencial de tu familia, con precio completo y cada entrega comprobada».</p></div><div class="strategy-market-evidence"><h3>Referencias para contrastar</h3><ul><li><a href="https://ayuda.katapulk.com/modelo-economico" target="_blank" rel="noopener">Katapulk: modelo económico y compras multitienda</a></li><li><a href="https://www.cuballama.com/mercado" target="_blank" rel="noopener">Cuballama: oferta de mercado para Cuba</a></li><li><a href="https://play.google.com/store/apps/details?hl=es&amp;id=com.mandao.delivery" target="_blank" rel="noopener">Mandao: entrega local</a></li><li><a href="https://es.wallapop.com/c/profesionales/wallapop-pro-multicategoria" target="_blank" rel="noopener">Wallapop: herramientas para vendedores</a></li><li><a href="https://www.grab.com/inside-grab/stories/matching-driver-partners-and-riders-allocation/" target="_blank" rel="noopener">Grab: asignación más allá de la distancia</a></li></ul><p class="strategy-small">Fuentes comerciales públicas. Describen su oferta, no prueban cumplimiento, cuota de mercado ni un vacío competitivo a nuestro favor.</p></div></section>
 <section class="strategy-section" id="strategy-models"><p class="strategy-kicker">Arquitectura comercial propuesta</p><h2>Un sistema común. Cuentas propias.</h2><div class="strategy-model-grid">${[
 ['Tienda amaCuba','Margen comercial','Surtido de entrada y control de la experiencia. El margen debe cubrir el coste puesto en almacén y toda la operación.','shop','Explorar la tienda'],
 ['Tiendas aliadas','Comisión y servicios contratados','Cada aliado vende con responsabilidades pactadas. Puede preparar su mercancía o contratar ese servicio; su saldo se separa del ingreso de la plataforma.','seller','Ver el comercio'],
 ['Entre particulares','Transporte; promoción por validar','Anuncio de unidad única y acuerdo entre las partes. La custodia de pagos del artículo exige un desarrollo y acuerdos específicos.','secondhand','Ver particulares'],
 ['Reparto cercano','Tarifa menos coste de servicio','Encargos de tiendas, particulares o independientes. El repartidor conoce carga y remuneración antes de aceptar.','delivery','Ver reparto'],
 ['Empresas','Margen o comisión por operación','Cotización, cantidad, versión y condiciones. La reposición de negocios requiere sus propias pruebas de demanda y caja.','b2b','Ver Empresas'],
 ['amaCuba Solidaria','Financiación con destino identificado','Aportación, asignación, preparación con stock separado, reparto con PIN y referencia de cierre local. Coste y remanente se separan del ingreso empresarial.','solidarity','Ver Solidaria']
 ].map(([title,income,text,view,cta])=>`<article><h3>${title}</h3><span class="strategy-income">${income}</span><p>${text}</p><button class="button button-secondary" data-view="${view}">${cta}</button></article>`).join('')}</div><div class="strategy-principle"><strong>La compra familiar atraviesa el modelo.</strong><p>Es la forma de atender a pagador y destinatario. No hace falta cobrar una séptima comisión ni exigir una suscripción para que exista.</p></div></section>
 ${calculatorHTML()}
 <section class="strategy-section"><p class="strategy-kicker">Lo difícil de copiar</p><h2>Construir una operación que aprende.</h2><div class="strategy-moats"><article><h3>Reposición</h3><p>Relación con proveedores, disponibilidad demostrada y cestas que el cliente vuelve a pedir.</p></article><article><h3>Densidad local</h3><p>Más entregas compatibles dentro de una zona permiten evaluar rutas y reducir tiempo improductivo. La mejora debe medirse.</p></article><article><h3>Confianza acumulada</h3><p>Historial de entregas, incidencias resueltas y liquidaciones puntuales. Las valoraciones por sí solas no sustituyen esos hechos.</p></article><article><h3>Datos útiles</h3><p>Coste, demanda, espera, sustitución y repetición por cesta y zona. Compartirlos con el comercio cuando mejoren su servicio.</p></article></div><p class="strategy-intro">Estas ventajas son objetivos de construcción. La maqueta todavía no acredita que existan.</p></section>
 <section class="strategy-section" id="strategy-pilot"><p class="strategy-kicker">Primeros 90 días propuestos</p><h2>Demostrar una zona antes de ampliar el mapa.</h2><div class="strategy-roadmap"><article><span>Días 1–15</span><h3>Acreditar la base</h3><p>Definir vendedor y contratos; confirmar una ruta de cobro aceptada; identificar proveedores, destino y responsables. Entrevistar a pagadores, receptores, tiendas y repartidores.</p></article><article><span>Días 16–45</span><h3>Operar un piloto si procede</h3><p>Una zona compacta, 12–20 referencias y clientes residentes o del exterior. Abrir cobros solo con circuito y servicio acreditados; si faltan pruebas, continuar construcción. Registrar costes e incidencias.</p></article><article><span>Días 46–75</span><h3>Comprobar repetición</h3><p>Observar qué hogares vuelven, qué cestas reponen y qué precio total aceptan. Ajustar disponibilidad y preparación antes de añadir categorías.</p></article><article><span>Días 76–90</span><h3>Decidir con evidencia</h3><p>Ampliar a una zona contigua si se sostienen servicio, contribución y caja. Abrir particulares en categorías manejables con reglas de condición y transporte.</p></article></div></section>
 <section class="strategy-section strategy-scorecard"><p class="strategy-kicker">Cuadro de mando del piloto</p><h2>Las cifras que deciden el siguiente paso.</h2><div class="strategy-metrics"><article><strong>Entrega completa y puntual</strong><p>Pedidos completos dentro de la ventana / pedidos comprometidos. Investigar cada fallo antes de ampliar zonas.</p></article><article><strong>Contribución por pedido</strong><p>Ingresos propios menos mercancía y costes variables que realmente asumimos. Separar tienda, marketplace y transporte.</p></article><article><strong>Repetición por cohorte</strong><p>Clientes que vuelven dentro del periodo pertinente / clientes con tiempo suficiente para hacerlo.</p></article><article><strong>Liquidez disponible</strong><p>Caja libre después de compromisos con tiendas, repartidores, reembolsos y fondos con destino específico.</p></article><article><strong>Disponibilidad cumplida</strong><p>Pedidos sin falta de producto / pedidos aceptados. Registrar sustituciones y cancelaciones por origen.</p></article><article><strong>Coste de adquirir un cliente</strong><p>Gasto atribuible / nuevos compradores reales. Compararlo con contribución acumulada, no con el valor bruto de compra.</p></article></div><p class="strategy-small">Los objetivos de servicio y los criterios de continuar o pausar se acuerdan antes de abrir el piloto, y se revisan con su evidencia. No hay datos reales de esta maqueta para calcular cuota, CAC, LTV o rentabilidad del proyecto.</p></section>
 <section class="strategy-section strategy-close"><h2>La visión puede ser grande.<br>La primera promesa debe ser cumplible.</h2><p>Construir una experiencia excelente para un hogar, una cesta y una zona genera la base para ampliar el negocio. El crecimiento debe reforzar esa promesa.</p><div class="inline-actions"><button class="button button-yellow" data-action="help">Probar los recorridos</button><button class="button button-secondary" data-view="shop">Volver a la plataforma</button></div></section></div>`;
}

export function mountStrategy(){
 const root=document.querySelector('.strategy-view'),form=document.getElementById('strategy-cost-form'),unitTarget=document.getElementById('strategy-cost-result'),capacityTarget=document.getElementById('strategy-capacity-result'),plansForm=document.getElementById('strategy-plans-form'),plansTarget=document.getElementById('strategy-plans-result');
 if(!root||!form||!unitTarget||!capacityTarget||!plansForm||!plansTarget)return ()=>{};
 const values=()=>Object.fromEntries(new FormData(form));
 const input=name=>form.elements.namedItem(name);
 function visible(name,show){
  const wrapper=form.querySelector('[data-strategy-field="'+name+'"]'),control=input(name);
  if(wrapper)wrapper.hidden=!show;
  if(control)control.disabled=!show;
 }
 function label(name,text){const node=form.querySelector('[data-field-label="'+name+'"]');if(node)node.textContent=text;}
 function updateControls(){
  const mode=input('mode').value,currency=input('currency').value,isSolidarity=mode==='solidarity',own=mode==='own'||(mode==='b2b'&&input('b2bRole').value==='own'),agent=mode==='marketplace'||(mode==='b2b'&&input('b2bRole').value==='agent');
  visible('b2bRole',mode==='b2b');visible('goods',mode!=='delivery');visible('margin',own);visible('commission',agent);visible('shipping',!isSolidarity);visible('funding',isSolidarity);visible('solidarityAdmin',isSolidarity);visible('manualContribution',input('breakevenSource').value==='manual');
  label('goods',(isSolidarity?'Coste de la cesta':mode==='c2c'?'Artículo acordado entre las partes':mode==='b2b'?'Mercancía de la cotización':'Valor de los productos')+' · '+currency);
  label('service',(isSolidarity?'Gestión declarada dentro del aporte':'Servicio cobrado')+' · '+currency);
  for(const [key,text] of Object.entries({shipping:'Entrega cobrada',funding:'Aportación prevista',solidarityAdmin:'Coste propio de gestión',payment:'Cobro por pedido',incidents:'Incidencias y soporte por pedido',otherCosts:'Otros variables por pedido',cac:'CAC por cliente nuevo',fixedCosts:'Costes fijos mensuales',manualContribution:'Contribución manual por unidad'}))label(key,text+' · '+currency);
  const packageBasis=input('costBasis').value==='package';
  label('preparation',(packageBasis?'Preparación por paquete propio':'Preparación media por pedido a 100 % propio')+' · '+currency);
  label('courier',(packageBasis?'Coste por servicio de reparto':'Reparto medio por pedido')+' · '+currency);
  document.getElementById('strategy-currency-note').textContent='Todos los importes de esta hipótesis se interpretan en '+currency+'. Cambiar la moneda no convierte valores: deben introducirse de nuevo si no corresponden a esa unidad. La comparación de planes permanece separada en USD.';
 }
 function update(){
  updateControls();
  const data=values(),economics=calculateEconomics(data),capacity=calculateCapacity(data,economics);
  unitTarget.innerHTML=unitHTML(economics);capacityTarget.innerHTML=capacityHTML(capacity);
  const summary=document.getElementById('strategy-inline-summary');
  if(summary)summary.textContent=economics.ok?'Contribución: '+money(economics.contributionBeforeCAC,economics.currency)+' antes de captación · '+money(economics.contributionAfterCAC,economics.currency)+' después. Supuesto de '+number(economics.packages)+' paquetes por unidad.':'Revisa los valores para calcular esta hipótesis.';
 }
 function updatePlans(){plansTarget.innerHTML=plansHTML(calculatePlanComparison(Object.fromEntries(new FormData(plansForm))));}
 function assign(data){for(const [key,value] of Object.entries(data)){const field=input(key);if(field)field.value=String(value);}}
 function change(event){
  if(event.type==='change'&&event.target.name==='mode'){
   const mode=input('mode').value;
   assign({...MODE_PRESETS[mode],mode,breakevenSource:'calculated'});
  }
  update();
 }
 function click(event){
  const preset=event.target.closest('[data-strategy-preset]');
  if(preset){
   const key=preset.dataset.strategyPreset;
   if(key==='breakeven')assign({...DEFAULTS,...MODE_PRESETS.marketplace,mode:'marketplace',currency:'USD',breakevenSource:'manual',manualContribution:4,fixedCosts:6000,operatingDays:26,dailyOrders:50,packages:1.3,ownPreparationPct:100,servicesPerPackage:1,productiveMinutes:360,minutesPerPackage:10,preparers:2,couriers:11,servicesPerCourier:6,reservePct:0});
   else if(key==='packages')assign({...DEFAULTS,...MODE_PRESETS.marketplace,mode:'marketplace',costBasis:'package',packages:1.3});
   else assign({...DEFAULTS,...MODE_PRESETS.marketplace,mode:'marketplace'});
   update();
   document.getElementById(key==='breakeven'?'strategy-capacity':'strategy-economics')?.scrollIntoView({behavior:'smooth',block:'start'});
   return;
  }
  const button=event.target.closest('[data-strategy-section]');
  if(button)document.getElementById(button.dataset.strategySection)?.scrollIntoView({behavior:'smooth',block:'start'});
 }
 const preventSubmit=event=>event.preventDefault();
 form.addEventListener('input',change);form.addEventListener('change',change);form.addEventListener('submit',preventSubmit);
 plansForm.addEventListener('input',updatePlans);plansForm.addEventListener('change',updatePlans);plansForm.addEventListener('submit',preventSubmit);
 root.addEventListener('click',click);update();updatePlans();
 return ()=>{form.removeEventListener('input',change);form.removeEventListener('change',change);form.removeEventListener('submit',preventSubmit);plansForm.removeEventListener('input',updatePlans);plansForm.removeEventListener('change',updatePlans);plansForm.removeEventListener('submit',preventSubmit);root.removeEventListener('click',click);};
}
