// FILE BARU
// Simpan di: src/app/admin/page.tsx
// Dashboard: ringkasan, grafik harian, sebaran wilayah, sesi terbaru.
// Alamat: /admin  (?days=7|30|90 & level=country|province|regency|district)

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import DailyChart from "@/components/admin/DailyChart";

const RANGES = [7, 30, 90];
const LEVELS = [
  { id: "country", label: "Negara" },
  { id: "province", label: "Provinsi" },
  { id: "regency", label: "Kota / Kabupaten" },
  { id: "district", label: "Kecamatan" },
] as const;
type Level = (typeof LEVELS)[number]["id"];

// urutan induk dari yang terkecil
const ORDER = ["district", "regency", "province", "country"] as const;

interface Summary {
  total_installs: number;
  online_now: number;
  active_today: number;
  active_range: number;
  new_range: number;
  sessions_range: number;
  avg_session_min: number;
}
interface GeoRow {
  country: string | null;
  province: string | null;
  regency: string | null;
  district: string | null;
  installs: number;
  sessions: number;
  last_seen: string;
}
interface SessionRow {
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

const nf = (n: number) => Number(n ?? 0).toLocaleString("id-ID");

const wib = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

// isi hari tanpa data dengan 0
function fillDays(rows: { day: string; active_installs: number }[], days: number) {
  const fmt = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });
  const map = new Map(rows.map((r) => [r.day, r.active_installs]));
  return Array.from({ length: days }, (_, i) => {
    const day = fmt.format(new Date(Date.now() - (days - 1 - i) * 864e5));
    return { day, value: map.get(day) ?? 0 };
  });
}

