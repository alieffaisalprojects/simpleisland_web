"use client";

import { useLanguage } from "@/context/LanguageContext";

export default function DownloadSection() {
  const { t } = useLanguage();

  return (
    <footer className="bg-[#f5f5f7] border-t border-black/[0.06] py-8">
      <div className="mx-auto w-full px-6 text-center text-xs text-[#6e6e73] sm:text-left md:w-[clamp(640px,64vw,1232px)] md:px-0">
        <p>{t.footer.copyright}</p>
      </div>
    </footer>
  );
}
