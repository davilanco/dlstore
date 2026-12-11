import { json } from '../../lib/auth.js';
import { confirmQuicktellerReference } from '../../lib/payments/quickteller.js';

export async function onRequestPost({request,env}) {
  const form = await request.formData().catch(() => null);
  const reference = String(form?.get('txnref') || '').trim();
  const destination = new URL('/payment-success.html', request.url);
  if (!reference) {
    destination.searchParams.set('status','missing');
    return Response.redirect(destination,303);
  }
  try {
    // The Interswitch redirect is a browser POST and may not carry our session cookie.
    // Never trust its resp/amount fields: requery Interswitch from the server.
    const result = await confirmQuicktellerReference(reference, env);
    destination.searchParams.set('txnref', reference);
    destination.searchParams.set('status', result.ok ? 'confirmed' : 'pending');
  } catch (error) {
    console.error('[quickteller callback]', error);
    destination.searchParams.set('txnref', reference);
    destination.searchParams.set('status', 'pending');
  }
  return Response.redirect(destination,303);
}

export async function onRequestGet({request}) {
  const destination = new URL('/payment-success.html', request.url);
  destination.searchParams.set('status','missing');
  return Response.redirect(destination,303);
}
