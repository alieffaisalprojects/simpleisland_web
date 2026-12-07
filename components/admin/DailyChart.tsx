// FILE BARU
// Simpan di: src/components/admin/DailyChart.tsx
// Grafik batang pengguna aktif per hari (tanpa library, server component).

export default function DailyChart({
  data,
}: {
  data: { day: string; value: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div>
      <div
        role="img"
        aria-label="Pengguna aktif per hari"
        className="flex h-40 items-end gap-[2px]"
      >
        {data.map((d) => (
          <div
            key={d.day}
            title={`${d.day}: ${d.value} pengguna`}
            className={`flex-1 rounded-t-[2px] ${d.value ? "bg-[#0071e3]" : "bg-black/[0.06]"}`}
            style={{ height: `${d.value ? Math.max(4, (d.value / max) * 100) : 2}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-[#86868b]">
        <span>{data[0]?.day}</span>
        <span>puncak {max}</span>
        <span>{data[data.length - 1]?.day}</span>
      </div>
    </div>
  );
}
