"use client";

import { useLanguage } from "@/context/LanguageContext";
import SimpleIsland from "@/components/downloads/SimpleIsland";

export default function ImageGallery() {
  const { t } = useLanguage();
  const sysReq = t.gallery.systemRequirements;

  return (
    <section
      id="download"
      aria-label={t.gallery.ariaLabel}
      className="scroll-mt-16 bg-white pt-6 pb-16 md:pt-8 md:pb-24"
    >
      <div className="mx-auto w-full px-6 md:w-[clamp(640px,64vw,1232px)] md:px-0">
        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-3">
          <div className="flex flex-col gap-3">
            <SimpleIsland index={0} />

            {/* System Requirements */}
            <div className="rounded-2xl bg-[#f5f5f7] px-4 py-3 text-xs text-[#6e6e73]">
              <p className="mb-1.5 font-semibold text-[#1d1d1f]">
                {sysReq.title}
              </p>
              <ul className="space-y-1">
                <li>
                  <span className="font-medium text-[#1d1d1f]">
                    {sysReq.gpuLabel}
                  </span>{" "}
                  {sysReq.gpuValue}
                </li>
                <li>
                  <span className="font-medium text-[#1d1d1f]">
                    {sysReq.cpuLabel}
                  </span>{" "}
                  {sysReq.cpuValue}
                </li>
                <li>
                  <span className="font-medium text-[#1d1d1f]">
                    {sysReq.ramLabel}
                  </span>{" "}
                  {sysReq.ramValue}
                </li>
                <li>
                  <span className="font-medium text-[#1d1d1f]">
                    {sysReq.osLabel}
                  </span>{" "}
                  {sysReq.osValue}
                </li>
              </ul>
            </div>
          </div>

          {/* Card unduhan lain ditambahkan di sini */}
        </div>
      </div>
    </section>
  );
}
