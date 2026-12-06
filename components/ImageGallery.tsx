"use client";

import { useState, useRef, useEffect } from "react";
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
  const videoRef = useRef<HTMLVideoElement>(null);
  const stallTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);
  const [ready, setReady] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);

  const clearStall = () => {
    if (stallTimer.current) {
      clearTimeout(stallTimer.current);
      stallTimer.current = null;
    }
  };

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;

    if (el.videoWidth && el.videoHeight) {
      setRatio(el.videoWidth / el.videoHeight);
    }
    if (el.readyState >= 3) setReady(true);

    const tryPlay = () => {
      el.play().catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") tryPlay();
    };

    tryPlay();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pointerdown", tryPlay, { once: true });
    window.addEventListener("touchstart", tryPlay, { once: true });

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("touchstart", tryPlay);
      clearStall();
    };
  }, []);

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

  const handleError = () => {
    const el = videoRef.current;
    if (!el || retries.current >= 3) return;
    retries.current += 1;
    setTimeout(() => {
      el.load();
      el.play().catch(() => {});
    }, 1500 * retries.current);
  };

  const showSkeleton = !ready || stalled;

  return (
    <motion.figure
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      style={{ aspectRatio: ratio }}
      className="relative w-full rounded-[28px] bg-[#f5f5f7] overflow-hidden border border-black/[0.06] shadow-[0_20px_50px_rgb(0,0,0,0.06)]"
    >
      <video
        ref={videoRef}
        src={item.src}
        aria-label={label}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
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
      <div className="max-w-[1280px] mx-auto flex flex-col items-center">
        <motion.div
          style={{ y: yParallax }}
          className="w-full max-w-[1611px] flex flex-col will-change-transform"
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
