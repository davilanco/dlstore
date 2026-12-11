// api/orders.js
import { json, requireUser, body } from '../lib/auth.js';
import { fail } from '../lib/api/common.js';

export async function onRequest({ request, env }) {
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/orders\/?/, '');
    const method = request.method;

    // Admin confirms a bank transfer only after checking the bank statement.
    if (path === 'confirm-transfer' && method === 'PATCH') {
      const admin = await requireUser(request, env, ['admin']);
      const data = await body(request);
      const orderId = String(data.orderId || '').trim();
      if (!orderId) return json({error:'Order ID is required.'},400);
      const order = await env.DB.prepare('SELECT id,order_number,payment_reference,payment_status FROM orders WHERE id=?').bind(orderId).first();
      if (!order) return json({error:'Order not found.'},404);
      if (!String(order.payment_reference || '').startsWith('DVLBT-')) return json({error:'This order is not a bank-transfer order.'},400);
      if (order.payment_status === 'paid') return json({ok:true,already_paid:true,order_number:order.order_number});
      const items = await env.DB.prepare('SELECT product_id,quantity FROM order_items WHERE order_id=?').bind(orderId).all();
      for (const item of items.results || []) {
        const stock = await env.DB.prepare('SELECT stock FROM products WHERE id=?').bind(item.product_id).first();
        if (!stock || Number(stock.stock) < Number(item.quantity)) return json({error:'Insufficient stock remains for one or more order items. Resolve stock before confirming this transfer.'},409);
      }
      const key = 'bank-transfer:' + order.payment_reference;
      const marker = await env.DB.prepare("INSERT OR IGNORE INTO processed_webhooks(idempotency_key,event_type) VALUES(?,'manual.bank_transfer')").bind(key).run();
      if (!marker.meta?.changes) return json({error:'This transfer confirmation is already being processed. Refresh the order.'},409);
      try {
        const statements = [env.DB.prepare("UPDATE orders SET payment_status='paid',status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status='pending'").bind(orderId),env.DB.prepare("INSERT INTO order_tracking_events(id,order_id,status,note,created_by) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),orderId,'paid','Bank transfer receipt manually confirmed by administrator.',admin.id)];
        for (const item of items.results || []) statements.push(env.DB.prepare('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?').bind(item.quantity,item.product_id,item.quantity));
        const results = await env.DB.batch(statements);
        if (!results[0]?.meta?.changes || results.slice(1).some(x => !x.meta?.changes)) throw new Error('The order or stock changed before confirmation completed.');
        return json({ok:true,order_number:order.order_number,payment_status:'paid',confirmed_by:admin.id});
      } catch(error) {
        await env.DB.prepare('DELETE FROM processed_webhooks WHERE idempotency_key=?').bind(key).run().catch(()=>{});
        throw error;
      }
    }

    // ==========================================
    // GET /api/orders
    // ==========================================
    if (!path && method === 'GET') {
      const user = await requireUser(request, env, ['seller', 'admin']);

      const result = user.role === 'admin'
        ? await env.DB.prepare(`
            SELECT o.*, u.email AS customer_email
            FROM orders o
            JOIN users u ON u.id = o.user_id
            ORDER BY o.created_at DESC
            LIMIT 100
          `).all()
        : await env.DB.prepare(`
            SELECT DISTINCT o.*
            FROM orders o
            JOIN order_items i ON i.order_id = o.id
            JOIN products p ON p.id = i.product_id
            WHERE p.seller_id = ?
            ORDER BY o.created_at DESC
          `).bind(user.id).all();

      return json({ orders: result.results });
    }

    // ==========================================
    // POST /api/orders - CHECKOUT
    // Creates order from cart_items, then clears cart
    // Body: { customer_name, customer_email, customer_phone,
    //         delivery_address, delivery_city, delivery_state, note,
    //         payment_reference }
    // ==========================================
    if (!path && method === 'POST') {
      return json({ error: 'Order creation must go through a verified payment method. Use /api/paystack/initialize, /api/quickteller/initialize or /api/bank-transfer/initialize.' }, 405);
    }

    // ==========================================
    // PATCH /api/orders/status
    // ==========================================
    if (path === 'status' && method === 'PATCH') {
      const actor = await requireUser(request, env, ['admin', 'seller']);
      const data = await body(request);

      if (
        !data.orderId ||
        !['approved', 'shipping', 'delivered', 'cancelled'].includes(data.status)
      ) {
        return json({ error: 'Invalid order ID or status.' }, 400);
      }

      const order = await env.DB.prepare(
        'SELECT id,payment_status,status FROM orders WHERE id = ?'
      ).bind(data.orderId).first();

      if (!order) return json({ error: 'Order not found.' }, 404);
      if (order.status === 'cancelled') return json({ error: 'This order has already been cancelled.' }, 409);
      if (data.status !== 'cancelled' && order.payment_status !== 'paid') return json({ error: 'An unpaid order cannot be approved or shipped.' }, 409);
      if (data.status === 'cancelled' && order.payment_status === 'paid') return json({ error: 'Paid-order cancellation requires a separate refund and inventory workflow. Do not cancel it here.' }, 409);

      // Sellers may only update orders containing exclusively
      // products belonging to their own store.
      if (actor.role === 'seller') {
        const ownership = await env.DB.prepare(`
          SELECT
            COUNT(*) AS total_items,
            SUM(
              CASE WHEN p.seller_id = ? THEN 1 ELSE 0 END
            ) AS owned_items
          FROM order_items i
          LEFT JOIN products p ON p.id = i.product_id
          WHERE i.order_id = ?
        `).bind(actor.id, data.orderId).first();

        if (
          !ownership ||
          ownership.total_items === 0 ||
          ownership.owned_items !== ownership.total_items
        ) {
          return json({
            error: 'You cannot update this order because it contains products from another seller.'
          }, 403);
        }
      }

      await env.DB.batch([
        env.DB.prepare(`UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(data.status,data.orderId),
        env.DB.prepare(`INSERT INTO order_tracking_events(id,order_id,status,note,created_by) VALUES(?,?,?,?,?)`).bind(crypto.randomUUID(),data.orderId,data.status,'Order status updated by store operations.',actor.id)
      ]);

      return json({ ok: true });
    }

    return json({ error: 'Order API endpoint not found.' }, 404);

  } catch (error) {
    return fail(error);
  }
}