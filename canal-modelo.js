import {SolMarket} from './sol-market.js';

export const tiendas = Object.freeze({store_a:'amacuba',store_b:'mercado-verde'});
// La maqueta conserva la referencia, nunca credenciales, pruebas ni saldos del canal.
export class ChannelMarket extends SolMarket {
  reserveChannel(id,role){
    return this._run('canal.reservar',{id},()=>{
      const j=this._job(id);
      if(!Object.hasOwn(tiendas,role)||tiendas[role]!==j.sellerId||j.kind!=='retail')throw Error('Esta tienda no puede publicar ese paquete.');
      if(j.status!=='offered'||j.courierId||!super._jobCanDispatch(j))throw Error('Se necesita una oferta de tienda preparada, con pago simulado disponible y sin asignar.');
      const grams=Math.round(j.weightKg*1000);
      if(grams<1||grams>80000||[j.pickup.address,j.recipient.address].some(a=>!a?.trim()||a.length>240||/[\p{C}\p{Zl}\p{Zp}]/u.test(a)))throw Error('El piloto admite hasta 80 kg y direcciones de prueba de una línea, de hasta 240 caracteres. No se ha transferido el encargo.');
      j.channel ||= {source:crypto.randomUUID()};
      j.channel.requestId ||= crypto.randomUUID(); // Never put the private receipt token in server idempotency keys.
      return {source:j.channel.source,order_ref:j.orderId,job_ref:j.id,seller:j.sellerId,pickup_zone:j.pickupZoneId,zone:j.zoneId,grams,size:j.size,pickup:j.pickup.address,address:j.recipient.address};
    });
  }
  linkChannel(id,source,serverId){
    return this._run('canal.enlazar',{id,serverId},()=>{
      const j=this._job(id);
      if(j.channel?.source!==source||!serverId||(j.channel.id&&j.channel.id!==serverId))throw Error('El acuse no corresponde al encargo reservado.');
      j.channel.id=serverId;return {id};
    });
  }
  _jobCanDispatch(job){return !job.channel&&super._jobCanDispatch(job);}
  _cancelJob(job,reason){if(job.channel)throw Error('La custodia corresponde al canal local; no se puede cancelar desde la simulación.');return super._cancelJob(job,reason);}
}
