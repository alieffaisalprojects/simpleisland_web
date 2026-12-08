// FILE PENGGANTI
// Simpan di: src/components/ImageGallery.tsx (ganti file lama)
// Hemat bandwidth Supabase: video baru diunduh saat mendekati layar,
// dijeda saat keluar layar / tab disembunyikan, dan tidak diunduh otomatis
// bila pengguna menyalakan Hemat Data.

"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  motion,
  useScroll,
  useTransform,
  AnimatePresence,
} from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";

type VideoItem = {
  src: string;
  top?: [string, string];
  bottom?: [string, string];
};

const VIDEOS: VideoItem[] = [
  {
    src: "https://maosiwlabnfutfurbiqk.supabase.co/storage/v1/object/public/Simple%20Island/MUSIC%20PLAYER.mp4",
    top: ["Music Player", "Dual Activities"],
    bottom: ["Status Bar", "Radial Utility Menus"],
  },
  {
    src: "https://maosiwlabnfutfurbiqk.supabase.co/storage/v1/object/public/Simple%20Island/MUSIC%20PLAYER%20(1).mp4",
    bottom: ["Settings Apps", "Charging + Headset HUD"],
  },
];

// mulai unduh saat kartu sudah sedekat ini dari layar
const LOAD_MARGIN = "400px 0px";
// video diputar bila sebagian ini terlihat
const PLAY_THRESHOLD = 0.2;
const MAX_RETRY = 2;

function LabelRow({
  labels,
  className,
  visible,
}: {
  labels: [string, string];
  className: string;
  visible: boolean;
}) {
  return (
    <div
      className={`absolute inset-x-0 z-10 grid grid-cols-2 pointer-events-none select-none transition-opacity duration-500 ${className} ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {labels.map((text) => (
        <span
          key={text}
          className="px-2 text-center text-[10px] font-medium tracking-[-0.01em] text-black sm:text-xs md:text-sm"
        >
          {text}
        </span>
      ))}
    </div>
  );
}

function VideoCard({ item, label }: { item: VideoItem; label: string }) {
  const figRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stallTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);
  const inView = useRef(false);
  const [load, setLoad] = useState(false);
  const [saveData, setSaveData] = useState(false);
  const [ready, setReady] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);

  const clearStall = () => {
    if (stallTimer.current) {
      clearTimeout(stallTimer.current);
      stallTimer.current = null;
    }
  };

  // putar hanya bila terlihat dan tab aktif, selain itu jeda
  const sync = useCallback(() => {
    const el = videoRef.current;
    if (!el || !el.getAttribute("src")) return;
    if (inView.current && document.visibilityState === "visible") {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  useEffect(() => {
    const fig = figRef.current;
    const el = videoRef.current;
    if (!fig || !el) return;

    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;

    // Hemat Data aktif: tunggu pengguna menekan putar
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    const save = !!conn?.saveData;
    setSaveData(save);

    // muat sekali saat mendekati layar
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !save) {
          setLoad(true);
          near.disconnect();
        }
      },
      { rootMargin: LOAD_MARGIN },
    );

    // putar / jeda mengikuti terlihat atau tidak
    const see = new IntersectionObserver(
      ([e]) => {
        inView.current = e.isIntersecting;
        sync();
      },
      { threshold: PLAY_THRESHOLD },
    );

    near.observe(fig);
    see.observe(fig);
    document.addEventListener("visibilitychange", sync);
    // cadangan bila autoplay diblokir browser
    window.addEventListener("pointerdown", sync, { once: true });
    window.addEventListener("touchstart", sync, { once: true });

    return () => {
      near.disconnect();
      see.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointerdown", sync);
      window.removeEventListener("touchstart", sync);
      clearStall();
    };
  }, [sync]);

  // src baru terpasang: langsung putar bila sedang terlihat
  useEffect(() => {
    if (load) sync();
  }, [load, sync]);

  const handleMetadata = () => {
    const el = videoRef.current;
    if (el && el.videoWidth && el.videoHeight) {
      setRatio(el.videoWidth / el.videoHeight);
    }
  };

  const handleReady = () => {
    clearStall();
    setReady(true);
    setStalled(false);
  };

  const handlePlaying = () => {
    retries.current = 0;
    handleReady();
  };

  const handleWaiting = () => {
    clearStall();
    stallTimer.current = setTimeout(() => setStalled(true), 400);
  };

  // coba ulang terbatas supaya tidak mengunduh berulang
  const handleError = () => {
    const el = videoRef.current;
    if (!el || retries.current >= MAX_RETRY) return;
    retries.current += 1;
    setTimeout(() => {
      el.load();
      sync();
    }, 1500 * retries.current);
  };

  const showSkeleton = !ready || stalled;

  return (
    <motion.figure
      ref={figRef}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      style={{ aspectRatio: ratio }}
      className="relative w-full rounded-[28px] bg-[#f5f5f7] overflow-hidden border border-black/[0.06] shadow-[0_20px_50px_rgb(0,0,0,0.06)]"
    >
      <video
        ref={videoRef}
        src={load ? item.src : undefined}
        aria-label={label}
        loop
        muted
        playsInline
        preload="metadata"
        disablePictureInPicture
        controls={false}
        onLoadedMetadata={handleMetadata}
        onLoadedData={handleReady}
        onCanPlay={handleReady}
        onPlaying={handlePlaying}
        onWaiting={handleWaiting}
        onStalled={handleWaiting}
        onError={handleError}
        className="absolute inset-0 block w-full h-full object-cover select-none pointer-events-none"
      />

      <div
        aria-hidden="true"
        className={`absolute inset-0 z-[5] overflow-hidden bg-[#ececf0] transition-opacity duration-500 ${
          showSkeleton ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#f5f5f7] via-[#e3e3e8] to-[#f5f5f7]" />
      </div>

      {/* Hemat Data: tombol putar manual */}
      {saveData && !load && (
        <button
          type="button"
          aria-label={label}
          onClick={() => setLoad(true)}
          className="absolute inset-0 z-[6] flex cursor-pointer items-center justify-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 shadow-md">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="#1d1d1f"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}

      {item.top && (
        <LabelRow
          labels={item.top}
          visible={ready}
          className="top-2.5 sm:top-4 md:top-5"
        />
      )}
      {item.bottom && (
        <LabelRow
          labels={item.bottom}
          visible={ready}
          className="bottom-2.5 sm:bottom-4 md:bottom-5"
        />
      )}
    </motion.figure>
  );
}

export default function ImageGallery() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const [showPopup, setShowPopup] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const yParallax = useTransform(scrollYProgress, [0, 1], [30, -30]);

  return (
    <section
      ref={sectionRef}
      aria-label={t.gallery.ariaLabel}
      className="pt-6 pb-16 md:py-24 bg-white px-6"
    >
      <div className="w-full mx-auto flex flex-col items-center">
        <motion.div
          style={{ y: yParallax }}
          className="w-full md:w-[clamp(640px,64vw,1232px)] flex flex-col will-change-transform"
        >
          <div className="flex flex-col gap-4 md:gap-6">
            {VIDEOS.map((item, i) => (
              <VideoCard
                key={item.src}
                item={item}
                label={`${t.gallery.captionPrefix} ${i + 1}`}
              />
            ))}
          </div>
          <div className="w-full flex justify-end mt-3 relative">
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
        </motion.div>
      </div>
    </section>
  );
}
