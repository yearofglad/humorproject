import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Pages and actions independently validate identity before accessing data.
  const { data: { user } } = await supabase.auth.getUser();
  if (user && request.nextUrl.pathname !== "/banned" && !request.nextUrl.pathname.startsWith("/auth/")) {
    const status = await supabase.from("profiles").select("is_banned").eq("id", user.id).single();
    if (status.error || status.data.is_banned) {
      const gate = NextResponse.redirect(new URL("/banned", request.url));
      response.cookies.getAll().forEach(cookie => gate.cookies.set(cookie));
      return gate;
    }
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|design/|photos/).*)"] };
