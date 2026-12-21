// FILE PENGGANTI
// Simpan di: components/admin/DailyChart.tsx (ganti file lama)
// Grafik garis halus pengguna aktif per hari: area gradasi, garis bantu,
// sorotan saat disentuh / diarahkan kursor. Tanpa library.

"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

type Point = { day: string; value: number };

const H = 208;
const PAD = { l: 30, r: 12, t: 12, b: 26 };
const BLUE = "#0071e3";

const fmtDay = (day: string, long = false) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    weekday: long ? "short" : undefined,
    day: "numeric",
    month: "short",
  });

// kurva halus: tiap ruas berbentuk S, tidak melampaui data
function curve(pts: [number, number][]) {
  return pts.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const mx = (px + x) / 2;
    return `${d} C${mx},${py} ${mx},${y} ${x},${y}`;
  }, "");
}

export default function DailyChart({
  data,
  unit = "pengguna aktif",
}: {
  data: Point[];
  unit?: string;
}) {
  const gid = useId().replace(/:/g, "");
  const boxRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  // lebar mengikuti wadah
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.floor(el.clientWidth)));
    ro.observe(el);
    setW(Math.floor(el.clientWidth));
    return () => ro.disconnect();
  }, []);

  const n = data.length;
  const max = data.reduce((m, d) => Math.max(m, d.value), 0);
  const total = data.reduce((a, d) => a + d.value, 0);
  const avg = n ? total / n : 0;
  const peakIdx = max > 0 ? data.findIndex((d) => d.value === max) : -1;
  // batas atas kelipatan 4 supaya garis bantu berupa bilangan bulat
  const top = Math.max(4, Math.ceil(max / 4) * 4);

  const iw = Math.max(1, w - PAD.l - PAD.r);
  const ih = H - PAD.t - PAD.b;
  const px = (i: number) => PAD.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const py = (v: number) => PAD.t + ih - (v / top) * ih;

  const { line, area } = useMemo(() => {
    if (!n || w === 0) return { line: "", area: "" };
    const pts = data.map((d, i) => [px(i), py(d.value)] as [number, number]);
    const l = curve(pts);
    const base = PAD.t + ih;
    return {
      line: l,
      area: `${l} L${pts[n - 1][0]},${base} L${pts[0][0]},${base} Z`,
    };
    // px dan py ikut berubah bersama w, n, top
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, w, top]);

  // label tanggal: semua bila sedikit, selain itu 5 titik merata
  const labelIdx =
    n <= 8
      ? data.map((_, i) => i)
      : [...new Set([0, 1, 2, 3, 4].map((k) => Math.round((k * (n - 1)) / 4)))];

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!n) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left - PAD.l) / iw) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  const hv = hover !== null ? data[hover] : null;
  const tipLeft =
    hover !== null
      ? Math.min(Math.max(px(hover), 56), Math.max(56, w - 56))
      : 0;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#6e6e73]">
        <span>
          Puncak{" "}
          <b className="font-semibold tabular-nums text-[#1d1d1f]">{max}</b>
          {peakIdx >= 0 && ` pada ${fmtDay(data[peakIdx].day)}`}
        </span>
        <span>
          Rata-rata{" "}
          <b className="font-semibold tabular-nums text-[#1d1d1f]">
            {avg.toLocaleString("id-ID", { maximumFractionDigits: 1 })}
          </b>{" "}
          per hari
        </span>
      </div>

      <div ref={boxRef} className="relative" style={{ height: H }}>
        {w > 0 && (
          <>
            <svg
              width={w}
              height={H}
              role="img"
              aria-label={`${unit} per hari, puncak ${max}, rata-rata ${avg.toFixed(1)}`}
              onPointerMove={onMove}
              onPointerDown={onMove}
              onPointerLeave={() => setHover(null)}
              style={{ touchAction: "pan-y" }}
              className="block select-none"
            >
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BLUE} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={BLUE} stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* garis bantu + angka sumbu */}
              {[0, 1, 2, 3, 4].map((k) => {
                const v = (top / 4) * k;
                return (
                  <g key={k}>
                    <line
                      x1={PAD.l}
                      x2={w - PAD.r}
                      y1={py(v)}
                      y2={py(v)}
                      stroke="#000"
                      strokeOpacity={k === 0 ? 0.12 : 0.05}
                      strokeDasharray={k === 0 ? undefined : "3 4"}
                    />
                    <text
                      x={PAD.l - 8}
                      y={py(v) + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fill="#86868b"
                    >
                      {v}
                    </text>
                  </g>
                );
              })}

              {/* area + garis */}
              <path d={area} fill={`url(#${gid})`} />
              <path
                d={line}
                fill="none"
                stroke={BLUE}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* titik terakhir */}
              {n > 0 && hover === null && (
                <g>
                  <circle
                    cx={px(n - 1)}
                    cy={py(data[n - 1].value)}
                    r="7"
                    fill={BLUE}
                    fillOpacity="0.15"
                  />
                  <circle
                    cx={px(n - 1)}
                    cy={py(data[n - 1].value)}
                    r="3.5"
                    fill="#fff"
                    stroke={BLUE}
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* sorotan saat disentuh */}
              {hv && hover !== null && (
                <g>
                  <line
                    x1={px(hover)}
                    x2={px(hover)}
                    y1={PAD.t}
                    y2={PAD.t + ih}
                    stroke={BLUE}
                    strokeOpacity="0.35"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={px(hover)}
                    cy={py(hv.value)}
                    r="7"
                    fill={BLUE}
                    fillOpacity="0.15"
                  />
                  <circle
                    cx={px(hover)}
                    cy={py(hv.value)}
                    r="4"
                    fill="#fff"
                    stroke={BLUE}
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* tanggal */}
              {labelIdx.map((i) => (
                <text
                  key={i}
                  x={px(i)}
                  y={H - 6}
                  textAnchor={
                    labelIdx.length > 1 && i === 0
                      ? "start"
                      : i === n - 1
                        ? "end"
                        : "middle"
                  }
                  fontSize="10"
                  fill="#86868b"
                >
                  {fmtDay(data[i].day)}
                </text>
              ))}

              {total === 0 && (
                <text
                  x={PAD.l + iw / 2}
                  y={PAD.t + ih / 2}
                  textAnchor="middle"
                  fontSize="12"
                  fill="#86868b"
                >
                  Belum ada aktivitas pada periode ini
                </text>
              )}
            </svg>

            {hv && hover !== null && (
              <div
                className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-[#1d1d1f] px-2.5 py-1.5 text-xs text-white shadow-lg"
                style={{
                  left: tipLeft,
                  top: Math.max(0, py(hv.value) - 12),
                  transform: "translate(-50%, -100%)",
                }}
              >
                <div className="text-white/60">{fmtDay(hv.day, true)}</div>
                <div className="font-semibold tabular-nums">
                  {hv.value} {unit}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
