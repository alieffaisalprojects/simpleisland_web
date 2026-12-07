// FILE BARU
// Simpan di: src/lib/supabase/admin.ts
// Supabase service role: HANYA dipakai di server (/api/track). Jangan di-import ke komponen client.

import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
