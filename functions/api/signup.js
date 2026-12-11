import { json, hashPassword, randomToken } from '../lib/auth.js';
import { sha256 } from '../lib/auth.js';
export async function onRequestPost({request,env}){
 try{
  const body=await request.json();const name=String(body.name||'').trim();const email=String(body.email||'').trim().toLowerCase();const password=String(body.password||'');
  if(name.length<2||name.length>100||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<10||!/[0-9]/.test(password)||!/[\W_]/.test(password))return json({error:'Use a valid name/email and a password of 10+ characters with a number and symbol.'},400);
  const exists=await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();if(exists)return json({error:'An account with this email already exists.'},409);
  const hashed=await hashPassword(password);const id=crypto.randomUUID();const referralCode=randomToken(7).toUpperCase();let referredBy=null;
  if(body.referralCode){const ref=await env.DB.prepare('SELECT id FROM users WHERE referral_code=?').bind(String(body.referralCode).slice(0,32)).first();if(ref)referredBy=ref.id;}
  const token=randomToken(32);const tokenHash=await sha256(token);
  await env.DB.prepare('INSERT INTO users(id,name,email,password_salt,password_hash,role,referral_code,referred_by,verification_token_hash,verification_expires_at,verification_sent_at) VALUES(?,?,?,?,?,?,?,?,?,NULL,?)').bind(id,name,email,hashed.salt,hashed.hash,'customer',referralCode,referredBy,tokenHash,Math.floor(Date.now()/1000)).run();
  let emailSent=false;
  if(env.RESEND_API_KEY){const verifyUrl=new URL('/verify-email.html?token='+encodeURIComponent(token),request.url).toString();const sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.FROM_EMAIL||'Davilanco <onboarding@resend.dev>',to:[email],subject:'Verify your Davilanco account',html:'<p>Hello '+escapeHtml(name)+',</p><p>Confirm your email to activate your Davilanco account.</p><p><a href="'+verifyUrl+'">Verify email</a></p><p>This link remains valid until used or replaced by a newly requested link.</p>'})});emailSent=sent.ok;if(!sent.ok)console.error('[signup] Email provider error',await sent.text());}
  return json({ok:true,email,email_sent:emailSent,message:emailSent?'Account created. Check your inbox to verify your email.':'Account created, but the verification email could not be sent. Request a new link later.'},201);
 }catch(error){console.error('[signup]',error);return json({error:'Could not create account. Please try again.'},500);}
}
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
