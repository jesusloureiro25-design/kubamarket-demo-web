// Motor de Sol Bank Edición local 2, encapsulado. Extensión: abono parcial market-credit.
const solScope={};
/* Sol Bank v18. Workspace records are not bank funds. No payment provider is present. */
(function(root){
'use strict';
const currencies=['EUR','USD','CUP','BTC','SOL'];
const scales={EUR:2,USD:2,CUP:2,BTC:8,SOL:2};
const kinds=['contact','transfer','exchange','invoice','goal','schedule','expense'];
const maxMinor=9000000000000;
function id(){if(globalThis.crypto?.randomUUID)return crypto.randomUUID();if(!globalThis.crypto?.getRandomValues)throw Error('No hay generador seguro de referencias.');const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
function fail(s){throw new Error(s);}
function text(v,max=160){if(typeof v!=='string'||!v.trim()||v.trim().length>max)fail('Completa el campo: entre 1 y '+max+' caracteres.');return v.trim();}
function currency(v){if(!currencies.includes(v))fail('Moneda no admitida.');return v;}
function amount(raw,c='EUR',allowZero=false){
 currency(c);const d=scales[c],s=String(raw).trim();
 if(!new RegExp('^\\d{1,12}(?:[.,]\\d{1,'+d+'})?$').test(s))fail('Usa un importe positivo sin separador de miles, con hasta '+d+' decimales.');
 const [a,b='']=s.replace(',','.').split('.'),n=Number(a)*10**d+Number(b.padEnd(d,'0'));
 if(!Number.isSafeInteger(n)||n<(allowZero?0:1)||n>maxMinor)fail('Importe fuera del intervalo permitido.');return n;
}
function format(n,c='EUR'){if(n===null||n===undefined)return '\u2014 '+c;return new Intl.NumberFormat('es-ES',{minimumFractionDigits:scales[c],maximumFractionDigits:scales[c]}).format(n/10**scales[c])+' '+c;}
function raw(n,c='EUR'){return (n/10**scales[c]).toFixed(scales[c]);}
function date(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||isNaN(Date.parse(s+'T12:00:00Z'))||new Date(s+'T12:00:00Z').toISOString().slice(0,10)!==s)fail('Fecha no v\u00e1lida.');return s;}
function initial(){return {version:18,revision:0,records:[],events:[],receipts:{},preferences:{view:'personal',currency:'EUR',hideBalance:false,transferLimit:null,cardFrozen:true,onlineCard:false},connection:{provider:null,verifiedAt:null},balances:Object.fromEntries(currencies.map(c=>[c,null]))};}
function validate(kind,p){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Datos no v\u00e1lidos.');if(!kinds.includes(kind))fail('Tipo no admitido.');const c=kind==='contact'?null:currency(p.currency||'EUR');let out={kind};
 if(kind==='contact'){return {...out,name:text(p.name,80),handle:text(p.handle,120),favorite:!!p.favorite};}
 if(kind==='transfer'){return {...out,currency:c,recipient:text(p.recipient,120),amount:amount(p.amount,c),concept:text(p.concept,160),category:text(p.category||'Otros',40),status:'draft',fee:null};}
 if(kind==='exchange'){
  const target=currency(p.target);if(c===target)fail('Elige dos monedas diferentes.');
  const rate=text(String(p.rate),24);if(!/^\d{1,8}(?:[.,]\d{1,8})?$/.test(rate)||Number(rate.replace(',','.'))<=0)fail('Introduce un tipo de cambio positivo.');
  const n=amount(p.amount,c);const [ra,rb='']=rate.replace(',','.').split('.');
  const num=BigInt(ra+rb),den=10n**BigInt(rb.length);const a=BigInt(n)*num*10n**BigInt(scales[target]),b=den*10n**BigInt(scales[c]);
  const result=Number((a+b/2n)/b);if(!Number.isSafeInteger(result)||result<1||result>maxMinor)fail('Resultado fuera del intervalo.');
  return {...out,currency:c,target,amount:n,rate:rate.replace(',','.'),result,status:'estimate',fee:null,quotedAt:null};
 }
 if(kind==='invoice'){
  const qty=Number(p.quantity);if(!Number.isSafeInteger(qty)||qty<1||qty>100000)fail('Cantidad entera entre 1 y 100.000.');
  const unit=amount(p.unit,c),total=unit*qty;if(!Number.isSafeInteger(total)||total>maxMinor)fail('Total fuera del intervalo.');
  return {...out,currency:c,customer:text(p.customer,120),concept:text(p.concept,180),quantity:qty,unit,amount:total,due:date(p.due),status:'draft',paid:0};
 }
 if(kind==='goal'){return {...out,currency:c,name:text(p.name,80),amount:amount(p.amount,c),planned:amount(p.planned||'0',c,true),status:'planned'};}
 if(kind==='schedule'){
  if(!['once','weekly','monthly'].includes(p.frequency))fail('Frecuencia no admitida.');
  return {...out,currency:c,recipient:text(p.recipient,120),concept:text(p.concept,160),amount:amount(p.amount,c),due:date(p.due),frequency:p.frequency,status:'reminder',autoPay:false};
 }
 if(kind==='expense'){return {...out,currency:c,merchant:text(p.merchant,120),concept:text(p.concept,160),amount:amount(p.amount,c),date:date(p.date),category:text(p.category||'Otros',40),evidence:text(p.evidence,200),status:'recorded',source:'manual-unverified'};}
}
function apply(old,cmd,now=new Date().toISOString()){
 if(!old||old.version!==18)fail('Formato de datos incompatible.');
 if(!cmd||typeof cmd.key!=='string'||!/^[A-Za-z0-9-]{8,80}$/.test(cmd.key))fail('Falta referencia de operaci\u00f3n.');
 const signature=JSON.stringify({...cmd,key:undefined,expectedRevision:undefined});
 if(Object.hasOwn(old.receipts,cmd.key)){if(old.receipts[cmd.key].signature!==signature)fail('La referencia ya se us\u00f3 con otros datos.');return {state:old,record:old.records.find(r=>r.id===old.receipts[cmd.key].id),replayed:true};}
 if(cmd.expectedRevision!==old.revision)fail('Los datos cambiaron. Actualiza antes de guardar.');
 const s=structuredClone(old);let record;
 if(s.records.length>=3000||s.events.length>=15000)fail('L\u00edmite de registros alcanzado. Exporta y revisa el archivo.');
 if(cmd.type==='create'){
  if(cmd.id!==undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cmd.id))fail('Referencia no v\u00e1lida.');
  record={...validate(cmd.kind,cmd.data),id:cmd.id||id(),createdAt:now,updatedAt:now};
  if(s.records.some(r=>r.id===record.id))fail('Referencia duplicada.');
  if(record.kind==='contact'&&s.records.some(r=>r.kind==='contact'&&r.handle.toLowerCase()===record.handle.toLowerCase()))fail('El contacto ya existe.');
  if(record.kind==='goal'&&record.planned>record.amount)fail('La cantidad prevista no puede superar el objetivo.');
  if(record.kind==='transfer'&&s.preferences.transferLimit!==null&&record.currency==='EUR'&&record.amount>s.preferences.transferLimit)fail('Supera el l\u00edmite de preparaci\u00f3n configurado.');
  if(['invoice','expense'].includes(record.kind)){const aggregate=s.records.filter(r=>r.kind===record.kind&&r.currency===record.currency).reduce((a,r)=>a+BigInt(r.amount),BigInt(record.amount));if(aggregate>BigInt(Number.MAX_SAFE_INTEGER))fail('El total supera la precisi\u00f3n admitida.');}
  s.records.push(record);
 }else if(cmd.type==='transition'){
  record=s.records.find(r=>r.id===cmd.id);if(!record)fail('Registro no encontrado.');
  const transitions={invoice:{draft:['pending','cancelled'],pending:['cancelled']},transfer:{draft:['reviewed','cancelled'],reviewed:['cancelled']},schedule:{reminder:['paused','cancelled'],paused:['reminder','cancelled']},goal:{planned:['cancelled']}};
  if(!transitions[record.kind]?.[record.status]?.includes(cmd.status))fail('Cambio de estado no permitido. No se ha ejecutado ning\u00fan pago.');
  record.status=cmd.status;record.updatedAt=now;
 }else if(cmd.type==='favorite'){
  record=s.records.find(r=>r.id===cmd.id&&r.kind==='contact');if(!record)fail('Contacto no encontrado.');record.favorite=!record.favorite;
 }else if(cmd.type==='preferences'){
  const p=cmd.data;if(p.currency!==undefined)s.preferences.currency=currency(p.currency);
  if(p.view!==undefined){if(!['personal','business'].includes(p.view))fail('Vista no admitida.');s.preferences.view=p.view;}
  for(const k of ['hideBalance','cardFrozen','onlineCard'])if(p[k]!==undefined){if(typeof p[k]!=='boolean')fail('Preferencia no v\u00e1lida.');s.preferences[k]=p[k];}
  if(p.transferLimit!==undefined)s.preferences.transferLimit=p.transferLimit===''?null:amount(p.transferLimit,'EUR');
 }else if(cmd.type==='execute'||cmd.type==='deposit'||cmd.type==='paid')fail('No hay un proveedor financiero conectado. No se mueve ni se acredita dinero.');
 else fail('Acci\u00f3n no admitida.');
 s.revision++;s.events.push({id:id(),at:now,type:cmd.type,recordId:record?.id||null,kind:record?.kind||'preferences'});
 s.receipts[cmd.key]={signature,id:record?.id||null};
 return {state:s,record,replayed:false};
}
function analytics(s,c='EUR',month=''){
 const expenses=s.records.filter(r=>r.kind==='expense'&&r.currency===c&&(!month||r.date.startsWith(month)));
 const categories={};let total=0;for(const e of expenses){total+=e.amount;categories[e.category]=(categories[e.category]||0)+e.amount;}
 const invoices=s.records.filter(r=>r.kind==='invoice'&&r.currency===c&&r.status==='pending');
 return {total,count:expenses.length,categories,pending:invoices.reduce((a,r)=>a+r.amount,0),verifiedIncome:null};
}
function csv(rows,numericColumns=[]){
 const cell=(value,index)=>{const s=String(value??'');const n=numericColumns.includes(index)&&/^-?\d+(?:\.\d+)?$/.test(s);const safe=n?s:s.replace(/^(?:\s*[=+\-@]|[\t\r\n])/ ,"'$&");return '"'+safe.replaceAll('"','""')+'"';};return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n');}
const api={currencies,scales,kinds,amount,format,raw,date,initial,validate,apply,analytics,csv,id};
if(typeof module!=='undefined')module.exports=api;root.SolCore=api;
})(solScope);

