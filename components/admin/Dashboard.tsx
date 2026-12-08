// Simpan di: components/admin/Dashboard.tsx (ganti file lama)

"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import DailyChart from "@/components/admin/DailyChart";
import RegionDonut, { type Slice } from "@/components/admin/RegionDonut";
import {
  LEVELS,
  RANGES,
  deleteInstall,
  deleteSession,
  loadBundle,
  loadSessions,
  todayWib,
  type Bundle,
  type Level,
  type SessionRow,
} from "@/lib/track";

// cadangan bila realtime belum aktif di Supabase
const POLL_MS = 10000;
// banyak event beruntun digabung jadi satu muat ulang
const DEBOUNCE_MS = 800;
const ONLINE_MS = 6 * 60e3;

// urutan induk dari yang terkecil
const ORDER = ["district", "regency", "province", "country"] as const;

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

const placeOf = (r: SessionRow) =>
  [r.district, r.regency, r.province, r.country].filter(Boolean).join(", ") ||
  "tidak diketahui";

// isi hari tanpa data dengan 0; dihitung dari tanggal "today" (bukan jam
// saat render) supaya hasil server dan browser sama
function fillDays(
  rows: { day: string; active_installs: number }[],
  days: number,
  today: string,
) {
  const map = new Map(rows.map((r) => [r.day, r.active_installs]));
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(end - (days - 1 - i) * 864e5)
      .toISOString()
      .slice(0, 10);
    return { day, value: map.get(day) ?? 0 };
  });
}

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

// ---------- halaman ----------

