// FILE BARU
// Simpan di: src/components/admin/LogoutButton.tsx

"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton() {
  const router = useRouter();

  const out = async () => {
    await createClient().auth.signOut();
    router.replace("/admin-login");
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={out}
      className="cursor-pointer rounded-full border border-black/[0.1] px-3 py-1 text-xs text-[#1d1d1f] transition hover:bg-black/[0.04]"
    >
      Keluar
    </button>
  );
}
