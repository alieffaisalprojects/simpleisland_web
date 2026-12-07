// FILE BARU
// Simpan di: src/app/admin-login/page.tsx
// Halaman masuk admin (email + password Supabase). Alamat: /admin-login

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) {
      setError("Email atau kata sandi salah.");
      setBusy(false);
      return;
    }
    router.replace("/admin");
    router.refresh();
  };

  const field =
    "w-full rounded-xl border border-black/[0.1] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#0071e3] focus:ring-4 focus:ring-[#0071e3]/10";

  // tanpa <form>, Enter di kolom sandi juga mengirim
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") void submit();
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f5f7] px-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-black/[0.06]">
        <h1 className="text-2xl font-semibold tracking-tight">Masuk admin</h1>
        <p className="mt-1 text-sm text-[#6e6e73]">Simple Island</p>

        <div className="mt-6 flex flex-col gap-3">
          <input
            type="email"
            autoComplete="username"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={onEnter}
            className={field}
          />
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Kata sandi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={onEnter}
            className={field}
          />
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={busy || !email || !password}
            className="mt-1 cursor-pointer rounded-xl bg-[#0071e3] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Memeriksa…" : "Masuk"}
          </button>
        </div>
      </div>
    </main>
  );
}
