// Simpan di: components/admin/DashboardSkeleton.tsx (file baru)
// Kerangka dashboard yang tampil selama halaman dimuat.

import Image from "next/image";

function Bone({ className = "" }: { className?: string }) {
  return <div className={`rounded-md bg-black/[0.07] ${className}`} />;
}

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl bg-white p-5 ring-1 ring-black/[0.06] ${className}`}
    >
      {children}
    </div>
  );
}

// tinggi batang grafik (tetap, supaya server dan browser sama)
const BARS = [35, 55, 40, 70, 50, 80, 60, 45, 75, 55, 90, 65, 50, 70];

export default function DashboardSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Memuat dashboard</span>

      <div aria-hidden className="animate-pulse motion-reduce:animate-none">
        <header className="border-b border-black/[0.06] bg-white/80">
          <div className="mx-auto flex h-12 max-w-[1100px] items-center justify-between px-6">
            <div className="flex items-center gap-2 text-sm text-[#86868b]">
              <Image
                src="/assets/logo/app-icon.png"
                alt=""
                width={22}
                height={22}
                className="h-[22px] w-[22px] rounded-md object-contain"
              />
              Dashboard
            </div>
            <div className="flex items-center gap-3">
              <Bone className="hidden h-3 w-36 sm:block" />
              <Bone className="h-6 w-16 rounded-full" />
            </div>
          </div>
        </header>

        <div className="mx-auto flex max-w-[1100px] flex-col gap-8 px-6 py-8">
          {/* judul + tab rentang */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <Bone className="h-7 w-56" />
              <Bone className="h-4 w-72 max-w-full" />
            </div>
            <div className="flex gap-3">
              <Bone className="h-7 w-32 rounded-full" />
              <Bone className="h-7 w-48 rounded-full" />
            </div>
          </div>

          {/* ringkasan */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Card key={i} className="space-y-3">
                <Bone className="h-3 w-24" />
                <Bone className="h-8 w-16" />
              </Card>
            ))}
          </div>

          {/* grafik harian */}
          <Card>
            <Bone className="mb-6 h-4 w-44" />
            <div className="flex h-40 items-end gap-2">
              {BARS.map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-md bg-black/[0.07]"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </Card>

          {/* wilayah: donat + tabel */}
          <Card>
            <Bone className="mb-6 h-4 w-36" />
            <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
              <div className="mx-auto h-44 w-44 rounded-full border-[26px] border-black/[0.07]" />
              <div className="space-y-5">
                {Array.from({ length: 5 }, (_, i) => (
                  <Bone key={i} className="h-5 w-full" />
                ))}
              </div>
            </div>
          </Card>

          {/* sesi terbaru */}
          <Card>
            <Bone className="mb-6 h-4 w-48" />
            <div className="space-y-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Bone key={i} className="h-6 w-full" />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
