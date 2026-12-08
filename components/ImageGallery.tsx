"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import SimpleIsland from "@/components/downloads/SimpleIsland";

export default function ImageGallery() {
  const { t } = useLanguage();
  const [showPopup, setShowPopup] = useState(false);

  return (
    <section
      id="download"
      aria-label={t.gallery.ariaLabel}
      className="scroll-mt-16 bg-white pt-6 pb-16 md:pt-8 md:pb-24"
    >
      <div className="mx-auto w-full px-6 md:w-[clamp(640px,64vw,1232px)] md:px-0">
        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-3">
          <SimpleIsland index={0} />
          {/* Card unduhan lain ditambahkan di sini */}
        </div>

        <div className="relative mt-8 flex w-full justify-end">
          <button
            type="button"
            onClick={() => setShowPopup(!showPopup)}
            className="cursor-pointer text-xs sm:text-sm font-medium tracking-[-0.01em] text-[#6e6e73] hover:text-[#1d1d1f] hover:underline transition-colors focus:outline-none"
          >
            Ingin ikut berkontribusi?
          </button>
          <AnimatePresence>
            {showPopup && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.95 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 top-full mt-2 z-[99999] w-72 bg-white rounded-2xl p-4 shadow-md border border-black/[0.08] flex flex-col gap-3"
              >
                <p className="text-xs font-medium text-[#1d1d1f] text-left">
                  ingin ikut berkontribusi?
                </p>
                <div className="flex items-center justify-between bg-[#f5f5f7] px-3 py-2 rounded-xl">
                  <img
                    src="/assets/logo_dana.webp"
                    alt="Logo DANA"
                    className="h-5 w-auto object-contain"
                  />
                  <span className="text-xs font-medium text-[#1d1d1f] tracking-tight">
                    083120996468
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
