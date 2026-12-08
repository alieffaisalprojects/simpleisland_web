// FILE BARU
// Simpan di: components/admin/RegionDonut.tsx
// Diagram donat sebaran wilayah + daftar keterangan. Tanpa library.

const COLORS = ["#0071e3", "#32ade6", "#64d2ff", "#a5d8ff", "#c7c7cc"];
const OTHER = "#e5e5ea";

export type Slice = { name: string; value: number; other?: boolean };

export default function RegionDonut({ slices }: { slices: Slice[] }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const R = 46;
  const C = 2 * Math.PI * R;
  const color = (s: Slice, i: number) =>
    s.other ? OTHER : COLORS[i % COLORS.length];

  let acc = 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-36 w-36">
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            stroke="#f0f0f3"
            strokeWidth="14"
          />
          {total > 0 &&
            slices.map((s, i) => {
              const len = (s.value / total) * C;
              // celah kecil antar potongan
              const draw = Math.max(
                0,
                len - (slices.length > 1 ? Math.min(2.5, len * 0.3) : 0),
              );
              const el = (
                <circle
                  key={`${s.name}-${i}`}
                  cx="60"
                  cy="60"
                  r={R}
                  fill="none"
                  stroke={color(s, i)}
                  strokeWidth="14"
                  strokeDasharray={`${draw} ${C - draw}`}
                  strokeDashoffset={-acc}
                />
              );
              acc += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums">{total}</span>
          <span className="text-[11px] text-[#86868b]">perangkat</span>
        </div>
      </div>

      <ul className="w-full space-y-1.5 text-xs">
        {slices.map((s, i) => (
          <li key={`${s.name}-${i}`} className="flex items-center gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: color(s, i) }}
            />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            <span className="tabular-nums text-[#6e6e73]">
              {total ? Math.round((s.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
