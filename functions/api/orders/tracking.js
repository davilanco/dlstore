import {json,requireUser,body} from '../../lib/auth.js';
import {fail,uid} from '../../lib/api/common.js';

async function canManageOrder(env,user,orderId) {
  const order=await env.DB.prepare('SELECT id FROM orders WHERE id=?').bind(orderId).first();
  if(!order)return false;
  if(user.role==='admin')return true;
  const owned=await env.DB.prepare('SELECT COUNT(*) AS total_items,SUM(CASE WHEN p.seller_id=? THEN 1 ELSE 0 END) AS owned_items FROM order_items i JOIN products p ON p.id=i.product_id WHERE i.order_id=?').bind(user.id,orderId).first();
  return Number(owned?.total_items||0)>0 && Number(owned?.owned_items||0)===Number(owned?.total_items||0);
}
export async function onRequest({request,env}) {
  try {
    if(request.method==='GET') {
      const user=await requireUser(request,env);
      const orderId=new URL(request.url).searchParams.get('orderId');
      if(!orderId)return json({error:'orderId is required.'},400);
      const order=await env.DB.prepare('SELECT id,user_id,order_number FROM orders WHERE id=?').bind(orderId).first();
      if(!order)return json({error:'Order not found.'},404);
      if(user.role!=='admin'&&order.user_id!==user.id&&!await canManageOrder(env,user,orderId))return json({error:'You cannot view this order.'},403);
      const tracking=await env.DB.prepare('SELECT tracking_number,carrier,estimated_delivery,updated_at FROM order_tracking WHERE order_id=?').bind(orderId).first();
      const events=await env.DB.prepare('SELECT status,note,created_at FROM order_tracking_events WHERE order_id=? ORDER BY created_at DESC LIMIT 50').bind(orderId).all();
      return json({order_number:order.order_number,tracking:tracking||null,events:events.results||[]});
    }
    if(request.method==='PATCH') {
      const user=await requireUser(request,env,['admin','seller']);
      const data=await body(request);
      const orderId=String(data.orderId||'').trim();
      const trackingNumber=String(data.trackingNumber||'').trim().slice(0,120);
      const carrier=String(data.carrier||'').trim().slice(0,120);
      const eta=String(data.estimatedDelivery||'').trim().slice(0,80);
      const note=String(data.note||'').trim().slice(0,500);
      if(!orderId||!trackingNumber||!carrier)return json({error:'Order, tracking number and carrier are required.'},400);
      if(!await canManageOrder(env,user,orderId))return json({error:'You cannot update tracking for this order.'},403);
      const order=await env.DB.prepare('SELECT status FROM orders WHERE id=?').bind(orderId).first();
      const statements=[
        env.DB.prepare("INSERT INTO order_tracking(order_id,tracking_number,carrier,estimated_delivery,updated_by,updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(order_id) DO UPDATE SET tracking_number=excluded.tracking_number,carrier=excluded.carrier,estimated_delivery=excluded.estimated_delivery,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP").bind(orderId,trackingNumber,carrier,eta,user.id),
        env.DB.prepare("INSERT INTO order_tracking_events(id,order_id,status,note,created_by) VALUES(?,?,?,?,?)").bind(uid(),orderId,'shipping',note||'Tracking information updated.',user.id)
      ];
      if(order?.status==='approved'||order?.status==='pending')statements.push(env.DB.prepare("UPDATE orders SET status='shipping',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId));
      await env.DB.batch(statements);
      return json({ok:true,tracking:{tracking_number:trackingNumber,carrier,estimated_delivery:eta}});
    }
    return json({error:'Method not allowed.'},405);
  } catch(error){return fail(error);}
}
