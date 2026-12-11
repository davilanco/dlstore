import { getSession, json } from './lib/auth.js';
const protectedPrefixes = ['/dashboard/', '/seller/', '/admin/'];
export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (!protectedPrefixes.some(prefix => url.pathname.startsWith(prefix))) return next();
  try {
    const user = await getSession(request, env);
    if (!user) return Response.redirect(new URL('/login.html?redirect=' + encodeURIComponent(url.pathname + url.search), url), 302);
    if (url.pathname.startsWith('/admin/') && user.role !== 'admin') return Response.redirect(new URL('/dashboard/', url), 302);
    if (url.pathname.startsWith('/seller/') && !['seller', 'admin'].includes(user.role)) return Response.redirect(new URL('/dashboard/', url), 302);
    return next();
  } catch (error) {
    console.error('[middleware] Session check failed', error);
    return json({ error: 'Unable to verify your session. Please try again.' }, 503);
  }
}
