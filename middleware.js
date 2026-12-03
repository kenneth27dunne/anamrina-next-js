import { NextResponse } from 'next/server';

export function middleware(request) {
  const isUnderConstruction = process.env.UNDER_CONSTRUCTION === 'true';
  const pathname = request.nextUrl.pathname;

  if (isUnderConstruction) {
    if (pathname === '/under-construction') {
      return NextResponse.next();
    }
    
    // Still reachable while the site is under construction: the register form, the
    // prize draw page (/win) and its terms, and the policies they link to.
    if (pathname.startsWith('/register') ||
        pathname === '/win' ||
        pathname.startsWith('/win/') ||
        pathname.startsWith('/privacy-policy') ||
        pathname.startsWith('/cookies-policy')) {
      return NextResponse.next();
    }
    
    if (pathname.startsWith('/_next') || 
        pathname.startsWith('/api') || 
        pathname.startsWith('/favicon') ||
        pathname.startsWith('/apple-icon') ||
        pathname.startsWith('/icon') ||
        pathname.startsWith('/manifest.json') ||
        pathname.startsWith('/robots.txt') ||
        pathname.startsWith('/sitemap')) {
      return NextResponse.next();
    }
    
    // /under-construction is never cached (see its page.jsx). Background page-data
    // requests are redirected here too, and a cached copy of that data was once
    // served to visitors as raw code instead of the page.
    return NextResponse.redirect(new URL('/under-construction', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
