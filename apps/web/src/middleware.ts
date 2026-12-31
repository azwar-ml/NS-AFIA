import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  if (!request.cookies.has('nsafia_session')) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }

  // Role, expiry and account state are still enforced by Nest; a cookie's presence proves nothing.
  return NextResponse.next();
}

export const config = {
  matcher: ['/portfolio', '/dashboard', '/terminal', '/market-overview', '/news', '/shariah', '/valuation', '/health', '/support', '/ai-committee', '/onboarding', '/account', '/settings', '/admin/:path*'],
};
