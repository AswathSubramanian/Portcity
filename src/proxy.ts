import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from '@/lib/supabase/env';

/**
 * Keeps the Supabase session cookie fresh and sends signed-out visitors from /app to /login.
 * This is only an optimistic check: every query is still protected by Row Level Security.
 */
export async function proxy(request: NextRequest) {
  if (!supabaseConfigured()) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && request.nextUrl.pathname.startsWith('/app')) {
    // Background requests (uploads, server actions) get an error they can show, not a sign-in page.
    // Server actions (Save, Publish) check the session themselves and return a message the editor shows.
    if (request.headers.has('next-action')) return response;
    if (request.method !== 'GET') return NextResponse.json({ error: 'Your session has ended. Sign in again.' }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ['/app/:path*', '/login', '/auth/:path*'] };
