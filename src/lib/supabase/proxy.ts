import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const signedIn = !!claims;
  const path = request.nextUrl.pathname;

  if (!signedIn && (path === "/" || path.startsWith("/admin"))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (signedIn) {
    // Check role/status from profiles table
    const { data: profile } = await supabase
      .from("profiles")
      .select("role,status")
      .eq("id", claims.sub)
      .maybeSingle();

    const role = (profile?.role || "").toLowerCase();
    const status = (profile?.status || "").toLowerCase();

    if (status === "blocked") {
      await supabase.auth.signOut();
      const url = new URL("/login", request.url);
      url.searchParams.set("blocked", "1");
      return NextResponse.redirect(url);
    }

    if (path === "/" || path === "/login") {
      if (role === "admin") return NextResponse.redirect(new URL("/admin", request.url));
      // Non-admin signed in: show login with message
      const url = new URL("/login", request.url);
      url.searchParams.set("unauthorized", "1");
      return NextResponse.redirect(url);
    }

    if (path.startsWith("/admin") && role !== "admin") {
      const url = new URL("/login", request.url);
      url.searchParams.set("unauthorized", "1");
      return NextResponse.redirect(url);
    }
  }

  return response;
}
