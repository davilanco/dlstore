import {json,requireUser} from '../../lib/auth.js';
import {fail} from '../../lib/api/common.js';
export async function onRequestGet({request,env}){try{const user=await requireUser(request,env);const result=await env.DB.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();const orders=result.results||[];for(const order of orders){const items=await env.DB.prepare('SELECT * FROM order_items WHERE order_id=?').bind(order.id).all();order.items=items.results||[];}return json({orders});}catch(error){return fail(error);}}
