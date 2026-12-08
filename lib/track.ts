// Simpan di: src/lib/track.ts
// Tipe + pemanggil RPC statistik, dipakai server (page.tsx) dan client (Dashboard.tsx).

import type { SupabaseClient } from "@supabase/supabase-js";

export const RANGES = [7, 30, 90] as const;
export const LEVELS = [
  { id: "country", label: "Negara" },
  { id: "province", label: "Provinsi" },
  { id: "regency", label: "Kota / Kabupaten" },
  { id: "district", label: "Kecamatan" },
] as const;
export type Level = (typeof LEVELS)[number]["id"];

export interface Summary {
  total_installs: number;
  online_now: number;
  active_today: number;
  active_range: number;
  new_range: number;
  sessions_range: number;
  avg_session_min: number;
}
export interface GeoRow {
  country: string | null;
  province: string | null;
  regency: string | null;
  district: string | null;
  installs: number;
  sessions: number;
  last_seen: string;
}
export interface SessionRow {
  session_id: string;
  install_id: string;
  started_at: string;
  last_seen: string;
  duration_min: number;
  app_version: string | null;
  country: string | null;
  province: string | null;
  regency: string | null;
  district: string | null;
}
export interface DayRow {
  day: string;
  active_installs: number;
}

// semua data satu rentang hari, termasuk keempat tingkat wilayah,
// supaya pindah tab wilayah tidak perlu memuat lagi
export interface Bundle {
  summary: Summary | null;
  daily: DayRow[];
  geo: Record<Level, GeoRow[]>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sb = SupabaseClient<any, any, any>;

export function parseDays(v?: string): number {
  const n = Number(v);
  return (RANGES as readonly number[]).includes(n) ? n : 30;
}

export function parseLevel(v?: string): Level {
  return LEVELS.some((l) => l.id === v) ? (v as Level) : "regency";
}

export async function loadBundle(sb: Sb, days: number): Promise<Bundle> {
  const [sum, daily, ...geo] = await Promise.all([
    sb.rpc("track_summary", { p_days: days }),
    sb.rpc("track_daily", { p_days: days }),
    ...LEVELS.map((l) => sb.rpc("track_geo", { p_level: l.id, p_days: days })),
  ]);

  const err = sum.error || daily.error || geo.find((g) => g.error)?.error;
  if (err) throw new Error(err.message);

  return {
    summary: ((sum.data as Summary[] | null) ?? [])[0] ?? null,
    daily: (daily.data as DayRow[] | null) ?? [],
    geo: Object.fromEntries(
      LEVELS.map((l, i) => [l.id, (geo[i].data as GeoRow[] | null) ?? []]),
    ) as Record<Level, GeoRow[]>,
  };
}

export async function loadSessions(sb: Sb, limit = 30): Promise<SessionRow[]> {
  const { data, error } = await sb.rpc("track_recent_sessions", {
    p_limit: limit,
  });
  if (error) throw new Error(error.message);
  return (data as SessionRow[] | null) ?? [];
}

// hapus satu sesi (hanya admin)
export async function deleteSession(
  sb: Sb,
  sessionId: string,
): Promise<number> {
  const { data, error } = await sb.rpc("track_delete_session", {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

// hapus semua data satu perangkat (hanya admin)
export async function deleteInstall(
  sb: Sb,
  installId: string,
): Promise<number> {
  const { data, error } = await sb.rpc("track_delete_install", {
    p_install_id: installId,
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

// tanggal hari ini di WIB, format YYYY-MM-DD
export function todayWib(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
}
