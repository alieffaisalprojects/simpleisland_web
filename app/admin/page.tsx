import { createClient } from "@/lib/supabase/server";
import Dashboard from "@/components/admin/Dashboard";
import {
  loadDevices,
  loadOverview,
  parseDays,
  parseLevel,
  type DeviceRow,
  type Overview,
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
  const [overview, devices] = await Promise.allSettled([
    loadOverview(supabase, days),
    loadDevices(supabase),
  ]);

  const failed = [overview, devices].find((r) => r.status === "rejected");

  return (
    <Dashboard
      initialDays={days}
      initialLevel={level}
      initialOverview={
        overview.status === "fulfilled" ? (overview.value as Overview) : null
      }
      initialDevices={
        devices.status === "fulfilled" ? (devices.value as DeviceRow[]) : []
      }
      initialError={
        failed?.status === "rejected"
          ? String((failed.reason as Error)?.message ?? failed.reason)
          : null
      }
    />
  );
}
