import {json,requireUser,body} from '../../../lib/auth.js';
import {fail,uid} from '../../../lib/api/common.js';

export async function onRequestPatch({request,env,params}) {
  try {
    const actor=await requireUser(request,env,['admin']);
    const id=String(params?.id||'').trim();
    if(!id)return json({error:'Missing supplier order ID.'},400);
    const data=await body(request);
    const decision=String(data.decision||'');
    const note=String(data.note||'').trim().slice(0,500);
    const row=await env.DB.prepare('SELECT * FROM aliexpress_supplier_orders WHERE id=?').bind(id).first();
    if(!row)return json({error:'Supplier order review record not found.'},404);
    let status=row.status,paymentStatus=row.payment_status,eventType='';
    if(decision==='approve'&&row.status==='awaiting_admin_approval'){status='approved_for_submission';eventType='order_approved';}
    else if(decision==='reject'&&row.status==='awaiting_admin_approval'){status='rejected';eventType='order_rejected';}
    else if(decision==='approve_payment'&&row.status==='approved_for_submission'&&row.payment_status==='not_requested'){paymentStatus='approved_for_payment';eventType='payment_approved';}
    else return json({error:'This decision is not valid for the supplier order current state.'},409);
    const statements=[];
    if(decision==='reject')statements.push(env.DB.prepare("UPDATE aliexpress_supplier_orders SET status='rejected',error_message=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='awaiting_admin_approval'").bind(note||'Rejected by admin.',id));
    else if(decision==='approve')statements.push(env.DB.prepare("UPDATE aliexpress_supplier_orders SET status='approved_for_submission',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='awaiting_admin_approval'").bind(id));
    else statements.push(env.DB.prepare("UPDATE aliexpress_supplier_orders SET payment_status='approved_for_payment',payment_approved_by=?,payment_approved_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='approved_for_submission' AND payment_status='not_requested'").bind(actor.id,id));
    statements.push(env.DB.prepare('INSERT INTO aliexpress_approval_events(id,supplier_order_id,actor_user_id,event_type,note) VALUES(?,?,?,?,?)').bind(uid(),id,actor.id,eventType,note));
    const results=await env.DB.batch(statements);
    if(!results[0]?.meta?.changes)return json({error:'This supplier order was updated by another administrator. Refresh and try again.'},409);
    return json({ok:true,id,status,payment_status:paymentStatus,warning:'This approval does not place a supplier order or send supplier payment.'});
  } catch(error){return fail(error);}
}
