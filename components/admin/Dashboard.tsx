"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import DailyChart from "@/components/admin/DailyChart";
import RegionDonut, { type Slice } from "@/components/admin/RegionDonut";
import {
  LEVELS,
  RANGES,
  deleteDevice,
  loadDevices,
  loadOverview,
  type Count,
  type DeviceRow,
  type Level,
  type Overview,
} from "@/lib/track";

// Tanpa realtime. Muat ulang tiap 1 menit hanya saat tab terlihat,
// dan satu muat ulang = satu panggilan kecil (ringkasan) + satu daftar 15 perangkat.
const POLL_MS = 30_000;
const MIN_GAP_MS = 30_000;

const METRICS = [
  { id: "active", label: "Aktif", unit: "pengguna aktif" },
  { id: "new", label: "Baru", unit: "pengguna baru" },
  { id: "downloads", label: "Unduhan", unit: "unduhan" },
] as const;
type Metric = (typeof METRICS)[number]["id"];

const nf = (n: number) => Number(n ?? 0).toLocaleString("id-ID");

const wib = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const placeOf = (d: DeviceRow) =>
  [d.district, d.regency, d.province, d.country].filter(Boolean).join(", ") ||
  "tidak diketahui";

// ---------- komponen tampilan ----------

function PulseDot() {
  return (
    <span className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34c759] opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34c759]" />
    </span>
  );
}

