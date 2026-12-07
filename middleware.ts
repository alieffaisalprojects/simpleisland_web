// FILE BARU
// Simpan di: src/middleware.ts (sejajar folder app; bila project tanpa folder src, taruh di root)
// Fungsi: menyegarkan sesi Supabase dan mengarahkan yang belum login ke /admin-login.
// Hanya berjalan di /admin dan /admin-login, halaman publik tidak terpengaruh.
// Next.js 16: bila muncul peringatan "middleware deprecated", ganti nama file jadi proxy.ts
// dan nama fungsi `middleware` jadi `proxy`.

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const inAdmin = path === "/admin" || path.startsWith("/admin/");

  if (!user && inAdmin) {
    return NextResponse.redirect(new URL("/admin-login", request.url));
  }
  if (user && path === "/admin-login") {
    return NextResponse.redirect(new URL("/admin", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/admin-login"],
};
