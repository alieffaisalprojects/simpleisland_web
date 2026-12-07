// Simpan di: app/api/track/route.ts (project tanpa folder src)
// Endpoint penerima data dari aplikasi Tauri: POST /api/track
// Dijaga header x-track-key (harus sama dengan TRACK_KEY di Vercel / .env.local).

import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENTS = new Set(["open", "heartbeat"]);

// batas kasar: satu perangkat + jenis kejadian paling cepat tiap 20 detik
const lastHit = new Map<string, number>();
const MIN_GAP_MS = 20_000;

const str = (v: unknown, max = 100): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

// koordinat dibulatkan ±1 km (jaga privasi walau klien sudah membulatkan)
const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max
    ? Math.round(v * 100) / 100
    : null;

// cadangan negara/kota dari header hosting (Vercel / Cloudflare)
function headerGeo(req: Request) {
  const h = req.headers;
  const code = (
    h.get("x-vercel-ip-country") ||
    h.get("cf-ipcountry") ||
    ""
  ).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return null;

  let country = code;
  try {
    country =
      new Intl.DisplayNames(["id"], { type: "region" }).of(code) ?? code;
  } catch {
    // pakai kode
  }
  let city: string | null = h.get("x-vercel-ip-city");
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {
      // pakai apa adanya
    }
  }
  return { country, countryCode: code, regency: city?.slice(0, 100) || null };
}

export async function POST(req: Request) {
  // 503 = TRACK_KEY belum terbaca di server, 401 = key tidak cocok
  const expected = process.env.TRACK_KEY;
  if (!expected) {
    return NextResponse.json(
      { ok: false, error: "TRACK_KEY belum terbaca di server" },
      { status: 503 },
    );
  }
  if (req.headers.get("x-track-key") !== expected) {
    // sementara: hanya panjang key, bukan isinya
    return NextResponse.json(
      {
        ok: false,
        got: (req.headers.get("x-track-key") ?? "").length,
        want: expected.length,
      },
      { status: 401 },
    );
  }
  if (Number(req.headers.get("content-length") ?? 0) > 4096) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const installId = str(body.installId, 36);
  const sessionId = str(body.sessionId, 36);
  const event = str(body.event, 12);
  if (
    !installId ||
    !sessionId ||
    !event ||
    !UUID.test(installId) ||
    !UUID.test(sessionId) ||
    !EVENTS.has(event)
  ) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // batas kecepatan
  const key = `${installId}:${event}`;
  const now = Date.now();
  if (now - (lastHit.get(key) ?? 0) < MIN_GAP_MS) {
    return NextResponse.json({ ok: true, skipped: true });
  }
  if (lastHit.size > 5000) lastHit.clear();
  lastHit.set(key, now);

  // lokasi dari aplikasi (bila diizinkan)
  const raw = (
    body.location && typeof body.location === "object" ? body.location : {}
  ) as Record<string, unknown>;
  let location: Record<string, unknown> = {
    country: str(raw.country),
    countryCode: str(raw.countryCode, 2)?.toUpperCase() ?? null,
    province: str(raw.province),
    regency: str(raw.regency),
    district: str(raw.district),
    village: str(raw.village),
    lat: num(raw.lat, -90, 90),
    lng: num(raw.lng, -180, 180),
    source: ["gps", "manual", "ip"].includes(String(raw.source))
      ? raw.source
      : null,
  };

  // aplikasi belum kirim wilayah: pakai perkiraan dari header hosting
  if (!location.country) {
    const g = headerGeo(req);
    if (g) location = { ...location, ...g, source: "ip" };
  }

  const { error } = await createAdminClient().rpc("track_ingest", {
    p: {
      installId,
      sessionId,
      event,
      appVersion: str(body.appVersion, 20),
      os: str(body.os, 20),
      arch: str(body.arch, 20),
      location,
    },
  });

  if (error) {
    console.error("track_ingest gagal:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
