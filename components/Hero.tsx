"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";

const EASE = [0.16, 1, 0.3, 1] as const;

const SOCIALS = [
  { name: "tiktok", href: "https://www.tiktok.com/@supremacyui.site" },
  { name: "youtube", href: "https://www.youtube.com/" },
  { name: "instagram", href: "https://www.instagram.com/" },
];

const STARS = Array.from({ length: 130 }, (_, i) => {
  const x = ((i + 1) * 0.7548776662) % 1;
  const y = ((i + 1) * 0.5698402909) % 1;
  const size = i % 17 === 0 ? 3 : i % 4 === 0 ? 2 : 1;
  return {
    left: `${(x * 100).toFixed(2)}%`,
    top: `${(Math.pow(y, 1.6) * 68).toFixed(2)}%`,
    width: size,
    height: size,
    "--o": (0.45 + ((i * 7) % 10) / 18).toFixed(2),
    animationDuration: `${(1.6 + ((i * 0.6180339887) % 1) * 4.4).toFixed(2)}s`,
    animationDelay: `-${(((i * 0.4142135624) % 1) * 6).toFixed(2)}s`,
  };
});

const TWINKLE = `
.twinkle { opacity: var(--o); animation: twinkle ease-in-out infinite; }
@keyframes twinkle {
  0%, 100% { opacity: var(--o); transform: scale(1); }
  35% { opacity: calc(var(--o) * 0.3); transform: scale(0.8); }
  50% { opacity: calc(var(--o) * 0.9); transform: scale(1.1); }
  70% { opacity: calc(var(--o) * 0.1); transform: scale(0.65); }
}
@media (prefers-reduced-motion: reduce) {
  .twinkle { animation: none; }
}
`;

export default function Hero() {
  const { t } = useLanguage();
  const [showPopup, setShowPopup] = useState(false);

  return (
    <section aria-labelledby="hero-heading" className="bg-white pb-8 md:pb-24">
      <div className="relative h-[300px] w-full overflow-hidden bg-black sm:h-[400px] md:h-[500px]">
        <style>{TWINKLE}</style>
        <div aria-hidden className="absolute inset-0">
          {STARS.map((star, i) => (
            <span
              key={i}
              className="twinkle absolute rounded-full bg-white"
              style={star}
            />
          ))}
        </div>

        <div className="relative z-10 flex flex-col items-center px-6 pt-[72px] text-center sm:pt-24 md:pt-32">
          <p className="text-[11px] font-light uppercase leading-loose tracking-[0.32em] text-white/85 sm:text-base md:text-xl">
            {t.hero.taglineLine1}
            <br />
            {t.hero.taglineLine2}
          </p>

          <ul className="mt-5 flex items-center divide-x divide-white/30 md:mt-8">
            {["windows", "android", "apple"].map((name) => (
              <li key={name} className="px-6 sm:px-9">
                <Image
                  src={`/assets/logo/platform/${name}.svg`}
                  alt={name}
                  width={44}
                  height={44}
                  unoptimized
                  className="h-7 w-7 object-contain brightness-0 invert sm:h-9 sm:w-9 md:h-11 md:w-11"
                />
              </li>
            ))}
          </ul>
        </div>

        <div
          aria-hidden
          className="absolute inset-x-0 -bottom-px h-[40%]"
          style={{
            background:
              "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.04) 18%, rgba(255,255,255,0.15) 36%, rgba(255,255,255,0.4) 54%, rgba(255,255,255,0.72) 70%, rgba(255,255,255,0.92) 84%, #fff 96%)",
          }}
        />
      </div>

      <div className="mx-auto w-full px-6 md:w-[clamp(640px,64vw,1232px)] md:px-0">
        <div className="relative z-10 -mt-12 flex items-center justify-between gap-4 sm:-mt-[72px] md:-mt-[88px]">
          <div className="flex min-w-0 flex-col items-start">
            <motion.h1
              id="hero-heading"
              initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.85, ease: EASE }}
              className="text-[clamp(1.6rem,8vw,2.5rem)] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl md:text-7xl"
            >
              <span className="btn-shine inline-block whitespace-nowrap pb-[0.08em]">
                Supremacy UI
              </span>
            </motion.h1>

            <div className="relative mt-1 sm:mt-2">
              <motion.button
                type="button"
                aria-expanded={showPopup}
                onClick={() => setShowPopup(!showPopup)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
                className="cursor-pointer text-xs font-medium tracking-[-0.01em] text-[#6e6e73] transition-colors hover:text-[#1d1d1f] focus-visible:underline sm:text-sm md:text-base"
              >
                {t.hero.handle}
              </motion.button>
              <AnimatePresence>
                {showPopup && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.95 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="absolute left-0 top-full z-[99999] mt-2 flex w-72 flex-col gap-3 rounded-2xl border border-black/[0.08] bg-white p-4 shadow-md"
                  >
                    <p className="text-left text-xs font-medium text-[#1d1d1f]">
                      {t.hero.contribute.prompt}
                    </p>
                    <div className="flex items-center justify-between rounded-xl bg-[#f5f5f7] px-3 py-2">
                      <img
                        src="/assets/logo_dana.webp"
                        alt={t.hero.contribute.danaAlt}
                        className="h-5 w-auto object-contain"
                      />
                      <span className="text-xs font-medium tracking-tight text-[#1d1d1f]">
                        083120996468
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.2, ease: EASE }}
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-black/[0.08] sm:h-36 sm:w-36 md:h-44 md:w-44"
          >
            <Image
              src="/assets/logo/icon.png"
              alt={t.hero.logoAlt}
              width={128}
              unoptimized
              height={128}
              className="h-2/3 w-2/3 object-contain"
            />
          </motion.div>
        </div>

        <ul className="mt-6 flex items-center divide-x divide-black/15 md:mt-8">
          {SOCIALS.map(({ name, href }) => (
            <li key={name} className="px-4 first:pl-0">
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                className="block rounded-md p-1 transition-opacity hover:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0071e3]"
              >
                <Image
                  src={`/assets/logo/platform/${name}.svg`}
                  alt=""
                  width={24}
                  height={24}
                  unoptimized
                  className="h-6 w-6 object-contain md:h-7 md:w-7"
                />
              </a>
            </li>
          ))}
        </ul>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5, ease: EASE }}
          className="mt-4 max-w-xl text-left text-lg font-normal leading-relaxed tracking-[-0.015em] text-[#6e6e73] sm:text-xl md:mt-8 md:text-2xl"
        >
          {t.hero.subtitle}
        </motion.p>
      </div>
    </section>
  );
}
