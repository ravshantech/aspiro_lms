import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: {
          name: string;
          value: string;
          options?: CookieOptions;
        }[]
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAdminRoute = pathname.startsWith("/admin");
  const isStudentRoute = pathname.startsWith("/student");
  const isLoginRoute = pathname === "/login";
  const isRootRoute = pathname === "/";

  if (!user) {
    if (isAdminRoute || isStudentRoute || isRootRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  // Fetch user role from profiles
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profile?.role;

  if (!role) {
    if (!isLoginRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const isStaff = role === "admin" || role === "teacher";

  if (isLoginRoute || isRootRoute) {
    const dest = request.nextUrl.clone();
    dest.pathname = isStaff ? "/admin" : "/student";
    return NextResponse.redirect(dest);
  }

  if (isAdminRoute && !isStaff) {
    const dest = request.nextUrl.clone();
    dest.pathname = "/student";
    return NextResponse.redirect(dest);
  }

  // Only full admins can access /admin/teachers
  if (pathname.startsWith("/admin/teachers") && role !== "admin") {
    const dest = request.nextUrl.clone();
    dest.pathname = "/admin";
    return NextResponse.redirect(dest);
  }

  if (isStudentRoute && role !== "student") {
    const dest = request.nextUrl.clone();
    dest.pathname = "/admin";
    return NextResponse.redirect(dest);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|icons|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
