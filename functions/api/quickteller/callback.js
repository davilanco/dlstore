import { onRequest as verifyTransaction } from './verify.js';
export async function onRequestPost({request,env}) {
  const form=await request.formData().catch(()=>null);
  const reference=String(form?.get('txnref')||'').trim();
  if(!reference)return Response.redirect(new URL('/payment-success.html?status=missing',request.url),303);
  const verificationRequest=new Request(new URL('/api/quickteller/verify',request.url),{method:'POST',headers:{'Content-Type':'application/json','Cookie':request.headers.get('Cookie')||''},body:JSON.stringify({reference})});
  const result=await verifyTransaction({request:verificationRequest,env});
  const data=await result.json().catch(()=>({}));
  const destination=new URL('/payment-success.html',request.url);
  destination.searchParams.set('txnref',reference);
  destination.searchParams.set('status',data.ok?'confirmed':'pending');
  return Response.redirect(destination,303);
}
