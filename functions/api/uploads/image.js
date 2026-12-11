import {json} from '../../../lib/auth.js';
const bucket=env=>env.PRODUCT_IMAGES||env.R2||env.BUCKET||null;
export async function onRequestGet({request,env}){
  const store=bucket(env);if(!store)return json({error:'Image storage is not configured.'},503);
  const key=new URL(request.url).searchParams.get('key')||'';
  if(!/^products\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(?:jpg|png|webp|avif)$/.test(key))return json({error:'Invalid image key.'},400);
  const object=await store.get(key);if(!object)return new Response('Not found',{status:404});
  const headers=new Headers();
  object.writeHttpMetadata(headers);
  headers.set('Cache-Control','public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options','nosniff');
  return new Response(object.body,{headers});
}