function Stat({
  label,
  value,
  note,
  dark,
  pulse,
}: {
  label: string;
  value: string;
  note?: string;
  dark?: boolean;
  pulse?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-5 ring-1 ${
        dark
          ? "bg-[#1d1d1f] text-white ring-black/80"
          : "bg-white ring-black/[0.06]"
      }`}
    >
      <div
        className={`flex items-center gap-2 text-xs ${
          dark ? "text-white/60" : "text-[#6e6e73]"
        }`}
      >
        {pulse && <PulseDot />}
        {label}
      </div>
      <div className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
        {value}
      </div>
      {note && (
        <div
          className={`mt-1 text-xs ${dark ? "text-white/45" : "text-[#86868b]"}`}
        >
          {note}
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

// tab bergaya segmen
function Segmented<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap rounded-full bg-black/[0.05] p-0.5">
      {options.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={`rounded-full px-3 py-1 text-xs transition ${
            o.id === value
              ? "bg-white text-[#1d1d1f] shadow-sm"
              : "text-[#6e6e73] hover:text-[#1d1d1f]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// daftar dengan batang proporsional (versi aplikasi, sistem operasi)
function BarList({ items }: { items: Count[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (items.length === 0) {
    return <p className="py-4 text-sm text-[#6e6e73]">Belum ada data.</p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.name}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{i.name}</span>
            <span className="tabular-nums text-[#6e6e73]">{nf(i.count)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
            <div
              className="h-full rounded-full bg-[#0071e3] transition-[width] duration-500"
              style={{ width: `${(i.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------- halaman ----------

export default function Dashboard({
  initialDays,
  initialLevel,
  initialOverview,
  initialDevices,
  initialError,
}: {
  initialDays: number;
  initialLevel: Level;
  initialOverview: Overview | null;
  initialDevices: DeviceRow[];
  initialError: string | null;
}) {
  const sb = useMemo(() => createClient(), []);

  const [days, setDays] = useState(initialDays);
  // rentang terakhir yang sudah termuat, dipakai selama rentang baru dimuat
  const [fallbackDays, setFallbackDays] = useState(initialDays);
  const [level, setLevel] = useState<Level>(initialLevel);
  const [metric, setMetric] = useState<Metric>("active");
  const [cache, setCache] = useState<Record<number, Overview>>(
    initialOverview ? { [initialDays]: initialOverview } : {},
  );
  const [devices, setDevices] = useState(initialDevices);
  const [error, setError] = useState(initialError);
  // waktu baru dibaca setelah tampil di browser (hindari beda server/browser)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const daysRef = useRef(days);
  useEffect(() => {
    daysRef.current = days;
  }, [days]);
  const lastRun = useRef(0);

  const refresh = useCallback(
    async (d: number) => {
      setRefreshing(true);
      try {
        const [ov, dv] = await Promise.all([
          loadOverview(sb, d),
          loadDevices(sb),
        ]);
        setCache((c) => ({ ...c, [d]: ov }));
        setDevices(dv);
        setError(null);
        const t = Date.now();
        lastRun.current = t;
        setUpdatedAt(t);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setRefreshing(false);
      }
    },
    [sb],
  );

  // saat dibuka: catat jam; bila data awal gagal dimuat, coba sekali lagi
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const t = Date.now();
      lastRun.current = t;
      setUpdatedAt(t);
      if (!initialOverview) void refresh(initialDays);
    }, 0);
    return () => window.clearTimeout(timer);
    // sekali saat dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // muat ulang berkala, hanya saat tab terlihat
  useEffect(() => {
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh(daysRef.current);
      }
    }, POLL_MS);

    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastRun.current > MIN_GAP_MS
      ) {
        void refresh(daysRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // ganti rentang / tingkat wilayah: tampil dari cache, alamat ikut berubah
  const select = (d: number, l: Level) => {
    if (cache[days]) setFallbackDays(days);
    setDays(d);
    setLevel(l);
    window.history.replaceState(null, "", `/admin?days=${d}&level=${l}`);
    if (d !== days) void refresh(d);
  };

  const remove = async (id: string) => {
    setBusy(true);
    try {
      await deleteDevice(sb, id);
      setNotice("Perangkat dihapus dari statistik.");
      window.setTimeout(() => setNotice(null), 3000);
      await refresh(daysRef.current);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setConfirmId(null);
    }
  };

  const data = cache[days] ?? cache[fallbackDays] ?? null;
  const loading = !cache[days];
  const s = data?.summary ?? null;

  const metricInfo = METRICS.find((m) => m.id === metric) ?? METRICS[0];
  const chart = (data?.daily ?? []).map((r) => ({
    day: r.day,
    value: r[metric],
  }));

  const geoRows = data?.geo[level] ?? [];
  const maxDevices = Math.max(1, ...geoRows.map((r) => r.devices));
  // donat: 5 wilayah teratas, sisanya digabung jadi "Lainnya"
  const slices: Slice[] = geoRows.slice(0, 5).map((r) => ({
    name: r.name ?? "Tidak diketahui",
    value: r.devices,
  }));
  const rest = geoRows.slice(5).reduce((a, r) => a + r.devices, 0);
  if (rest > 0) slices.push({ name: "Lainnya", value: rest, other: true });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Pengguna aplikasi
          </h1>
          <p className="text-sm text-[#6e6e73]">
            Waktu mengikuti WIB. Hanya perangkat yang mengizinkan statistik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void refresh(days)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs text-[#6e6e73] ring-1 ring-black/[0.06] transition hover:text-[#1d1d1f] disabled:opacity-60"
          >
            <span
              aria-hidden
              className={refreshing ? "inline-block animate-spin" : ""}
            >
              ↻
            </span>
            {refreshing ? "Memuat" : "Muat ulang"}
            {updatedAt !== null && !refreshing && `, ${clock(updatedAt)}`}
          </button>
          <Segmented
            value={days as number}
            options={RANGES.map((d) => ({
              id: d as number,
              label: `${d} hari`,
            }))}
            onChange={(d) => select(d, level)}
          />
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          Data gagal dimuat: {error}. Pastikan supabase/schema.sql sudah
          dijalankan dan akunmu ada di admin_users.
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-xl bg-[#1a9b3c]/[0.08] p-4 text-sm text-[#1a7a32]"
        >
          {notice}
        </p>
      )}

      <div
        className={`flex flex-col gap-8 transition-opacity ${
          loading ? "opacity-50" : ""
        }`}
        aria-busy={loading}
      >
        {s && (
          <section
            aria-label="Ringkasan"
            className="grid grid-cols-2 gap-3 md:grid-cols-3"
          >
            <Stat
              dark
              pulse={s.online_now > 0}
              label="Online sekarang"
              value={nf(s.online_now)}
              note="mengirim sinyal 6 menit terakhir"
            />
            <Stat
              label="Aktif hari ini"
              value={nf(s.active_today)}
              note="membuka aplikasi hari ini"
            />
            <Stat label="Aktif 7 hari" value={nf(s.active_7d)} />
            <Stat label="Aktif 30 hari" value={nf(s.active_30d)} />
            <Stat
              label="Total terpasang"
              value={nf(s.total_installs)}
              note={`${nf(s.new_range)} baru dalam ${days} hari`}
            />
            <Stat
              label="Total unduhan"
              value={nf(s.downloads_total)}
              note={`${nf(s.downloads_range)} dalam ${days} hari`}
            />
          </section>
        )}

        <Panel
          title="Tren harian"
          aside={
            <Segmented
              value={metric}
              options={METRICS.map((m) => ({ id: m.id, label: m.label }))}
              onChange={setMetric}
            />
          }
        >
          <DailyChart data={chart} unit={metricInfo.unit} />
        </Panel>

        <Panel
          title="Wilayah pengguna"
          aside={
            <Segmented
              value={level}
              options={LEVELS.map((l) => ({
                id: l.id as Level,
                label: l.label,
              }))}
              onChange={(l) => select(days, l)}
            />
          }
        >
          {geoRows.length === 0 ? (
            <p className="py-6 text-sm text-[#6e6e73]">
              Belum ada data untuk periode ini.
            </p>
          ) : (
            <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
              <RegionDonut slices={slices} />

              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="text-xs text-[#86868b]">
                    <tr>
                      <th className="w-8 pb-2 font-normal">#</th>
                      <th className="pb-2 font-normal">Wilayah</th>
                      <th className="pb-2 font-normal">Perangkat aktif</th>
                      <th className="pb-2 font-normal">Terakhir aktif</th>
                    </tr>
                  </thead>
                  <tbody>
                    {geoRows.map((r, i) => (
                      <tr
                        key={`${level}-${i}`}
                        className="border-t border-black/[0.06]"
                      >
                        <td className="py-2.5 pr-2 text-xs tabular-nums text-[#86868b]">
                          {i + 1}
                        </td>
                        <td className="py-2.5 pr-4">
                          <div
                            className={
                              r.name ? "font-medium" : "text-[#86868b]"
                            }
                          >
                            {r.name ?? "Tidak diketahui"}
                          </div>
                          {r.parent && (
                            <div className="text-xs text-[#86868b]">
                              {r.parent}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-4">
                          <div className="flex items-center gap-2">
                            <span className="w-8 tabular-nums">
                              {nf(r.devices)}
                            </span>
                            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-black/[0.06]">
                              <span
                                className="block h-full rounded-full bg-[#0071e3] transition-[width] duration-500"
                                style={{
                                  width: `${(r.devices / maxDevices) * 100}%`,
                                }}
                              />
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 text-[#6e6e73]">
                          {wib(r.last_seen)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Panel>

        <div className="grid gap-8 md:grid-cols-2">
          <Panel title="Versi aplikasi">
            <BarList items={data?.versions ?? []} />
          </Panel>
          <Panel title="Sistem operasi">
            <BarList items={data?.os ?? []} />
          </Panel>
        </div>
      </div>

      <Panel title="Perangkat terakhir aktif">
        {devices.length === 0 ? (
          <p className="py-6 text-sm text-[#6e6e73]">Belum ada perangkat.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs text-[#86868b]">
                <tr>
                  <th className="pb-2 font-normal">Perangkat</th>
                  <th className="pb-2 font-normal">Status</th>
                  <th className="pb-2 font-normal">Lokasi</th>
                  <th className="pb-2 font-normal">Versi / OS</th>
                  <th className="pb-2 font-normal">Pertama dipasang</th>
                  <th className="pb-2 text-right font-normal" />
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr
                    key={d.install_id}
                    className="border-t border-black/[0.06]"
                  >
                    <td className="py-2.5 pr-4">
                      <span className="rounded-md bg-black/[0.04] px-1.5 py-0.5 font-[family-name:var(--font-geist-mono)] text-xs text-[#6e6e73]">
                        {d.install_id.slice(0, 8)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4">
                      {d.online ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#34c759]/[0.12] px-2 py-0.5 text-xs text-[#1a7a32]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#34c759]" />
                          Online
                        </span>
                      ) : (
                        <span className="text-[#6e6e73]">
                          {wib(d.last_seen)}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4">{placeOf(d)}</td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-[#6e6e73]">
                      {d.app_version ?? "-"}
                      {d.os ? ` · ${d.os}` : ""}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-[#6e6e73]">
                      {wib(d.first_seen)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 text-right">
                      {confirmId === d.install_id ? (
                        <span className="inline-flex items-center gap-1 text-xs">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void remove(d.install_id)}
                            className="rounded-full bg-[#d70015] px-2.5 py-1 text-white hover:bg-[#b30012] disabled:opacity-50"
                          >
                            Ya, hapus
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmId(null)}
                            className="rounded-full px-2.5 py-1 text-[#6e6e73] hover:bg-black/[0.05]"
                          >
                            Batal
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmId(d.install_id)}
                          aria-label={`Hapus perangkat ${d.install_id.slice(0, 8)}`}
                          className="rounded-full px-2.5 py-1 text-xs text-[#6e6e73] hover:bg-black/[0.05] hover:text-[#d70015]"
                        >
                          Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-[#86868b]">
          Menghapus perangkat membuang datanya dari statistik. Bila aplikasinya
          masih dipakai, perangkat muncul lagi saat mengirim sinyal berikutnya.
        </p>
      </Panel>

      <p className="text-xs leading-relaxed text-[#86868b]">
        <b className="font-medium text-[#6e6e73]">Aktif</b> = perangkat yang
        membuka aplikasi minimal sekali pada hari itu.{" "}
        <b className="font-medium text-[#6e6e73]">Terpasang</b> = perangkat
        berbeda yang pernah mengirim data.{" "}
        <b className="font-medium text-[#6e6e73]">Unduhan</b> = klik tombol
        unduh di website, bukan jumlah instalasi.
      </p>
    </div>
  );
}
