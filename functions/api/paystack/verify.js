import { json, requireUser } from '../../lib/auth.js';
import { fail } from '../../lib/api/common.js';

export async function onRequest({ request, env }) {
  try {
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed.' }, 405);
    }

    const user = await requireUser(request, env);

    if (!env.PAYSTACK_SECRET_KEY) {
      return json({ error: 'Payments are not configured.' }, 503);
    }

    const data = await request.json().catch(() => ({}));
    const reference = String(data.reference || '');

    if (!/^DVL-[0-9a-f-]{36}$/i.test(reference)) {
      return json({ error: 'Invalid reference.' }, 400);
    }

    const order = await env.DB.prepare(`
      SELECT *
      FROM orders
      WHERE payment_reference = ? AND user_id = ?
    `).bind(reference, user.id).first();

    if (!order) {
      return json({ error: 'Order not found.' }, 404);
    }

    if (order.payment_status === 'paid') return json({ ok: true, already_paid: true, orderId: order.order_number, payment_status: 'paid' });

    const response = await fetch(
      'https://api.paystack.co/transaction/verify/' +
      encodeURIComponent(reference),
      {
        headers: {
          Authorization: 'Bearer ' + env.PAYSTACK_SECRET_KEY
        }
      }
    );

    const result = await response.json();

    if (
      !response.ok ||
      !result.status ||
      result.data.status !== 'success' ||
      result.data.reference !== reference ||
      String(result.data.currency || 'NGN').toUpperCase() !== 'NGN' ||
      result.data.amount !== Math.round(order.total * 100)
    ) {
      return json({
        error: 'Payment is not verified as successful.'
      }, 402);
    }

    const marker = await env.DB.prepare("INSERT OR IGNORE INTO processed_webhooks(idempotency_key,event_type) VALUES(?,'paystack.verify')").bind('paystack:' + reference).run();
    if (!marker.meta?.changes) return json({ ok: true, already_paid: true, orderId: order.order_number, payment_status: 'paid' });
    const orderItems = await env.DB.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').bind(order.id).all();
    const statements = [env.DB.prepare(`UPDATE orders SET payment_status = 'paid', status = 'approved', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status != 'paid'`).bind(order.id), env.DB.prepare(`INSERT INTO order_tracking_events(id,order_id,status,note,created_by) VALUES(?,?,?,?,NULL)`).bind(crypto.randomUUID(),order.id,'paid','Paystack payment verified.')];
    for (const item of orderItems.results || []) statements.push(env.DB.prepare('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?').bind(item.quantity, item.product_id));
    try {
      await env.DB.batch(statements);
    } catch (error) {
      await env.DB.prepare('DELETE FROM processed_webhooks WHERE idempotency_key=?').bind('paystack:' + reference).run().catch(() => {});
      throw error;
    }

    return json({
      ok: true,
      orderId: order.order_number,
      payment_status: 'paid'
    });

  } catch (error) {
    return fail(error);
  }
}