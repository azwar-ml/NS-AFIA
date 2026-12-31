import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  // The access cookie lasts 15 minutes and the refresh cookie 30 days: with either one the page may load,
  // and the browser then asks the API for a new access token.
  if (!request.cookies.has('nsafia_session') && !request.cookies.has('nsafia_refresh')) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }

  // Role, expiry and account state are still enforced by Nest; a cookie's presence proves nothing.
  return NextResponse.next();
}

export const config = {
  matcher: ['/portfolio', '/dashboard', '/terminal', '/market-overview', '/news', '/shariah', '/valuation', '/health', '/support', '/ai-committee', '/onboarding', '/account', '/settings', '/watchlist', '/notes', '/admin/:path*'],
};
