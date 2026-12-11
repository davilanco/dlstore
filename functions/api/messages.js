import { json, requireUser, body } from '../lib/auth.js';
import { fail, uid } from '../lib/api/common.js';

export async function onRequest({request,env}) {
  try {
    const method = request.method;
    if (method === 'GET') {
      const user = await requireUser(request,env);
      const query = user.role === 'admin'
        ? env.DB.prepare('SELECT m.id,m.body,m.created_at,u.id AS sender_id,u.name,u.email FROM messages m JOIN users u ON u.id=m.sender_id ORDER BY m.created_at DESC LIMIT 200')
        : env.DB.prepare('SELECT m.id,m.body,m.created_at,u.name,u.email FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.sender_id=? ORDER BY m.created_at DESC LIMIT 100').bind(user.id);
      const result = await query.all();
      return json({messages:result.results || []});
    }
    if (method === 'POST') {
      const user = await requireUser(request,env);
      const data = await body(request);
      const message = String(data.body || '').trim();
      if (!message || message.length > 2000) return json({error:'Message must be 1–2000 characters.'},400);
      await env.DB.prepare('INSERT INTO messages(id,sender_id,body) VALUES(?,?,?)').bind(uid(),user.id,message).run();
      return json({ok:true},201);
    }
    return json({error:'Method not allowed.'},405);
  } catch(error) { return fail(error); }
}
