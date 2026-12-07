// FILE PENGGANTI (hapus export const dynamic)
// Simpan di: src/app/admin/layout.tsx
// Penjaga admin panel: harus login DAN terdaftar di tabel admin_users.
// Kompatibel dengan cacheComponents: bagian yang membaca cookie dibungkus <Suspense>.

import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "@/components/admin/LogoutButton";

export const metadata: Metadata = {
  title: "Admin — Simple Island",
  robots: { index: false, follow: false },
};

// cek login + admin (membaca cookie, jadi dinamis)
async function Gate({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin-login");

  const { data: isAdmin } = await supabase.rpc("is_admin");

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-black/[0.06] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-[1100px] items-center justify-between px-6 text-sm">
          <span className="font-semibold tracking-tight">
            Simple Island Admin
          </span>
          <div className="flex items-center gap-3 text-xs text-[#6e6e73]">
            <span className="hidden sm:inline">{user.email}</span>
            <LogoutButton />
          </div>
        </div>
      </header>

      {isAdmin ? (
        <main className="mx-auto max-w-[1100px] px-6 py-8">{children}</main>
      ) : (
        <main className="mx-auto max-w-md px-6 py-24 text-center">
          <h1 className="text-xl font-semibold">Akun ini bukan admin</h1>
          <p className="mt-2 text-sm text-[#6e6e73]">
            Tambahkan akun ke tabel admin_users di Supabase (lihat blok di bawah
            schema.sql), lalu muat ulang halaman.
          </p>
        </main>
      )}
    </>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <Suspense
        fallback={
          <p className="px-6 py-24 text-center text-sm text-[#6e6e73]">
            Memuat…
          </p>
        }
      >
        <Gate>{children}</Gate>
      </Suspense>
    </div>
  );
}
