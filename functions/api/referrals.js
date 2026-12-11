import {json,requireUser} from '../lib/auth.js';
import {fail} from '../lib/api/common.js';
export async function onRequestGet({request,env}){try{const user=await requireUser(request,env);const count=await env.DB.prepare('SELECT COUNT(*) AS total FROM users WHERE referred_by=?').bind(user.id).first();return json({referral_code:user.referral_code,referral_count:Number(count?.total||0)});}catch(error){return fail(error);}}
