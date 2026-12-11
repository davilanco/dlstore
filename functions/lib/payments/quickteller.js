import { json } from '../auth.js';

export async function confirmQuicktellerReference(reference, env) {
  if (!env.QUICKTELLER_MERCHANT_CODE) throw Object.assign(new Error('Quickteller is not configured.'), {status:503});
  if (!/^DVLQ-[0-9a-f-]{36}$/i.test(reference)) throw Object.assign(new Error('Invalid transaction reference.'), {status:400});
  const order = await env.DB.prepare('SELECT id,order_number,total,payment_status FROM orders WHERE payment_reference=?').bind(reference).first();
  if (!order) throw Object.assign(new Error('Order not found.'), {status:404});
  if (order.payment_status === 'paid') return {ok:true,already_paid:true,order_number:order.order_number};
  const live = String(env.QUICKTELLER_MODE || 'TEST').toUpperCase() === 'LIVE';
  const base = live ? 'https://webpay.interswitchng.com' : 'https://sandbox.interswitchng.com';
  const amount = Math.round(Number(order.total) * 100);
  const url = new URL(base + '/collections/api/v1/gettransaction.json');
  url.searchParams.set('merchantcode', env.QUICKTELLER_MERCHANT_CODE);
  url.searchParams.set('transactionreference', reference);
  url.searchParams.set('amount', String(amount));
  const response = await fetch(url, {method:'GET',headers:{'Content-Type':'application/json'}});
  const result = await response.json().catch(() => ({}));
  if (!response.ok || String(result.ResponseCode) !== '00' || Number(result.Amount) !== amount || String(result.MerchantReference || '') !== reference) {
    throw Object.assign(new Error('Quickteller has not confirmed the expected amount and transaction reference. Payment remains pending.'), {status:402});
  }
  const key = 'quickteller:' + reference;
  const marker = await env.DB.prepare("INSERT OR IGNORE INTO processed_webhooks(idempotency_key,event_type) VALUES(?,'quickteller.verified')").bind(key).run();
  if (!marker.meta?.changes) {
    const latest = await env.DB.prepare('SELECT payment_status FROM orders WHERE id=?').bind(order.id).first();
    if (latest?.payment_status === 'paid') return {ok:true,already_paid:true,order_number:order.order_number};
    throw Object.assign(new Error('Payment confirmation is already being processed. Please refresh shortly.'), {status:409});
  }
  try {
    const items = await env.DB.prepare('SELECT product_id,quantity FROM order_items WHERE order_id=?').bind(order.id).all();
    const statements = [env.DB.prepare("UPDATE orders SET payment_status='paid',status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status!='paid'").bind(order.id),env.DB.prepare("INSERT INTO order_tracking_events(id,order_id,status,note,created_by) VALUES(?,?,?,?,NULL)").bind(crypto.randomUUID(),order.id,'paid','Quickteller payment verified by server-side requery.')];
    for (const item of items.results || []) statements.push(env.DB.prepare('UPDATE products SET stock=MAX(0,stock-?) WHERE id=?').bind(item.quantity,item.product_id));
    await env.DB.batch(statements);
    return {ok:true,order_number:order.order_number,payment_status:'paid'};
  } catch (error) {
    await env.DB.prepare('DELETE FROM processed_webhooks WHERE idempotency_key=?').bind(key).run().catch(()=>{});
    throw error;
  }
}