export default function Dashboard({
  initialDays,
  initialLevel,
  initialBundle,
  initialSessions,
  initialError,
  initialToday,
}: {
  initialDays: number;
  initialLevel: Level;
  initialBundle: Bundle | null;
  initialSessions: SessionRow[];
  initialError: string | null;
  initialToday: string;
}) {
  const sb = useMemo(() => createClient(), []);

  const [days, setDays] = useState(initialDays);
  // rentang terakhir yang sudah termuat, dipakai selama rentang baru dimuat
  const [fallbackDays, setFallbackDays] = useState(initialDays);
  const [level, setLevel] = useState<Level>(initialLevel);
  const [cache, setCache] = useState<Record<number, Bundle>>(
    initialBundle ? { [initialDays]: initialBundle } : {},
  );
  const [sessions, setSessions] = useState(initialSessions);
  const [error, setError] = useState(initialError);
  const [live, setLive] = useState(false);
  // waktu baru dibaca setelah tampil di browser
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [today, setToday] = useState(initialToday);
  // sesi yang baru masuk (disorot sebentar)
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  // perangkat yang daftar sesinya sedang dibuka
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  // konfirmasi hapus: id sesi yang sedang ditanya
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const daysRef = useRef(days);
  useEffect(() => {
    daysRef.current = days;
  }, [days]);

  const knownSessions = useRef(
    new Set(initialSessions.map((s) => s.session_id)),
  );
  // sesi terbaru yang sudah terlihat; yang lebih baru dari ini disorot
  const newestStart = useRef(
    Math.max(0, ...initialSessions.map((s) => Date.parse(s.started_at))),
  );

  // muat satu rentang hari (semua tingkat wilayah sekaligus)
  const refreshDays = useCallback(
    async (d: number) => {
      try {
        const b = await loadBundle(sb, d);
        setCache((c) => ({ ...c, [d]: b }));
        setError(null);
        setUpdatedAt(Date.now());
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [sb],
  );

  const refreshSessions = useCallback(async () => {
    try {
      const rows = await loadSessions(sb);
      // sesi lama yang naik ke daftar setelah ada yang dihapus tidak disorot
      const added = rows
        .filter(
          (r) =>
            !knownSessions.current.has(r.session_id) &&
            Date.parse(r.started_at) > newestStart.current,
        )
        .map((r) => r.session_id);
      rows.forEach((r) => {
        knownSessions.current.add(r.session_id);
        newestStart.current = Math.max(
          newestStart.current,
          Date.parse(r.started_at),
        );
      });
      setSessions(rows);
      if (added.length) {
        setFresh(new Set(added));
        window.setTimeout(() => setFresh(new Set()), 4000);
      }
    } catch {
      // error utama sudah ditampilkan oleh refreshDays
    }
  }, [sb]);

  // rentang yang sedang dilihat + sesi (rentang lain diperbarui saat dipilih)
  const refreshNow = useCallback(async () => {
    await Promise.all([refreshDays(daysRef.current), refreshSessions()]);
  }, [refreshDays, refreshSessions]);

  // jam mulai dibaca di browser (lewat callback, bukan langsung di effect)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const t = Date.now();
      setNow(t);
      setUpdatedAt(t);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // muat rentang lain di latar supaya pindah tab instan
  useEffect(() => {
    RANGES.forEach((d) => {
      if (d !== initialDays || !initialBundle) void refreshDays(d);
    });
    // sekali saat dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // realtime: setiap perubahan tabel statistik memicu muat ulang
  useEffect(() => {
    let timer: number | undefined;
    const bump = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refreshNow(), DEBOUNCE_MS);
    };

    const channel = sb
      .channel("admin-track")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_events" },
        bump,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_installs" },
        bump,
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    return () => {
      window.clearTimeout(timer);
      void sb.removeChannel(channel);
    };
  }, [sb, refreshNow]);

  // cadangan polling + perbarui saat tab browser kembali aktif
  useEffect(() => {
    const tick = window.setInterval(() => {
      setNow(Date.now());
      setToday(todayWib());
      if (document.visibilityState === "visible") void refreshNow();
    }, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshNow();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshNow]);

  // ganti tab: tampil dari cache, perbarui di latar, alamat ikut berubah
  const select = (d: number, l: Level) => {
    if (cache[days]) setFallbackDays(days);
    setDays(d);
    setLevel(l);
    window.history.replaceState(null, "", `/admin?days=${d}&level=${l}`);
    if (d !== days) void refreshDays(d);
  };

  const toggleDevice = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setConfirmId(null);
  };

  // hapus sesi / perangkat, lalu semua rentang dimuat ulang
  const remove = async (row: SessionRow, all: boolean) => {
    setBusy(true);
    try {
      if (all) await deleteInstall(sb, row.install_id);
      else await deleteSession(sb, row.session_id);

      setSessions((list) =>
        list.filter((x) =>
          all
            ? x.install_id !== row.install_id
            : x.session_id !== row.session_id,
        ),
      );
      setNotice(
        all
          ? `Semua data perangkat ${row.install_id.slice(0, 8)} dihapus.`
          : "Sesi dihapus.",
      );
      window.setTimeout(() => setNotice(null), 3000);

      await Promise.all([
        ...RANGES.map((d) => refreshDays(d)),
        refreshSessions(),
      ]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setConfirmId(null);
    }
  };

  const bundle = cache[days] ?? cache[fallbackDays] ?? null;
  const loading = !cache[days];

  const s = bundle?.summary ?? null;
  const geoRows = bundle?.geo[level] ?? [];
  const chart = fillDays(bundle?.daily ?? [], days, today);
  const maxInstalls = Math.max(1, ...geoRows.map((r) => r.installs));

  // donat: 5 wilayah teratas, sisanya digabung jadi "Lainnya"
  const nameOf = (r: (typeof geoRows)[number]) => r[level] ?? "Tidak diketahui";
  const slices: Slice[] = geoRows
    .slice(0, 5)
    .map((r) => ({ name: nameOf(r), value: r.installs }));
  const rest = geoRows.slice(5).reduce((a, r) => a + r.installs, 0);
  if (rest > 0) slices.push({ name: "Lainnya", value: rest, other: true });

  // sesi dikelompokkan per perangkat, yang terbaru di atas
  const devices = new Map<string, SessionRow[]>();
  [...sessions]
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
    .forEach((r) => {
      const list = devices.get(r.install_id);
      if (list) list.push(r);
      else devices.set(r.install_id, [r]);
    });
  const isOnline = (r: SessionRow) =>
    now > 0 && now - Date.parse(r.last_seen) < ONLINE_MS;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Pemakaian aplikasi
          </h1>
          <p className="text-sm text-[#6e6e73]">
            Waktu mengikuti WIB. Hanya perangkat yang mengizinkan statistik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs text-[#6e6e73] ring-1 ring-black/[0.06]">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                live ? "bg-[#34c759]" : "bg-[#c7c7cc]"
              }`}
            />
            {live ? "Langsung" : `Tiap ${POLL_MS / 1000} detik`}
            {updatedAt !== null && `, ${clock(updatedAt)}`}
          </span>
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
          Data gagal dimuat: {error}. Pastikan schema.sql sudah dijalankan dan
          akunmu ada di admin_users.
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
              note="aktif 6 menit terakhir"
            />
            <Stat label="Aktif hari ini" value={nf(s.active_today)} />
            <Stat label={`Aktif ${days} hari`} value={nf(s.active_range)} />
            <Stat
              label="Total terpasang"
              value={nf(s.total_installs)}
              note={`${nf(s.new_range)} baru dalam ${days} hari`}
            />
            <Stat label={`Sesi ${days} hari`} value={nf(s.sessions_range)} />
            <Stat
              label="Rata-rata durasi sesi"
              value={`${s.avg_session_min} mnt`}
              note="perkiraan, tiap 5 menit"
            />
          </section>
        )}

        <Panel title="Pengguna aktif per hari">
          <DailyChart data={chart} />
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
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="text-xs text-[#86868b]">
                    <tr>
                      <th className="w-8 pb-2 font-normal">#</th>
                      <th className="pb-2 font-normal">Wilayah</th>
                      <th className="pb-2 font-normal">Perangkat</th>
                      <th className="pb-2 font-normal">Sesi</th>
                      <th className="pb-2 font-normal">Terakhir aktif</th>
                    </tr>
                  </thead>
                  <tbody>
                    {geoRows.map((r, i) => {
                      const parents = ORDER.slice(ORDER.indexOf(level) + 1)
                        .map((k) => r[k])
                        .filter(Boolean)
                        .join(", ");
                      return (
                        <tr
                          key={`${level}-${r[level] ?? "-"}-${parents}-${i}`}
                          className="border-t border-black/[0.06]"
                        >
                          <td className="py-2.5 pr-2 text-xs tabular-nums text-[#86868b]">
                            {i + 1}
                          </td>
                          <td className="py-2.5 pr-4">
                            <div
                              className={
                                r[level] ? "font-medium" : "text-[#86868b]"
                              }
                            >
                              {r[level] ??
                                (level === "country"
                                  ? "Tidak diketahui"
                                  : "(tidak diketahui)")}
                            </div>
                            {parents && (
                              <div className="text-xs text-[#86868b]">
                                {parents}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="w-8 tabular-nums">
                                {nf(r.installs)}
                              </span>
                              <span className="h-1.5 w-24 overflow-hidden rounded-full bg-black/[0.06]">
                                <span
                                  className="block h-full rounded-full bg-[#0071e3] transition-[width] duration-500"
                                  style={{
                                    width: `${(r.installs / maxInstalls) * 100}%`,
                                  }}
                                />
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 tabular-nums">
                            {nf(r.sessions)}
                          </td>
                          <td className="py-2.5 text-[#6e6e73]">
                            {wib(r.last_seen)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Sesi terbaru per perangkat">
        {sessions.length === 0 ? (
          <p className="py-6 text-sm text-[#6e6e73]">Belum ada sesi.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs text-[#86868b]">
                <tr>
                  <th className="pb-2 font-normal">Perangkat</th>
                  <th className="pb-2 font-normal">Status</th>
                  <th className="pb-2 font-normal">Lokasi terakhir</th>
                  <th className="pb-2 font-normal">Versi</th>
                  <th className="pb-2 text-right font-normal">Riwayat</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(devices, ([id, list]) => {
                  const latest = list[0];
                  const active = list.some(isOnline);
                  const ended = list.filter((r) => !isOnline(r));
                  const open = openIds.has(id) && ended.length > 0;
                  return (
                    <Fragment key={id}>
                      <tr
                        className={`border-t border-black/[0.06] transition-colors duration-1000 ${
                          list.some((r) => fresh.has(r.session_id))
                            ? "bg-[#0071e3]/[0.07]"
                            : ""
                        }`}
                      >
                        <td className="py-2.5 pr-4">
                          <span className="rounded-md bg-black/[0.04] px-1.5 py-0.5 font-[family-name:var(--font-geist-mono)] text-xs text-[#6e6e73]">
                            {id.slice(0, 8)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-4">
                          {active ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#34c759]/[0.12] px-2 py-0.5 text-xs text-[#1a7a32]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#34c759]" />
                              Aktif
                            </span>
                          ) : (
                            <span className="text-[#6e6e73]">
                              Terakhir {wib(latest.last_seen)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4">{placeOf(latest)}</td>
                        <td className="py-2.5 pr-4 text-[#6e6e73]">
                          {latest.app_version ?? "-"}
                        </td>
                        <td className="whitespace-nowrap py-2.5 text-right">
                          {ended.length === 0 ? (
                            <span className="text-xs text-[#86868b]">
                              Belum ada sesi berakhir
                            </span>
                          ) : (
                            <button
                              type="button"
                              aria-expanded={open}
                              onClick={() => toggleDevice(id)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-3 py-1 text-xs hover:bg-black/[0.08]"
                            >
                              {ended.length} sesi berakhir
                              <span
                                aria-hidden
                                className={`transition-transform ${open ? "rotate-180" : ""}`}
                              >
                                ▾
                              </span>
                            </button>
                          )}
                        </td>
                      </tr>

                      {open && (
                        <tr>
                          <td colSpan={5} className="pb-3">
                            <ul className="divide-y divide-black/[0.06] rounded-xl bg-black/[0.03] px-4">
                              {ended.map((r) => (
                                <li
                                  key={r.session_id}
                                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-xs"
                                >
                                  <span className="tabular-nums">
                                    {wib(r.started_at)} sampai{" "}
                                    {wib(r.last_seen)}
                                  </span>
                                  <span className="tabular-nums">
                                    {r.duration_min} mnt
                                  </span>
                                  <span className="text-[#6e6e73]">
                                    {placeOf(r)}
                                  </span>
                                  <span className="text-[#86868b]">
                                    versi {r.app_version ?? "-"}
                                  </span>

                                  <span className="ml-auto inline-flex flex-wrap items-center gap-1">
                                    {confirmId === r.session_id ? (
                                      <>
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void remove(r, false)}
                                          className="rounded-full bg-[#d70015] px-2.5 py-1 text-white hover:bg-[#b30012] disabled:opacity-50"
                                        >
                                          Hapus sesi ini
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void remove(r, true)}
                                          className="rounded-full px-2.5 py-1 text-[#d70015] ring-1 ring-[#d70015]/40 hover:bg-[#d70015]/[0.06] disabled:opacity-50"
                                        >
                                          Hapus semua data perangkat
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => setConfirmId(null)}
                                          className="rounded-full px-2.5 py-1 text-[#6e6e73] hover:bg-black/[0.05]"
                                        >
                                          Batal
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmId(r.session_id)
                                        }
                                        aria-label={`Hapus sesi ${wib(r.started_at)}`}
                                        className="rounded-full px-2.5 py-1 text-[#6e6e73] hover:bg-black/[0.05] hover:text-[#d70015]"
                                      >
                                        Hapus
                                      </button>
                                    )}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
