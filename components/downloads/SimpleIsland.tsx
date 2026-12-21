"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Download } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export const APP_NAME = "Simple Island";
// cadangan bila latest.json belum terbaca; versi sebenarnya diambil otomatis
const VERSION = "1.1.1";
const fileNameOf = (version: string) => `SimpleIsland_${version}_x64-setup.exe`;
export const FILE_NAME = fileNameOf(VERSION);
const LATEST_JSON = "/updates/latest.json";
// foto hero: simpan di public/assets/logo/hero1.png
const HERO_SRC = "/assets/logo/hero1.png";

// versi terbaru dari latest.json (dibuat rilis.ps1), cadangan: VERSION
function useLatestVersion() {
  const [version, setVersion] = useState(VERSION);

  useEffect(() => {
    let alive = true;
    fetch(LATEST_JSON, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && typeof d.version === "string") setVersion(d.version);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return version;
}

export default function SimpleIsland({ index = 0 }: { index?: number }) {
  const { t } = useLanguage();
  const version = useLatestVersion();
  const fileName = fileNameOf(version);

  return (
    <div
      id="simple-island"
      className="flex scroll-mt-16 flex-col items-center gap-3"
    >
      <h2 className="mb-3 w-full text-center text-3xl font-semibold tracking-[-0.03em] text-black sm:text-4xl md:mb-5 md:text-4xl">
        {APP_NAME}
      </h2>

      <motion.figure
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full overflow-hidden rounded-xl bg-white shadow-sm"
      >
        <Image
          src={HERO_SRC}
          alt={`${t.gallery.captionPrefix} ${index + 1}`}
          width={0}
          height={0}
          sizes="100vw"
          draggable={false}
          className="block h-auto w-full select-none"
        />
      </motion.figure>

      {/* lewat /api/download supaya setiap unduhan terhitung di dashboard */}
      <a
        href={`/api/download?v=${encodeURIComponent(version)}`}
        download={fileName}
        className="inline-flex items-start justify-center gap-2 text-center text-sm font-medium text-[#0071e3] underline underline-offset-4 [overflow-wrap:anywhere] hover:text-[#0077ed]"
      >
        <Download className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {fileName}
      </a>
      <p className="text-center text-xs text-[#86868b]">
        {t.download.versionInfo}
      </p>
    </div>
  );
}
