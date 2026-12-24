import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Sends visitors without a session to the login page before anything renders.
 * The cookie is only a hint set by the client. The API verifies every request itself.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const isSignedIn = request.cookies.has('one_signed_in');

  if (pathname === '/login') {
    if (isSignedIn && !searchParams.has('next')) return NextResponse.redirect(new URL('/dashboard', request.url));
    return NextResponse.next();
  }
  if (isSignedIn) return NextResponse.next();

  const login = new URL('/login', request.url);
  login.searchParams.set('next', pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/wallet/:path*',
    '/community/:path*',
    '/goals/:path*',
    '/activity/:path*',
    '/tracking/:path*',
    '/trips/:path*',
    '/settings/:path*',
    '/chat/:path*',
    '/calendar/:path*',
    '/reports/:path*',
    '/setup/:path*',
    '/aa-gateway/:path*',
    '/login',
  ],
};
