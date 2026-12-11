import { json, getSession } from '../lib/auth.js';
export async function onRequestGet({request,env}){try{const user=await getSession(request,env);return json({ok:!!user,user:user||null});}catch(error){console.error('[session]',error);return json({error:'Could not verify session.'},500);}}
