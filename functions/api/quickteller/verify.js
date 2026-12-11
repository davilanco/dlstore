import { json, requireUser, body } from '../../lib/auth.js';
import { fail } from '../../lib/api/common.js';

export async function onRequest({request,env}) {
  try {
    if(request.method!=='POST')return json({error:'Method not allowed.'},405);
    const user=await requireUser(request,env);
    if(!env.QUICKTELLER_MERCHANT_CODE)return json({error:'Quickteller is not configured.'},503);
    const data=await body(request);
    const reference=String(data.reference||data.txnref||'').trim();
    if(!/^DVLQ-[0-9a-f-]{36}$/i.test(reference))return json({error:'Invalid transaction reference.'},400);
    const order=await env.DB.prepare('SELECT id,order_number,total,payment_status FROM orders WHERE payment_reference=? AND user_id=?').bind(reference,user.id).first();
    if(!order)return json({error:'Order not found.'},404);
    if(order.payment_status==='paid')return json({ok:true,already_paid:true,order_number:order.order_number});
    const live=String(env.QUICKTELLER_MODE||'TEST').toUpperCase()==='LIVE';
    const base=live?'https://webpay.interswitchng.com':'https://sandbox.interswitchng.com';
    const amount=Math.round(Number(order.total)*100);
    const url=new URL(base+'/collections/api/v1/gettransaction.json');
    url.searchParams.set('merchantcode',env.QUICKTELLER_MERCHANT_CODE);
    url.searchParams.set('transactionreference',reference);
    url.searchParams.set('amount',String(amount));
    const response=await fetch(url.toString(),{method:'GET',headers:{'Content-Type':'application/json'}});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||String(result.ResponseCode)!=='00'||Number(result.Amount)!==amount||String(result.MerchantReference||'')!==reference){
      return json({error:'Quickteller has not confirmed the expected amount and transaction reference. Payment remains pending.'},402);
    }
    const marker=await env.DB.prepare("INSERT OR IGNORE INTO processed_webhooks(idempotency_key,event_type) VALUES(?,'quickteller.verify')").bind('quickteller:'+reference).run();
    if(!marker.meta?.changes)return json({ok:true,already_paid:true,order_number:order.order_number,payment_status:'paid'});
    const orderItems=await env.DB.prepare('SELECT product_id,quantity FROM order_items WHERE order_id=?').bind(order.id).all();
    const statements=[env.DB.prepare("UPDATE orders SET payment_status='paid',status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status!='paid'").bind(order.id)];
    for(const item of orderItems.results||[])statements.push(env.DB.prepare('UPDATE products SET stock=MAX(0,stock-?) WHERE id=?').bind(item.quantity,item.product_id));
    const results=await env.DB.batch(statements);
    return json({ok:true,already_paid:!results[0]?.meta?.changes,order_number:order.order_number,payment_status:'paid'});
  }catch(error){return fail(error);}
}
