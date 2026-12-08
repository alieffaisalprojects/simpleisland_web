"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Menu, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  APP_NAME as SIMPLE_ISLAND_NAME,
  FILE_NAME as SIMPLE_ISLAND_FILE,
} from "@/components/downloads/SimpleIsland";

const LOCALES = [
  { id: "id", label: "ID" },
  { id: "en", label: "ENG" },
] as const;

// Tambah app baru di sini saat ada card unduhan lain
const MENU_ITEMS = [
  {
    label: SIMPLE_ISLAND_NAME,
    href: "#simple-island",
    file: SIMPLE_ISLAND_FILE,
  },
];

export default function Navbar() {
  const { locale, setLocale, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // tutup menu saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      )
        return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-black/[0.06] transition-colors">
      {/* lebar sama dengan Hero dan ImageGallery */}
      <nav
        aria-label="Global Navigation"
        className="mx-auto flex h-12 w-full items-center justify-between px-6 text-xs tracking-tight md:w-[clamp(640px,64vw,1232px)] md:px-0"
      >
        {/* logo: klik untuk ke beranda */}
        <Link
          href="/"
          aria-label="Beranda"
          className="flex shrink-0 items-center rounded-md transition-opacity hover:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0071e3]"
        >
          <Image
            src="/assets/logo/icon.png"
            alt=""
            width={48}
            height={48}
            priority
            className="h-12 w-12 rounded-md object-contain"
          />
        </Link>

        <div className="flex items-center gap-4">
          <div
            role="group"
            aria-label="Language Switcher"
            className="flex items-center gap-1.5 text-[#86868b]"
          >
            {LOCALES.map(({ id, label }, i) => (
              <span key={id} className="flex items-center gap-1.5">
                {i > 0 && (
                  <span aria-hidden="true" className="text-black/20">
                    |
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setLocale(id)}
                  aria-pressed={locale === id}
                  className={`cursor-pointer transition-colors px-1 py-0.5 ${
                    locale === id
                      ? "text-[#1d1d1f] font-semibold"
                      : "hover:text-[#1d1d1f]"
                  }`}
                >
                  {label}
                </button>
              </span>
            ))}
          </div>

          {/* tombol hamburger */}
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="nav-menu"
            className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#1d1d1f] transition-colors hover:bg-black/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0071e3]"
          >
            {open ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <Menu className="h-5 w-5" aria-hidden />
            )}
          </button>
        </div>
      </nav>

      {/* panel menu: kotak, membentang selebar layar, turun ke bawah */}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            id="nav-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 top-full w-full overflow-hidden border-b border-black/[0.06] bg-white shadow-md"
          >
            <ul className="mx-auto w-full px-6 py-2 md:w-[clamp(640px,64vw,1232px)] md:px-0">
              {MENU_ITEMS.map(({ label, href, file }) => (
                <li
                  key={href}
                  className="flex items-center justify-between gap-4 border-t border-black/[0.06] py-3 first:border-t-0"
                >
                  <a
                    href={href}
                    onClick={() => setOpen(false)}
                    className="text-sm font-medium text-[#1d1d1f] transition-colors hover:text-[#0071e3]"
                  >
                    {label}
                  </a>
                  <a
                    href={`/assets/download/${file}`}
                    download={file}
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0071e3] transition-colors hover:text-[#0077ed]"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden />
                    {t.nav.downloadLink}
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
