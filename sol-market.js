import { FoundationSimulation } from './foundation.js';
import {core} from './sol-core.js';
// Replica de prueba aislada; jamás se leen las cuentas de la app independiente.
const demo=()=>{const w=core.initial();w.wallet.active='luis';return w;};
export class SolMarket extends FoundationSimulation {
 solAvailable(currency){return this._state.solWallet?core.available(this._state.solWallet,currency):core.seeds.luis[currency];}
 checkoutSol({recipient,idempotencyKey}){
  const st=this._state,cart=structuredClone(st.cart);cart.currency=st.shoppingContext.currency;
  const prev=st.idempotency['sol.checkout:'+idempotencyKey];if(prev&&!cart.items.length)cart.items=JSON.parse(prev.signature).cart.items;
  return this._run('sol.checkout',{recipient,cart},()=>{
   const order=this._newOrder(this._quote({currency:cart.currency}),recipient),at=this._now(),n=order.totals.totalCents,c=order.currency;
   const w=st.solWallet||demo(),before=core.available(w,c);
   const debit=core.apply(w,{key:'KUBA-'+order.id,expectedRevision:w.revision,type:'create',kind:'expense',data:{currency:c,merchant:'KubaMarket',concept:'Pedido '+order.id,amount:core.raw(n,c),date:at.slice(0,10),category:'Compras',evidence:order.id,online:'true'}},at);
   const id=this._id('PAY'),ref='SOL-'+id;const payment={id,orderId:order.id,method:'sol-bank',currency:c,status:'succeeded',amountCents:n,providerRef:ref,createdAt:at,resolvedAt:at};
   this._capture(order,payment);st.payments.push(payment);this._refreshOrder(order);
   st.solWallet=debit.state;order.solBank={ref,recordId:debit.record.id,before,after:core.available(debit.state,c),currency:c,amountCents:n};st.cart.items=[];return order;
  },idempotencyKey);
 }
 _completeRefund(refund){const order=this._order(refund.orderId);
  if(order.solBank&&refund.status!=='succeeded'){const w=this._state.solWallet;this._state.solWallet=core.apply(w,{key:'KUBA-'+refund.id,type:'market-credit',expectedRevision:w.revision,id:order.solBank.recordId,cents:refund.amountCents},this._now()).state;}
  return super._completeRefund(refund);
 }
 _validateState(st){super._validateState(st);if(st.solWallet&&core.audit(st.solWallet).length)throw Error('El saldo de prueba no concilia.');}
}
