import { json, verifyPassword, createSession } from '../lib/auth.js';
export async function onRequestPost({request,env}){
 try{const body=await request.json();const login=String(body.login||body.email||'').trim().toLowerCase();const password=String(body.password||'');if(!login||!password)return json({error:'Email and password are required.'},400);
 const user=await env.DB.prepare('SELECT id,email,password_salt,password_hash,role,email_verified_at FROM users WHERE lower(email)=? LIMIT 1').bind(login).first();
 if(!user||!(await verifyPassword(password,user.password_salt,user.password_hash)))return json({error:'Your email or password is incorrect. Please try again.'},401);
 if(!user.email_verified_at)return json({error:'Please verify your email before signing in.',needs_verification:true,email:user.email},403);
 return await createSession(user.id,env);
 }catch(error){console.error('[login]',error);return json({error:'Login service encountered a database or server error.'},500);}
}
