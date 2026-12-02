import {tiendas} from './canal-modelo.js';

// Only the identified loopback pilot receives sign-in or shipment data. A file never fetches.
const local=()=>location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);
const roles={store:['store_a','store_b'],driver:['driver_a','driver_b'],buyer:['buyer']};
const names={store_a:'Tienda amaCuba',store_b:'Tienda Mercado Verde',driver_a:'Repartidor A · bicicleta',driver_b:'Repartidor B',buyer:'Comprador'};
const status={offered:'Ofertado',assigned:'Asignado',picked_up:'Recogido · en camino',delivered:'Entregado'};
const title={driver:'Bandeja compartida de reparto',store:'Publicación de paquetes de tienda',buyer:'Comprobante del reparto compartido'};
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const form=(op,caption,fields='',id='')=>`<form class="ops-form" data-op="${op}" data-id="${h(id)}" autocomplete="off">${fields}<button type="submit" class="button button-secondary">${caption}</button></form>`;
const sourcePattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const cardOK=j=>j&&typeof j.id==='string'&&j.id&&typeof j.order_ref==='string'&&typeof j.job_ref==='string'&&Object.hasOwn(status,j.status);
async function api(path,body){
  if(!local())throw Error('Solo disponible en el piloto local.');
  const r=await fetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'El servidor rechazó la petición.'),{status:r.status});return d;
}
const must=r=>{if(!r.ok)throw Error(r.error?.message||'No se guardó la referencia local.');return r.data;};
export const channelSlot=(kind,scope='')=>`<section class="panel" aria-label="${local()?title[kind]:'Simulación de este navegador'}" data-channel-panel="${kind}" data-scope="${h(scope)}"></section>`;
let active,detected=false;
export function mountChannel(sim){
  const root=document.querySelector('[data-channel-panel]');if(!root){active=null;return;}
  const {channelPanel:kind,scope}=root.dataset,key=kind+':'+scope;
  if(active?.key!==key)active={key,role:null,jobs:null,receipt:null,busy:false,msg:''};
  const s=active;
  function localJobs(){return sim.snapshot.deliveryJobs.filter(j=>j.kind==='retail'&&j.orderId===scope&&j.channel);}
  function offers(){
    const state=sim.snapshot,seller=tiendas[s.role];
    if(scope!==seller)return '<p>La tienda identificada no coincide con la vista de ejemplo. Selecciona su tienda en la maqueta.</p>';
    return state.orders.filter(o=>o.mode==='delivery'&&o.sellerOrders.some(sub=>sub.sellerId===seller&&sub.status==='ready')).map(o=>{
      const j=state.deliveryJobs.find(j=>j.kind==='retail'&&j.orderId===o.id&&j.sellerId===seller&&j.status!=='cancelled');
      if(j&&(j.status!=='offered'||j.channel?.id))return '';
      return form('publish',j?.channel?'Reintentar publicación del mismo encargo':'Publicar este paquete',`<strong>Pedido ${h(o.id)}${j?' · '+h(j.id):''}</strong><small>Se enviarán referencias, zonas, peso, tamaño y direcciones de prueba. Se retira de la asignación simulada, sin otro cargo.</small>`,o.id);
    }).join('')||'<p>No hay paquetes preparados pendientes de publicación.</p>';
  }
  function card(j){
    let action='';
    if(kind==='driver'&&j.status==='offered')action=form('accept','Aceptar encargo','',j.id);
    if(kind==='driver'&&j.driver===s.role&&['assigned','picked_up'].includes(j.status)){
      const pick=j.status==='assigned';action=`<p>Recogida: ${h(j.pickup)}<br>Destino: ${h(j.address)}</p>`+form(pick?'pickup':'deliver',pick?'Confirmar recogida':'Confirmar entrega',`<label>${pick?'Prueba facilitada por la tienda':'Prueba facilitada por el comprador'}<input name="proof" required maxlength="80" autocomplete="off" spellcheck="false"></label>`,j.id);
    }
    if(kind==='store'&&j.pickup_code&&j.status==='assigned')action=`<p>Da al repartidor esta prueba al recoger: <strong data-pickup-code>${h(j.pickup_code)}</strong></p>`;
    if(kind==='buyer'&&j.delivery_code&&j.status==='picked_up')action=`<p>Solo después de recibir el paquete, da al repartidor esta prueba: <strong data-delivery-code>${h(j.delivery_code)}</strong></p>`;
    return `<article class="ops-card" data-server-id="${h(j.id)}"><h3>${h(status[j.status])} · ${h(j.job_ref)}</h3><p>Pedido ${h(j.order_ref)} · ${h(j.seller)} · ${h(j.pickup_zone)} → ${h(j.zone)} · ${h(j.grams)} g · ${h(({small:'Pequeño',medium:'Mediano',large:'Grande'})[j.size])}</p><small>Referencia del servidor: ${h(j.id)}</small>${action}</article>`;
  }
  function buyer(){
    return localJobs().map(j=>form('receipt','Consultar este paquete',`<strong>${h(j.orderId)} · ${h(j.id)}</strong><details><summary>Conservar comprobante privado para otro navegador</summary><p>Guarda esta referencia de forma privada: <code>${h(j.channel.source)}</code>. No es el código de entrega.</p></details>`,j.id)).join('')+form('lookup','Consultar por referencia','<label>Comprobante privado de origen<input name="source" required maxlength="36" autocomplete="off" spellcheck="false"></label>')+(s.receipt?card(s.receipt):'');
  }
  function paint(){
    if(active!==s)return;
    const el=document.querySelector('[data-channel-panel]');if(!el||el.dataset.channelPanel!==kind||el.dataset.scope!==scope)return;
    if(!detected){el.innerHTML='<p><strong>Simulación de este navegador.</strong> Sin bandeja compartida confirmada. No se envían ofertas desde el archivo portátil.</p>';return;}
    let body=s.role?`<p>Sesión del servidor: <strong>${h(names[s.role])}</strong></p>${form('logout','Salir del canal')}`:form('login','Entrar al canal',`<label>Cuenta local<select name="role">${roles[kind].map(r=>`<option value="${r}">${names[r]}</option>`).join('')}</select></label><label>Código de acceso del piloto<input type="password" name="code" required maxlength="256" autocomplete="off"></label>`);
    if(s.role){if(kind==='buyer')body+=buyer();else{if(kind==='store'&&s.jobs!==null)body+=offers();body+=form('refresh','Actualizar bandeja')+(s.jobs===null?'<p>Sin lectura vigente. Actualiza la bandeja.</p>':s.jobs.length?s.jobs.map(card).join(''):'<p>No hay encargos disponibles para esta cuenta.</p>');}}
    el.innerHTML=`<p class="eyebrow">Canal local con identificación</p><h2>${title[kind]}</h2><p>Custodia entre sesiones del mismo servidor. Actualiza para ver cambios. El pago es simulado; aquí no se cobra ni se liquida un saldo.</p>${body}<p role="status">${h(s.busy?'Esperando al servidor…':s.msg)}</p>`;
    if(s.busy)el.querySelectorAll('button,input,select').forEach(e=>e.disabled=true);
  }
  async function refresh(){
    const d=await api('market-jobs');if(!Array.isArray(d.jobs)||!d.jobs.every(cardOK))throw Error('Bandeja no verificable.');
    s.jobs=d.jobs.filter(j=>kind==='store'?j.seller===tiendas[s.role]:j.status==='offered'||j.driver===s.role);
  }
  async function execute(op,id,values){
    if(op==='login'){
      if(!roles[kind].includes(values.role))throw Error('Cuenta no válida para esta pantalla.');
      const d=await api('login',{role:values.role,code:values.code});if(d.role!==values.role)throw Error('Identidad no confirmada.');s.role=d.role;
      if(kind!=='buyer')await refresh();return;
    }
    if(!s.role||(await api('state')).role!==s.role)throw Object.assign(Error('La sesión ha cambiado. Identifícate de nuevo.'),{status:401});
    if(op==='logout'){const d=await api('logout',{});if(d.ok!==true)throw Error('Salida no confirmada.');s.role=null;s.jobs=s.receipt=null;return;}
    if(op==='refresh'){await refresh();return;}
    if(op==='receipt'||op==='lookup'){
      s.receipt=null;const j=op==='receipt'&&localJobs().find(x=>x.id===id);const source=j?j.channel.source:values.source?.trim();
      if(!sourcePattern.test(source||''))throw Error('El comprobante privado debe ser una referencia completa.');
      const r=await api('market-receipt',{source});if(!cardOK(r)||(j&&(r.job_ref!==j.id||r.order_ref!==j.orderId||r.seller!==j.sellerId||(j.channel.id&&r.id!==j.channel.id))))throw Error('El recibo no corresponde al encargo.');s.receipt=r;return;
    }
    if(op==='publish'){
      if(kind!=='store'||scope!==tiendas[s.role])throw Error('Solo la tienda titular puede publicar.');
      const j=must(sim.createRetailDelivery(id,scope)),payload=must(sim.reserveChannel(j.id,s.role));
      const saved=JSON.parse(localStorage.getItem('kubamarket-integrada-v1'));if(!saved?.deliveryJobs.some(v=>v.id===j.id&&v.channel?.source===payload.source))throw Error('No se pudo conservar el comprobante en este navegador.');
      const requestId=saved.deliveryJobs.find(v=>v.id===j.id).channel.requestId;
      const ack=await api('action',{action:'market_publish',data:{...payload,request_id:requestId}});if(ack.ok!==true||!ack.id||ack.status!=='offered')throw Error('Acuse de publicación no verificable.');
      await refresh();if(!s.jobs.some(v=>v.id===ack.id&&v.job_ref===j.id&&v.order_ref===id&&v.seller===scope))throw Error('El encargo no figura en la bandeja de su tienda.');
      must(sim.linkChannel(j.id,payload.source,ack.id));s.msg='Publicación confirmada por el servidor.';return;
    }
    const after={accept:'assigned',pickup:'picked_up',deliver:'delivered'}[op];if(kind!=='driver'||!after)throw Error('Acción no permitida.');
    const ack=await api('action',{action:'market_'+op,data:{id,request_id:op+'-'+id,...(op==='accept'?{}:{proof:values.proof})}});
    if(ack.ok!==true||ack.id!==id||ack.status!==after)throw Error('El acuse no coincide con el encargo y la fase.');
    await refresh();if(!s.jobs.some(j=>j.id===id&&j.driver===s.role&&j.status===after))throw Error('La bandeja no confirma el cambio.');s.msg='Cambio confirmado por el servidor.';
  }
  root.onsubmit=async e=>{
    const f=e.target.closest('form[data-op]');if(!f)return;e.preventDefault();e.stopPropagation();if(s.busy||!detected)return;
    const {op,id}=f.dataset,values=Object.fromEntries(new FormData(f));s.busy=true;s.msg='';paint();
    try{await execute(op,id,values);}catch(err){
      if(err.status===401){s.role=null;s.jobs=null;}else if(!err.status||op==='refresh'){s.jobs=null;}
      if(s.role&&kind==='driver'&&['accept','pickup','deliver'].includes(op)&&[400,403].includes(err.status)){
        s.jobs=null;try{await refresh();}catch(readError){if(readError.status===401)s.role=null;}
      }
      if(op==='logout'){s.role=null;s.jobs=null;}s.receipt=null;s.msg='Sin confirmación. '+(err.message==='Failed to fetch'?'No hubo respuesta. Revisa la bandeja antes de reintentar.':err.message);
    }finally{s.busy=false;paint();}
  };
  paint();if(local()&&!detected&&!s.probing){s.probing=true;api('pilot').then(d=>{if(d.app==='kubamarket-piloto-local'){detected=true;paint();}}).catch(()=>{}).finally(()=>{s.probing=false;});}
}
