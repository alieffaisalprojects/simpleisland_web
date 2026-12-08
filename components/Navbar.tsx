"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

const LOCALES = [
  { id: "id", label: "ID" },
  { id: "en", label: "ENG" },
] as const;

export default function Navbar() {
  const { locale, setLocale, t } = useLanguage();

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

        <div className="flex items-center gap-6">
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

          <a
            href="#download"
            className="bg-[#0071e3] hover:bg-[#0077ed] text-white font-normal px-3 py-1 rounded-full transition-colors"
          >
            {t.nav.downloadLink}
          </a>
        </div>
      </nav>
    </header>
  );
}
