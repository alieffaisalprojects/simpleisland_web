// FILE BARU
// Simpan di: src/components/admin/Dashboard.tsx
// Dashboard di browser:
// - pindah rentang hari / tingkat wilayah langsung dari cache (tanpa muat halaman)
// - semua rentang dimuat di latar sejak awal, lalu diperbarui diam-diam
// - data baru masuk lewat Supabase Realtime; cadangan polling tiap 15 detik
// - hapus satu sesi atau semua data satu perangkat (dengan konfirmasi)

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import DailyChart from "@/components/admin/DailyChart";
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
const POLL_MS = 15000;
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

function Card({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
      <div className="text-xs text-[#6e6e73]">{label}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
        {value}
      </div>
      {note && <div className="mt-1 text-xs text-[#86868b]">{note}</div>}
    </div>
  );
}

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
  const [level, setLevel] = useState<Level>(initialLevel);
  const [cache, setCache] = useState<Record<number, Bundle>>(
    initialBundle ? { [initialDays]: initialBundle } : {},
  );
  const [sessions, setSessions] = useState(initialSessions);
  const [error, setError] = useState(initialError);
  const [live, setLive] = useState(false);
  // waktu baru dibaca setelah tampil di browser (server dan browser
  // harus menghasilkan HTML yang sama)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [today, setToday] = useState(initialToday);
  // sesi yang baru masuk (disorot sebentar)
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  // konfirmasi hapus: id sesi yang sedang ditanya
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const daysRef = useRef(days);
  daysRef.current = days;
  const knownSessions = useRef(
    new Set(initialSessions.map((s) => s.session_id)),
  );
  // sesi terbaru yang sudah terlihat; yang lebih baru dari ini disorot
  const newestStart = useRef(
    Math.max(0, ...initialSessions.map((s) => Date.parse(s.started_at))),
  );
  // tampilan terakhir, dipakai bila rentang baru belum termuat
  const lastBundle = useRef<Bundle | null>(initialBundle);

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

  // jam mulai dibaca di browser
  useEffect(() => {
    const t = Date.now();
    setNow(t);
    setUpdatedAt(t);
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
    setDays(d);
    setLevel(l);
    window.history.replaceState(null, "", `/admin?days=${d}&level=${l}`);
    if (d !== days) void refreshDays(d);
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

  const bundle = cache[days] ?? lastBundle.current;
  if (cache[days]) lastBundle.current = cache[days];
  const loading = !cache[days];

  const s = bundle?.summary ?? null;
  const geoRows = bundle?.geo[level] ?? [];
  const chart = fillDays(bundle?.daily ?? [], days, today);
  const maxInstalls = Math.max(1, ...geoRows.map((r) => r.installs));

  const tab = (on: boolean) =>
    `rounded-full px-3 py-1 text-xs transition ${
      on ? "bg-[#1d1d1f] text-white" : "text-[#6e6e73] hover:bg-black/[0.05]"
    }`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Pemakaian aplikasi
          </h1>
          <p className="text-sm text-[#6e6e73]">
            Waktu mengikuti WIB. Hanya perangkat yang mengizinkan statistik.
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#86868b]">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                live ? "bg-[#1a9b3c]" : "bg-[#c7c7cc]"
              }`}
            />
            {live ? "Langsung" : "Diperbarui tiap 15 detik"}
            {updatedAt !== null && `, terakhir ${clock(updatedAt)}`}
          </p>
        </div>
        <div className="flex gap-1">
          {RANGES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => select(d, level)}
              className={tab(d === days)}
            >
              {d} hari
            </button>
          ))}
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
            className="grid grid-cols-2 gap-3 md:grid-cols-4"
          >
            <Card
              label="Online sekarang"
              value={nf(s.online_now)}
              note="aktif 6 menit terakhir"
            />
            <Card label="Aktif hari ini" value={nf(s.active_today)} />
            <Card label={`Aktif ${days} hari`} value={nf(s.active_range)} />
            <Card
              label="Total terpasang"
              value={nf(s.total_installs)}
              note={`${nf(s.new_range)} baru dalam ${days} hari`}
            />
            <Card label={`Sesi ${days} hari`} value={nf(s.sessions_range)} />
            <Card
              label="Rata-rata durasi sesi"
              value={`${s.avg_session_min} mnt`}
              note="perkiraan, tiap 5 menit"
            />
          </section>
        )}

        <section className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
          <h2 className="mb-4 text-sm font-semibold">
            Pengguna aktif per hari
          </h2>
          <DailyChart data={chart} />
        </section>

        <section className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Wilayah pengguna</h2>
            <div className="flex flex-wrap gap-1">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => select(days, l.id)}
                  className={tab(l.id === level)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {geoRows.length === 0 ? (
            <p className="py-6 text-sm text-[#6e6e73]">
              Belum ada data untuk periode ini.
            </p>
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
                    const name =
                      r[level] ??
                      (level === "country"
                        ? "Tidak diketahui"
                        : "(tidak diketahui)");
                    const parents = ORDER.slice(ORDER.indexOf(level) + 1)
                      .map((k) => r[k])
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <tr
                        key={`${level}-${r[level] ?? "-"}-${parents}-${i}`}
                        className="border-t border-black/[0.06]"
                      >
                        <td className="py-2 pr-4">
                          <div
                            className={
                              r[level] ? "font-medium" : "text-[#86868b]"
                            }
                          >
                            {name}
                          </div>
                          {parents && (
                            <div className="text-xs text-[#86868b]">
                              {parents}
                            </div>
                          )}
                        </td>
                        <td className="py-2 pr-4">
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
                        <td className="py-2 pr-4 tabular-nums">
                          {nf(r.sessions)}
                        </td>
                        <td className="py-2 text-[#6e6e73]">
                          {wib(r.last_seen)}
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

      <section className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.06]">
        <h2 className="mb-4 text-sm font-semibold">Sesi terbaru</h2>
        {sessions.length === 0 ? (
          <p className="py-6 text-sm text-[#6e6e73]">Belum ada sesi.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs text-[#86868b]">
                <tr>
                  <th className="pb-2 font-normal">Mulai</th>
                  <th className="pb-2 font-normal">Durasi</th>
                  <th className="pb-2 font-normal">Lokasi</th>
                  <th className="pb-2 font-normal">Versi</th>
                  <th className="pb-2 font-normal">Perangkat</th>
                  <th className="pb-2 font-normal">
                    <span className="sr-only">Hapus</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((r) => {
                  const online =
                    now > 0 &&
                    now - new Date(r.last_seen).getTime() < ONLINE_MS;
                  const place = [r.district, r.regency, r.province, r.country]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <tr
                      key={r.session_id}
                      className={`border-t border-black/[0.06] transition-colors duration-1000 ${
                        fresh.has(r.session_id) ? "bg-[#0071e3]/[0.07]" : ""
                      }`}
                    >
                      <td className="whitespace-nowrap py-2 pr-4">
                        {wib(r.started_at)}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-4">
                        {online ? (
                          <span className="text-[#1a9b3c]">sedang aktif</span>
                        ) : (
                          `${r.duration_min} mnt`
                        )}
                      </td>
                      <td className="py-2 pr-4">
                        {place || (
                          <span className="text-[#86868b]">
                            tidak diketahui
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-4 text-[#6e6e73]">
                        {r.app_version ?? "-"}
                      </td>
                      <td className="py-2 font-[family-name:var(--font-geist-mono)] text-xs text-[#86868b]">
                        {r.install_id.slice(0, 8)}
                      </td>
                      <td className="whitespace-nowrap py-2 pl-2 text-right">
                        {/* hapus hanya untuk sesi yang sudah tidak aktif */}
                        {online ? null : confirmId === r.session_id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void remove(r, false)}
                              className="rounded-full bg-[#d70015] px-2.5 py-1 text-xs text-white hover:bg-[#b30012] disabled:opacity-50"
                            >
                              Hapus sesi ini
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void remove(r, true)}
                              className="rounded-full px-2.5 py-1 text-xs text-[#d70015] ring-1 ring-[#d70015]/40 hover:bg-[#d70015]/[0.06] disabled:opacity-50"
                            >
                              Hapus semua data perangkat
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmId(null)}
                              className="rounded-full px-2.5 py-1 text-xs text-[#6e6e73] hover:bg-black/[0.05]"
                            >
                              Batal
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmId(r.session_id)}
                            aria-label={`Hapus sesi ${wib(r.started_at)}`}
                            className="rounded-full px-2.5 py-1 text-xs text-[#6e6e73] hover:bg-black/[0.05] hover:text-[#d70015]"
                          >
                            Hapus
                          </button>
                        )}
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
