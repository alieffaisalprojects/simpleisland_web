import { after, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// installer terbaru (ditimpa rilis.ps1)
const FILE = "/assets/download/SimpleIsland-latest-setup.exe";
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless/i;

// Tombol unduh di website mengarah ke sini: hitung satu unduhan, lalu
// alihkan ke berkas installer. Penghitungan berjalan setelah respons terkirim,
// jadi unduhan tidak tertunda.
export async function GET(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  const raw = new URL(req.url).searchParams.get("v") ?? "";
  const version = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(raw) ? raw : "unknown";

  if (ua && !BOT.test(ua)) {
    after(async () => {
      const { error } = await createAdminClient().rpc("track_download", {
        p_version: version,
      });
      if (error) console.error("track_download gagal:", error.message);
    });
  }

  const res = NextResponse.redirect(new URL(FILE, req.url), 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
