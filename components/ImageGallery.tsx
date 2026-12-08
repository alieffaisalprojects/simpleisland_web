"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useSyncExternalStore,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

type VideoItem = {
  src: string;
};

const VIDEOS: VideoItem[] = [
  {
    src: "https://cirbwncptcjdyfvofuqi.supabase.co/storage/v1/object/sign/hero/simpleisland.mov?token=eyJraWQiOiIzZTU3N2RhMS1iMDM1LTQyYWQtODc2Ny1kN2FmMzRkYjAzNWUiLCJhbGciOiJFUzI1NiJ9.eyJ1cmwiOiJoZXJvL3NpbXBsZWlzbGFuZC5tb3YiLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk2NzMyNzk0LCJleHAiOjE4MjgyNjg3OTR9.fUppIzdFdzbWNVoH3UccU5HhbM7B66g1vXERsFBhP708WVeSTYrph9UOqpK1-8fWdsldbCy_vtz6q57GcQO1-w",
  },
];

const APP_NAME = "Simple Island";
const VERSION = "1.1.0";
const FILE_NAME = `${APP_NAME}_${VERSION}_x64-setup.rar`;
const LOAD_MARGIN = "400px 0px";
const PLAY_THRESHOLD = 0.2;
const MAX_RETRY = 2;

const noSubscribe = () => () => {};
const readSaveData = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection?.saveData;

function VideoCard({ item, label }: { item: VideoItem; label: string }) {
  const figRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stallTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);
  const inView = useRef(false);
  const saveData = useSyncExternalStore(noSubscribe, readSaveData, () => false);
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);

  const clearStall = () => {
    if (stallTimer.current) {
      clearTimeout(stallTimer.current);
      stallTimer.current = null;
    }
  };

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

    const save = readSaveData();

    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !save) {
          setLoad(true);
          near.disconnect();
        }
      },
      { rootMargin: LOAD_MARGIN },
    );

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
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      style={{ aspectRatio: ratio }}
      className="relative w-full overflow-hidden bg-white shadow-sm rounded-xl"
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
        className="absolute inset-0 block h-full w-full object-cover select-none pointer-events-none"
      />

      <div
        aria-hidden="true"
        className={`absolute inset-0 z-[5] overflow-hidden bg-white transition-opacity duration-500 ${
          showSkeleton ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-white via-[#f5f5f7] to-white" />
      </div>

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
    </motion.figure>
  );
}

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
          {VIDEOS.map((item, i) => (
            <div key={item.src} className="flex flex-col items-center gap-3">
              <h2 className="mb-3 w-full text-center text-3xl font-semibold tracking-[-0.03em] text-black sm:text-4xl md:mb-5 md:text-4xl">
                {APP_NAME}
              </h2>
              <VideoCard
                item={item}
                label={`${t.gallery.captionPrefix} ${i + 1}`}
              />
              <a
                href={`/assets/download/${FILE_NAME}`}
                download={FILE_NAME}
                className="inline-flex items-start justify-center gap-2 text-center text-sm font-medium text-[#0071e3] underline underline-offset-4 [overflow-wrap:anywhere] hover:text-[#0077ed]"
              >
                <Download className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {FILE_NAME}
              </a>
              <p className="text-center text-xs text-[#86868b]">
                {t.download.versionInfo}
              </p>
            </div>
          ))}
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