function Card({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
      <div className="text-xs text-[#6e6e73]">{label}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight">{value}</div>
      {note && <div className="mt-1 text-xs text-[#86868b]">{note}</div>}
    </div>
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; level?: string }>;
}) {
  const sp = await searchParams;
  const days = RANGES.includes(Number(sp.days)) ? Number(sp.days) : 30;
  const level: Level = LEVELS.some((l) => l.id === sp.level) ? (sp.level as Level) : "regency";

  const supabase = await createClient();
  const [sum, daily, geo, sess] = await Promise.all([
    supabase.rpc("track_summary", { p_days: days }),
    supabase.rpc("track_daily", { p_days: days }),
    supabase.rpc("track_geo", { p_level: level, p_days: days }),
    supabase.rpc("track_recent_sessions", { p_limit: 30 }),
  ]);

  const err = sum.error || daily.error || geo.error || sess.error;
  const s = ((sum.data as Summary[] | null) ?? [])[0];
  const geoRows = (geo.data as GeoRow[] | null) ?? [];
  const sessions = (sess.data as SessionRow[] | null) ?? [];
  const chart = fillDays((daily.data as { day: string; active_installs: number }[] | null) ?? [], days);
  const maxInstalls = Math.max(1, ...geoRows.map((r) => r.installs));
  const href = (d: number, l: Level) => `/admin?days=${d}&level=${l}`;

  const tab = (on: boolean) =>
    `rounded-full px-3 py-1 text-xs transition ${
      on ? "bg-[#1d1d1f] text-white" : "text-[#6e6e73] hover:bg-black/[0.05]"
    }`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pemakaian aplikasi</h1>
          <p className="text-sm text-[#6e6e73]">Waktu mengikuti WIB. Hanya perangkat yang mengizinkan statistik.</p>
        </div>
        <div className="flex gap-1">
          {RANGES.map((d) => (
            <Link key={d} href={href(d, level)} className={tab(d === days)}>
              {d} hari
            </Link>
          ))}
        </div>
      </div>

      {err && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          Data gagal dimuat: {err.message}. Pastikan schema.sql sudah dijalankan dan akunmu ada di admin_users.
        </p>
      )}

      {s && (
        <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Card label="Online sekarang" value={nf(s.online_now)} note="aktif 6 menit terakhir" />
          <Card label="Aktif hari ini" value={nf(s.active_today)} />
          <Card label={`Aktif ${days} hari`} value={nf(s.active_range)} />
          <Card label="Total terpasang" value={nf(s.total_installs)} note={`${nf(s.new_range)} baru dalam ${days} hari`} />
          <Card label={`Sesi ${days} hari`} value={nf(s.sessions_range)} />
          <Card label="Rata-rata durasi sesi" value={`${s.avg_session_min} mnt`} note="perkiraan, tiap 5 menit" />
        </section>
      )}

      <section className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
        <h2 className="mb-4 text-sm font-semibold">Pengguna aktif per hari</h2>
        <DailyChart data={chart} />
      </section>

      <section className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Wilayah pengguna</h2>
          <div className="flex flex-wrap gap-1">
            {LEVELS.map((l) => (
              <Link key={l.id} href={href(days, l.id)} className={tab(l.id === level)}>
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        {geoRows.length === 0 ? (
          <p className="py-6 text-sm text-[#6e6e73]">Belum ada data untuk periode ini.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-[#86868b]">
                <tr>
                  <th className="pb-2 font-normal">Wilayah</th>
                  <th className="pb-2 font-normal">Perangkat</th>
                  <th className="pb-2 font-normal">Sesi</th>
                  <th className="pb-2 font-normal">Terakhir aktif</th>
                </tr>
              </thead>
              <tbody>
                {geoRows.map((r, i) => {
                  const name = r[level] ?? (level === "country" ? "Tidak diketahui" : "(tidak diketahui)");
                  const parents = ORDER.slice(ORDER.indexOf(level) + 1)
                    .map((k) => r[k])
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <tr key={i} className="border-t border-black/[0.06]">
                      <td className="py-2 pr-4">
                        <div className={r[level] ? "font-medium" : "text-[#86868b]"}>{name}</div>
                        {parents && <div className="text-xs text-[#86868b]">{parents}</div>}
                      </td>
                      <td className="py-2 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="w-8 tabular-nums">{nf(r.installs)}</span>
                          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-black/[0.06]">
                            <span
                              className="block h-full rounded-full bg-[#0071e3]"
                              style={{ width: `${(r.installs / maxInstalls) * 100}%` }}
                            />
                          </span>
                        </div>
                      </td>
                      <td className="py-2 pr-4 tabular-nums">{nf(r.sessions)}</td>
                      <td className="py-2 text-[#6e6e73]">{wib(r.last_seen)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
        <h2 className="mb-4 text-sm font-semibold">Sesi terbaru</h2>
        {sessions.length === 0 ? (
          <p className="py-6 text-sm text-[#6e6e73]">Belum ada sesi.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-[#86868b]">
                <tr>
                  <th className="pb-2 font-normal">Mulai</th>
                  <th className="pb-2 font-normal">Durasi</th>
                  <th className="pb-2 font-normal">Lokasi</th>
                  <th className="pb-2 font-normal">Versi</th>
                  <th className="pb-2 font-normal">Perangkat</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((r) => {
                  const live = Date.now() - new Date(r.last_seen).getTime() < 6 * 60e3;
                  const place = [r.district, r.regency, r.province, r.country].filter(Boolean).join(", ");
                  return (
                    <tr key={r.session_id} className="border-t border-black/[0.06]">
                      <td className="py-2 pr-4 whitespace-nowrap">{wib(r.started_at)}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {live ? (
                          <span className="text-[#1a9b3c]">sedang aktif</span>
                        ) : (
                          `${r.duration_min} mnt`
                        )}
                      </td>
                      <td className="py-2 pr-4">{place || <span className="text-[#86868b]">tidak diketahui</span>}</td>
                      <td className="py-2 pr-4 text-[#6e6e73]">{r.app_version ?? "-"}</td>
                      <td className="py-2 font-[family-name:var(--font-geist-mono)] text-xs text-[#86868b]">
                        {r.install_id.slice(0, 8)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
