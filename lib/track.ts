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
  online_now: number;
  active_today: number;
  active_7d: number;
  active_30d: number;
  total_installs: number;
  new_range: number;
  downloads_total: number;
  downloads_range: number;
}

export interface DayRow {
  day: string;
  active: number;
  new: number;
  downloads: number;
}

export interface Count {
  name: string;
  count: number;
}

export interface GeoRow {
  name: string | null;
  parent: string | null;
  devices: number;
  last_seen: string;
}

// semua angka dashboard untuk satu rentang hari, dalam satu panggilan
export interface Overview {
  summary: Summary;
  daily: DayRow[];
  versions: Count[];
  os: Count[];
  geo: Record<Level, GeoRow[]>;
}

export interface DeviceRow {
  install_id: string;
  first_seen: string;
  last_seen: string;
  online: boolean;
  app_version: string | null;
  os: string | null;
  country: string | null;
  province: string | null;
  regency: string | null;
  district: string | null;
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

export async function loadOverview(sb: Sb, days: number): Promise<Overview> {
  const { data, error } = await sb.rpc("admin_overview", { p_days: days });
  if (error) throw new Error(error.message);
  return data as Overview;
}

export async function loadDevices(sb: Sb, limit = 15): Promise<DeviceRow[]> {
  const { data, error } = await sb.rpc("admin_devices", { p_limit: limit });
  if (error) throw new Error(error.message);
  return (data as DeviceRow[] | null) ?? [];
}

// hapus satu perangkat beserta riwayat harinya (hanya admin)
export async function deleteDevice(
  sb: Sb,
  installId: string,
): Promise<number> {
  const { data, error } = await sb.rpc("admin_delete_device", {
    p_install_id: installId,
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}
