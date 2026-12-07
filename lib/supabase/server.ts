// FILE BARU
// Simpan di: src/lib/supabase/server.ts
// Supabase untuk server component (membaca sesi login dari cookie).

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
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