/* Sol Bank prototype ledger. Isolated from bank providers and the v18 workspace.
 * Integers in minor units; paired postings; revision checks; idempotent commands.
 * This module NEVER executes a bank payment or certifies customer funds. */
(function(root){
'use strict';
const B=root.SolCore,clone=x=>structuredClone(x),fail=m=>{throw Error(m);};
const seeds={
 jesus:{name:'Jes\u00fas Loureiro',EUR:278000072,USD:430000038,CUP:1200000027,BTC:2518472635,SOL:500000064},
 david:{name:'David',EUR:278000049,USD:430000081,CUP:1200000068,BTC:2516384271,SOL:500000053},
 luis:{name:'Luis Garc\u00eda',EUR:87550,USD:12028,CUP:1500073,BTC:10372648,SOL:250019}
};
const stamp=()=>new Date().toISOString();
function initial(){const s=B.initial();s.prototypeVersion=19;s.wallet={active:'jesus',accounts:{},ledger:[],approvalLimit:null};
 for(const [key,p] of Object.entries(seeds))s.wallet.accounts[key]={name:p.name,balances:Object.fromEntries(B.currencies.map(c=>[c,p[c]])),card:{frozen:false,online:true,limitEUR:null}};
 for(const [i,[key,p]] of Object.entries(seeds).entries())s.records.push({kind:'contact',id:'00000000-0000-4000-8000-00000000000'+i,name:p.name,handle:key,favorite:key==='david',createdAt:stamp(),status:'contact'});
 return s;
}
function account(s,key=s.wallet.active){const a=s.wallet.accounts[key];if(!a)fail('Cuenta del prototipo no encontrada.');return a;}
function resolve(s,raw){const text=String(raw||'').trim().toLowerCase();const match=Object.entries(s.wallet.accounts).find(([k,a])=>k===text||a.name.toLowerCase()===text);if(!match)fail('Selecciona una cuenta disponible del prototipo. No hay transferencias externas conectadas.');return match[0];}
function reserved(s,c,key=s.wallet.active){return s.records.reduce((t,r)=>t+(r.owner===key&&r.currency===c?(r.kind==='goal'?r.held||0:r.kind==='transfer'&&r.status==='approval'?r.amount:0):0),0);}
function pending(s,c,key=s.wallet.active){return s.records.filter(r=>r.owner===key&&r.currency===c&&r.status==='approval').reduce((t,r)=>t+r.amount,0);}
function available(s,c,key=s.wallet.active){return account(s,key).balances[c]-reserved(s,c,key);}
function enough(s,key,c,n){if(!Number.isSafeInteger(n)||n<=0)fail('Importe no v\u00e1lido.');if(available(s,c,key)<n)fail('Saldo disponible insuficiente. No se ha descontado dinero.');}
function post(s,record,lines,now){
 const sums={};for(const l of lines){if(!B.currencies.includes(l.currency)||!Number.isSafeInteger(l.delta))fail('Asiento no v\u00e1lido.');sums[l.currency]=(sums[l.currency]||0)+l.delta;}
 if(Object.values(sums).some(x=>x!==0))fail('Asiento desequilibrado.');
 for(const l of lines){if(l.account==='system')continue;const a=account(s,l.account);const n=a.balances[l.currency]+l.delta;if(!Number.isSafeInteger(n)||n<0||n>9000000000000)fail('Saldo fuera del intervalo.');a.balances[l.currency]=n;}
 const e={id:B.id(),recordId:record.id,at:now,postingDate:new Date(now).toLocaleDateString('sv-SE'),lines};s.wallet.ledger.push(e);record.postings=(record.postings||[]).concat(e.id);
}
function move(s,r,from,to,c,n,now){enough(s,from,c,n);post(s,r,[{account:from,currency:c,delta:-n},{account:to,currency:c,delta:n}],now);}
function newRecord(s,data,actor,now){const r={...data,id:B.id(),owner:actor,createdAt:now,updatedAt:now};s.records.push(r);return r;}
function record(s,id){const r=s.records.find(x=>x.id===id);if(!r)fail('Registro no encontrado.');return r;}
function mine(s,r,actor){if(r.owner!==actor)fail('Esta acci\u00f3n corresponde a la cuenta que cre\u00f3 el registro.');}
function nextDate(date,frequency,anchor){const d=new Date(date+'T12:00:00Z');if(frequency==='weekly')d.setUTCDate(d.getUTCDate()+7);else{d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);const max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(anchor||Number(date.slice(-2)),max));}return d.toISOString().slice(0,10);}
function apply(old,cmd,now=stamp()){
 if(old.prototypeVersion!==19||!old.wallet)fail('Este motor solo admite el prototipo v19, nunca fondos bancarios.');
 if(!cmd||typeof cmd.key!=='string'||!/^[A-Za-z0-9-]{8,80}$/.test(cmd.key))fail('Falta referencia de operaci\u00f3n.');
 const signature=JSON.stringify({...cmd,key:undefined,expectedRevision:undefined});
 if(Object.hasOwn(old.receipts,cmd.key)){if(old.receipts[cmd.key].signature!==signature)fail('Referencia reutilizada con datos diferentes.');return {state:old,record:old.records.find(r=>r.id===old.receipts[cmd.key].id),replayed:true};}
 if(cmd.expectedRevision!==old.revision)fail('Los datos cambiaron en otra pesta\u00f1a. Revisa de nuevo antes de confirmar.');
 if(old.records.length>=3000||old.events.length>=15000)fail('L\u00edmite de registros alcanzado. Exporta una copia.');
 const s=clone(old),actor=s.wallet.active;let r;
 if(cmd.type==='create'&&cmd.kind!=='contact'){
  const v=B.validate(cmd.kind,cmd.data);r=newRecord(s,v,actor,now);r.source='private-prototype';
  if(v.kind==='transfer'){
   r.recipientAccount=resolve(s,v.recipient);if(r.recipientAccount===actor)fail('Elige otra persona. Para tus cuentas utiliza Cambiar.');r.recipient=account(s,r.recipientAccount).name;r.fee=0;
   if(s.preferences.transferLimit!==null&&v.currency==='EUR'&&v.amount>s.preferences.transferLimit)fail('Supera el l\u00edmite por operaci\u00f3n configurado.');
   enough(s,actor,v.currency,v.amount);
   if(s.preferences.view==='business'&&s.wallet.approvalLimit!==null&&v.currency==='EUR'&&v.amount>=s.wallet.approvalLimit){r.status='approval';}
   else{move(s,r,actor,r.recipientAccount,v.currency,v.amount,now);r.status='completed';}
  }else if(v.kind==='exchange'){
   enough(s,actor,v.currency,v.amount);r.fee=0;r.quotedAt=now;r.quoteSource='manual-prototype';
   post(s,r,[{account:actor,currency:v.currency,delta:-v.amount},{account:'system',currency:v.currency,delta:v.amount},{account:'system',currency:v.target,delta:-v.result},{account:actor,currency:v.target,delta:v.result}],now);r.status='completed';
  }else if(v.kind==='invoice'){const payer=resolve(s,v.customer);if(payer===actor)fail('Selecciona otra cuenta como pagador.');r.customer=account(s,payer).name;r.status='pending';r.paid=0;}
  else if(v.kind==='goal'){if(v.planned>v.amount)fail('La reserva supera la meta.');if(v.planned)enough(s,actor,v.currency,v.planned);r.held=v.planned;r.status='active';}
  else if(v.kind==='schedule'){r.recipientAccount=resolve(s,v.recipient);r.recipient=account(s,r.recipientAccount).name;r.status='scheduled';r.anchor=Number(v.due.slice(-2));r.lastExecution=null;r.autoPay=false;}
  else if(v.kind==='expense'){
   const card=account(s).card;if(card.frozen)fail('Tarjeta bloqueada. Desbloqu\u00e9ala antes de comprar.');if(cmd.data.online==='true'&&!card.online)fail('Pagos por internet desactivados.');
   if(v.currency==='EUR'&&card.limitEUR!==null&&v.amount>card.limitEUR)fail('La compra supera el l\u00edmite de tarjeta.');move(s,r,actor,'system',v.currency,v.amount,now);r.status='completed';r.online=cmd.data.online==='true';
  }
 }else if(cmd.type==='wallet-account'){account(s,cmd.account);s.wallet.active=cmd.account;}
 else if(cmd.type==='wallet-card'){
  const a=account(s);for(const k of ['frozen','online'])if(cmd.data[k]!==undefined){if(typeof cmd.data[k]!=='boolean')fail('Control de tarjeta no v\u00e1lido.');a.card[k]=cmd.data[k];}
  if(cmd.data.limitEUR!==undefined)a.card.limitEUR=cmd.data.limitEUR===''?null:B.amount(cmd.data.limitEUR,'EUR');
 }else if(cmd.type==='wallet-rule'){s.wallet.approvalLimit=cmd.amount===''?null:B.amount(cmd.amount,'EUR');}
 else if(cmd.type==='wallet-approve'){
  r=record(s,cmd.id);if(r.kind!=='transfer'||r.status!=='approval')fail('No hay aprobaci\u00f3n pendiente.');if(r.owner===actor)fail('Otra cuenta debe revisar esta operaci\u00f3n.');
  r.status='completed';move(s,r,r.owner,r.recipientAccount,r.currency,r.amount,now);r.approvedBy=actor;
 }else if(cmd.type==='wallet-pay-invoice'){
  r=record(s,cmd.id);if(r.kind!=='invoice'||!['pending','partial'].includes(r.status))fail('La solicitud no admite pagos.');if(actor===r.owner)fail('Abre la vista del pagador para autorizar el cobro.');
  if(resolve(s,r.customer)!==actor)fail('La solicitud corresponde a otro pagador.');const n=B.amount(cmd.amount,r.currency);if(n>r.amount-r.paid)fail('El pago supera el importe pendiente.');
  move(s,r,actor,r.owner,r.currency,n,now);r.paid+=n;r.status=r.paid===r.amount?'paid':'partial';
 }else if(cmd.type==='wallet-goal'){
  r=record(s,cmd.id);mine(s,r,actor);if(r.kind!=='goal'||r.status==='cancelled')fail('Apartado no disponible.');const n=B.amount(cmd.amount,r.currency);
  if(cmd.direction==='add'){enough(s,actor,r.currency,n);if(r.held+n>r.amount)fail('La reserva supera la meta.');r.held+=n;}else if(cmd.direction==='release'){if(n>r.held)fail('El importe supera lo reservado.');r.held-=n;}else fail('Acci\u00f3n no v\u00e1lida.');
 }else if(cmd.type==='wallet-schedule-run'){
  r=record(s,cmd.id);mine(s,r,actor);if(r.kind!=='schedule'||!['scheduled','failed'].includes(r.status))fail('Programaci\u00f3n no activa.');if(r.due>new Date(now).toLocaleDateString('sv-SE'))fail('La fecha todav\u00eda no ha llegado.');
  const to=resolve(s,r.recipient);if(to===actor)fail('Elige otro destinatario.');
  if(available(s,r.currency,actor)<r.amount){r.status='failed';r.failure='Saldo insuficiente';}
  else {move(s,r,actor,to,r.currency,r.amount,now);r.lastExecution=now;r.executionCount=(r.executionCount||0)+1;r.failure=null;if(r.frequency==='once')r.status='completed';else {const next=nextDate(r.due,r.frequency,r.anchor);r.due=next;r.status='scheduled';}}
 }else if(cmd.type==='market-credit'){
  r=record(s,cmd.id);mine(s,r,actor);const n=cmd.cents,previous=r.creditedCents||0;
  if(r.kind!=='expense'||r.status!=='completed'||!Number.isSafeInteger(n)||n<=0||previous+n>r.amount)fail('Devolución no válida.');
  post(s,r,[{account:'system',currency:r.currency,delta:-n},{account:actor,currency:r.currency,delta:n}],now);r.creditedCents=previous+n;if(r.creditedCents===r.amount)r.status='refunded';
 }else if(cmd.type==='wallet-refund'){
  r=record(s,cmd.id);mine(s,r,actor);if(r.kind!=='expense'||r.status!=='completed')fail('La compra no admite otra devoluci\u00f3n.');post(s,r,[{account:'system',currency:r.currency,delta:-r.amount},{account:actor,currency:r.currency,delta:r.amount}],now);r.status='refunded';
 }else if(cmd.type==='transition'){
  r=record(s,cmd.id);mine(s,r,actor);
  const allowed={invoice:{pending:['cancelled'],partial:['cancelled']},transfer:{approval:['cancelled']},goal:{active:['cancelled']},schedule:{scheduled:['paused','cancelled'],failed:['paused','cancelled'],paused:['scheduled','cancelled']}};
  if(!allowed[r.kind]?.[r.status]?.includes(cmd.status))fail('Cambio de estado no permitido.');r.status=cmd.status;if(r.kind==='goal'&&cmd.status==='cancelled')r.held=0;
 }else{
  const out=B.apply(old,cmd,now);out.state.prototypeVersion=19;if(out.record&&!out.record.owner)out.record.owner=actor;return out;
 }
 if(r)r.updatedAt=now;s.revision++;s.events.push({id:B.id(),at:now,type:cmd.type,recordId:r?.id||null,kind:r?.kind||'control',actor});s.receipts[cmd.key]={signature,id:r?.id||null};
 const findings=audit(s);if(findings.length)fail('Control contable: '+findings.join(', '));return {state:s,record:r,replayed:false};
}
function audit(s){
 const errs=[];if(s.prototypeVersion!==19||!s.wallet?.accounts||!Array.isArray(s.wallet.ledger))return ['Formato incompatible'];
 if(!Array.isArray(s.records)||!Array.isArray(s.events)||!s.preferences||!s.receipts||!Number.isSafeInteger(s.revision)||s.revision<0||!s.wallet.accounts[s.wallet.active])return ['Estructura incompleta'];
 const ids=new Set();for(const r of s.records){if(typeof r.id!=='string'||ids.has(r.id))errs.push('Referencia repetida');ids.add(r.id);if(r.kind!=='contact'&&!s.wallet.accounts[r.owner])errs.push('Propietario no valido');if(r.amount!==undefined&&(!Number.isSafeInteger(r.amount)||r.amount<=0||!B.currencies.includes(r.currency)))errs.push('Importe no valido');if(r.kind==='goal'&&(!Number.isSafeInteger(r.held)||r.held<0||r.held>r.amount))errs.push('Reserva no valida');if(r.kind==='invoice'&&(!Number.isSafeInteger(r.paid)||r.paid<0||r.paid>r.amount))errs.push('Cobro no valido');}
 if(errs.length)return errs;
 const expected=Object.fromEntries(Object.entries(seeds).map(([a,v])=>[a,Object.fromEntries(B.currencies.map(c=>[c,v[c]]))]));
 for(const e of s.wallet.ledger){const sums={};for(const l of e.lines){if(!B.currencies.includes(l.currency)||!Number.isSafeInteger(l.delta))errs.push('Asiento no entero');sums[l.currency]=(sums[l.currency]||0)+l.delta;if(l.account!=='system'){if(!expected[l.account]){errs.push('Cuenta ajena');continue;}expected[l.account][l.currency]+=l.delta;}}if(Object.values(sums).some(x=>x!==0))errs.push('Asiento desequilibrado');}
 for(const [a,v] of Object.entries(expected))for(const c of B.currencies){const n=s.wallet.accounts[a]?.balances[c];if(n!==v[c]||!Number.isSafeInteger(n)||n<0)errs.push(a+'/'+c+' no concilia');if(available(s,c,a)<0)errs.push(a+'/'+c+' disponible negativo');}
 return errs;
}
function analytics(s,c='EUR',month=''){
 const actor=s.wallet.active,byId=new Map(s.records.map(r=>[r.id,r])),categories={},purchases=new Set();let total=0,incoming=0,outgoing=0;
 for(const e of s.wallet.ledger){const day=e.postingDate||new Date(e.at).toLocaleDateString('sv-SE');if(month&&!day.startsWith(month))continue;
  const r=byId.get(e.recordId);if(!r||r.kind==='exchange')continue;
  for(const l of e.lines){if(l.account!==actor||l.currency!==c)continue;if(l.delta>0)incoming+=l.delta;else outgoing-=l.delta;
   if(r.kind==='expense'){total-=l.delta;categories[r.category]=(categories[r.category]||0)-l.delta;if(l.delta<0)purchases.add(r.id);}}}
 const pending=s.records.filter(r=>r.kind==='invoice'&&r.owner===actor&&r.currency===c&&['pending','partial'].includes(r.status)).reduce((acc,r)=>acc+r.amount-r.paid,0);
 return {total,count:purchases.size,categories,pending,incoming,outgoing,verifiedIncome:null};
}
root.SolCore={...B,initial,apply,analytics,account,resolve,reserved,pending,available,audit,seeds,nextDate};
if(typeof module!=='undefined')module.exports=root.SolCore;
})(solScope);

export const core=solScope.SolCore;
