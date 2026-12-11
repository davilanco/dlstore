import { json, sha256 } from '../../lib/auth.js';
export async function onRequestPost({request,env}){
 try{const body=await request.json();const token=String(body.token||'').trim();if(token.length<30||token.length>200)return json({error:'This verification link is invalid.'},400);const hash=await sha256(token);const user=await env.DB.prepare('SELECT id,email_verified_at FROM users WHERE verification_token_hash=?').bind(hash).first();if(!user)return json({error:'This verification link is invalid or has already been replaced.'},400);if(user.email_verified_at)return json({ok:true,already_verified:true});
 const result=await env.DB.prepare('UPDATE users SET email_verified_at=?,verification_token_hash=NULL,verification_expires_at=NULL,verification_sent_at=NULL WHERE id=? AND verification_token_hash=?').bind(Math.floor(Date.now()/1000),user.id,hash).run();if(!result.meta?.changes)return json({error:'This verification link has already been used.'},409);return json({ok:true,message:'Your email has been verified. You can now sign in.'});
 }catch(error){console.error('[verify-email]',error);return json({error:'Email verification could not be completed.'},500);}
}
