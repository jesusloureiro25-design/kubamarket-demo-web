/* One browser writer per market workspace. Acquire before reading/seeding localStorage.
   Handover navigates the previous document away; its timers cannot write after release. */
export function marketTurn(){
 const root=document.getElementById('app'), key='kubamarket-integrada-v1', pause=key+':turn-paused';
 const panel=(message,action)=>{const section=document.createElement('section');section.className='empty-state';const h=document.createElement('h1');h.textContent='Compra abierta en otra pestaña';const text=document.createElement('p');text.setAttribute('role','status');text.textContent=message;section.append(h,text);if(action){const btn=document.createElement('button');btn.id='take-control';btn.className='button button-yellow';btn.textContent='Continuar en esta pestaña';btn.onclick=()=>{btn.disabled=true;text.textContent='Esperando a la otra pestaña. Si no responde, ciérrala. No se realizará ningún pago automático.';action();};section.append(btn);}root.replaceChildren(section);};
 return new Promise(resolve=>{
  let owner=false,changing=false,channel;
  const fail=()=>{root.textContent='No se pueden guardar compras con seguridad en este navegador. Abre esta maqueta en una ventana normal de Edge desde el archivo local o la dirección local indicada.';};
  if(!navigator.locks?.request){fail();return;}
  try{channel=new BroadcastChannel(key+':turn');}catch{/* Close the current writer to transfer on browsers without a channel. */}
  if(channel)channel.onmessage=e=>{if(owner&&!changing&&e.data==='take'){changing=true;try{sessionStorage.setItem(pause,'1');}catch{/* lock still protects ordering */}location.reload();}};
  const hold=lock=>{if(!lock){waiting();return;}owner=true;resolve();return new Promise(()=>{});};
  const waiting=()=>panel('Solo una pestaña puede cambiar el carrito y el saldo. Si continúas aquí, la otra quedará en pausa. Revisa el carrito actualizado antes de confirmar.',()=>{navigator.locks.request(key,hold).catch(fail);channel?.postMessage('take');});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  let paused=false;try{paused=sessionStorage.getItem(pause)==='1';sessionStorage.removeItem(pause);}catch{}
  if(paused)waiting();else navigator.locks.request(key,{ifAvailable:true},hold).catch(fail);
 });
}
