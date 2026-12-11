import { json, requireUser, body } from '../lib/auth.js';
import { fail, uid } from '../lib/api/common.js';

export async function onRequestPost({request,env}) {
  try {
    const user = await requireUser(request,env);
    const account = await env.DB.prepare('SELECT email_verified_at FROM users WHERE id=?').bind(user.id).first();
    if (!account?.email_verified_at) return json({error:'Verify your email address before placing an order.'},403);
    const data = await body(request);
    const items = Array.isArray(data.items) ? data.items : [];
    if (!items.length || items.length > 30) return json({error:'Your bag is empty or too large.'},400);
    const customer = data.customer || {};
    const name = String(customer.name || user.name || '').trim();
    const email = String(customer.email || user.email || '').trim().toLowerCase();
    const phone = String(customer.phone || '').trim();
    const address = String(customer.address || '').trim();
    const city = String(customer.city || '').trim();
    const state = String(customer.state || '').trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !address || !city || !state) {
      return json({error:'Complete your name, valid email, phone number and full delivery address.'},400);
    }
    const lines = [];
    let total = 0;
    const quantities = new Map();
    for (const item of items) {
      const productId = String(item.productId || item.id || '').trim();
      const quantity = Number(item.quantity);
      if (!productId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) return json({error:'Invalid product or quantity.'},400);
      const combined = (quantities.get(productId) || 0) + quantity;
      if (combined > 20) return json({error:'Maximum quantity per product is 20.'},400);
      quantities.set(productId,combined);
    }
    for (const [productId,quantity] of quantities) {
      const product = await env.DB.prepare("SELECT id,name,price,stock FROM products WHERE id=? AND lower(status) IN ('active','approved')").bind(productId).first();
      if (!product || Number(product.stock) < quantity) return json({error:'A product is unavailable or has insufficient stock.'},409);
      total += Number(product.price) * quantity;
      lines.push({...product,quantity});
    }
    const bankName = String(env.BANK_TRANSFER_BANK_NAME || '').trim();
    const accountName = String(env.BANK_TRANSFER_ACCOUNT_NAME || '').trim();
    const accountNumber = String(env.BANK_TRANSFER_ACCOUNT_NUMBER || '').trim();
    if (!bankName || !accountName || !/^\d{10}$/.test(accountNumber)) return json({error:'Bank transfer is not configured yet. Please choose Paystack or Quickteller.'},503);
    const orderId = uid();
    const reference = 'DVLBT-' + crypto.randomUUID();
    const orderNumber = 'DAV-' + Date.now().toString().slice(-8);
    const statements = [env.DB.prepare("INSERT INTO orders(id,user_id,order_number,total,payment_status,payment_reference,status,customer_name,customer_email,customer_phone,delivery_address,delivery_city,delivery_state,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(orderId,user.id,orderNumber,total,'pending',reference,'pending',name,email,phone,address,city,state,String(customer.note || '').slice(0,500))];
    for (const item of lines) statements.push(env.DB.prepare('INSERT INTO order_items(id,order_id,product_id,product_name,unit_price,quantity) VALUES(?,?,?,?,?,?)').bind(uid(),orderId,item.id,item.name,item.price,item.quantity));
    await env.DB.batch(statements);
    return json({ok:true,order_id:orderId,order_number:orderNumber,reference,total,bank:{name:bankName,account_name:accountName,account_number},instructions:String(env.BANK_TRANSFER_INSTRUCTIONS || 'Transfer the exact amount and use your order reference as the payment narration. Your order will be processed after an administrator confirms receipt.')},201);
  } catch(error) { return fail(error); }
}
