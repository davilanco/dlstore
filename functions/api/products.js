import { json } from '../lib/auth.js';
export async function onRequestGet({env}) {
  try {
    const result = await env.DB.prepare("SELECT id,name,description,price,old_price,category,image,stock,status,created_at FROM products WHERE lower(status) IN ('approved','active') ORDER BY created_at DESC LIMIT 200").all();
    return json(result.results || []);
  } catch (error) {
    console.error('[products] Public catalogue query failed', error);
    return json({ error: 'The product catalogue is temporarily unavailable.' }, 500);
  }
}
