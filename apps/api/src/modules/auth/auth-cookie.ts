import type { Request, Response } from 'express';

/** Short-lived signed access token. */
export const AUTH_COOKIE = 'nsafia_session';
/** Long-lived random refresh token. Only its hash is stored. */
export const REFRESH_COOKIE = 'nsafia_refresh';
/**
 * 15 minutes. A test run may shorten it, so "the access token has run out" can be tried without waiting.
 * The shorter time is never accepted in production.
 */
function accessTokenSeconds() {
 const forTests=Number(process.env.ACCESS_TOKEN_SECONDS_FOR_TESTS);
 return process.env.NODE_ENV!=='production'&&Number.isInteger(forTests)&&forTests>=2&&forTests<15*60?forTests:15*60;
}
export const ACCESS_TOKEN_SECONDS = accessTokenSeconds();
export const REFRESH_TOKEN_SECONDS = 30 * 24 * 60 * 60;

// HttpOnly keeps both cookies away from page scripts. SameSite=Lax keeps them off requests that other sites start,
// and main.ts also refuses any changing request whose Origin is not the website.
const cookieOptions = () => ({ path:'/', httpOnly:true, sameSite:'lax' as const, secure:process.env.NODE_ENV==='production' });

export function setAuthCookie(response:Response, token:string) {
 response.cookie(AUTH_COOKIE,token,{...cookieOptions(),maxAge:ACCESS_TOKEN_SECONDS*1000});
}
export function setRefreshCookie(response:Response, token:string) {
 response.cookie(REFRESH_COOKIE,token,{...cookieOptions(),maxAge:REFRESH_TOKEN_SECONDS*1000});
}
export function clearAuthCookie(response:Response) {
 response.clearCookie(AUTH_COOKIE,cookieOptions());
 response.clearCookie(REFRESH_COOKIE,cookieOptions());
}
export function getCookie(request:Request,name:string) {
 const pair=request.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith(name+'='));
 if (!pair) return null;
 try { return decodeURIComponent(pair.slice(name.length+1)); } catch { return null; }
}
