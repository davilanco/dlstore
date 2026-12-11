import {json,requireUser} from '../../lib/auth.js';
import {fail} from '../../lib/api/common.js';
export async function onRequestGet({request,env}) {
  try {
    const user=await requireUser(request,env,['seller','admin']);
    const sellerId=user.id;
    const products=await env.DB.prepare('SELECT COUNT(*) AS total, SUM(CASE WHEN status IN (\'pending\') THEN 1 ELSE 0 END) AS pending FROM products WHERE seller_id=?').bind(sellerId).first();
    const orders=await env.DB.prepare("SELECT COUNT(DISTINCT o.id) AS total, COALESCE(SUM(CASE WHEN o.payment_status='paid' THEN i.unit_price*i.quantity ELSE 0 END),0) AS revenue FROM orders o JOIN order_items i ON i.order_id=o.id JOIN products p ON p.id=i.product_id WHERE p.seller_id=?").bind(sellerId).first();
    const stock=await env.DB.prepare("SELECT COUNT(*) AS pending FROM stock_requests WHERE seller_id=? AND status='pending'").bind(sellerId).first();
    return json({products:Number(products?.total||0),pending_products:Number(products?.pending||0),orders:Number(orders?.total||0),revenue_ngn:Number(orders?.revenue||0),pending_stock_requests:Number(stock?.pending||0)});
  } catch(error){return fail(error);}
}
