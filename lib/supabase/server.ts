// FILE PENGGANTI
// Simpan di: lib/supabase/server.ts (ganti file lama)
// Supabase untuk server component (membaca sesi login dari cookie).
// connection() membuat kode sesudahnya hanya jalan saat ada request,
// bukan saat prerender (cacheComponents Next.js 16).

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

export async function createClient() {
  await connection();
  const store = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          // server component tidak boleh menulis cookie, middleware yang menyegarkan
          try {
            list.forEach(({ name, value, options }) =>
              store.set(name, value, options),
            );
          } catch {
            // abaikan
          }
        },
      },
    },
  );
}
