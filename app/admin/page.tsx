// FILE PENGGANTI
// Simpan di: src/app/admin/page.tsx
// Memuat data awal di server (tampil langsung), sisanya ditangani Dashboard
// di browser: pindah tab tanpa memuat halaman, data masuk realtime.
// Alamat: /admin  (?days=7|30|90 & level=country|province|regency|district)

import { createClient } from "@/lib/supabase/server";
import Dashboard from "@/components/admin/Dashboard";
import {
  loadBundle,
  loadSessions,
  parseDays,
  parseLevel,
  todayWib,
  type Bundle,
  type SessionRow,
} from "@/lib/track";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; level?: string }>;
}) {
  const sp = await searchParams;
  const days = parseDays(sp.days);
  const level = parseLevel(sp.level);

  const supabase = await createClient();
  const [bundle, sessions] = await Promise.allSettled([
    loadBundle(supabase, days),
    loadSessions(supabase),
  ]);

  const failed = [bundle, sessions].find((r) => r.status === "rejected");
  // dibaca setelah data request (searchParams, cookie): aman untuk cacheComponents
  const today = todayWib();

  return (
    <Dashboard
      initialDays={days}
      initialLevel={level}
      initialBundle={
        bundle.status === "fulfilled" ? (bundle.value as Bundle) : null
      }
      initialSessions={
        sessions.status === "fulfilled" ? (sessions.value as SessionRow[]) : []
      }
      initialToday={today}
      initialError={
        failed?.status === "rejected"
          ? String((failed.reason as Error)?.message ?? failed.reason)
          : null
      }
    />
  );
}
