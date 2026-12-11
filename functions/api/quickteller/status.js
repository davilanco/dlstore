import {json} from '../../lib/auth.js';
import {fail} from '../../lib/api/common.js';
export async function onRequestGet({request,env}) {
  try {
    const reference=String(new URL(request.url).searchParams.get('reference')||'').trim();
    if(!/^DVLQ-[0-9a-f-]{36}$/i.test(reference))return json({error:'Invalid transaction reference.'},400);
    const order=await env.DB.prepare('SELECT order_number,payment_status FROM orders WHERE payment_reference=?').bind(reference).first();
    if(!order)return json({error:'Order not found.'},404);
    return json({order_number:order.order_number,payment_status:order.payment_status==='paid'?'paid':'pending'});
  } catch(error){return fail(error);}
}
