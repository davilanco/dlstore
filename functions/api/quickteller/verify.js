import { json, requireUser, body } from '../../lib/auth.js';
import { fail } from '../../lib/api/common.js';
import { confirmQuicktellerReference } from '../../lib/payments/quickteller.js';

export async function onRequestPost({request,env}) {
  try {
    if (request.method !== 'POST') return json({error:'Method not allowed.'},405);
    const user = await requireUser(request,env);
    const data = await body(request);
    const reference = String(data.reference || data.txnref || '').trim();
    const owner = await env.DB.prepare('SELECT id FROM orders WHERE payment_reference=? AND user_id=?').bind(reference,user.id).first();
    if (!owner) return json({error:'Order not found.'},404);
    return json(await confirmQuicktellerReference(reference,env));
  } catch(error) { return fail(error); }
}
