"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading, firebaseReady } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (firebaseReady && !loading && !user) {
      router.replace("/login");
    }
  }, [firebaseReady, loading, user, router]);

  if (!firebaseReady) {
    return (
      <main role="alert" className="mx-4 my-12 max-w-lg rounded-card border border-hairline-strong bg-canvas p-5 wrap-anywhere text-body sm:mx-auto">
        <h2 className="text-base font-semibold">Firebase Belum Dikonfigurasi</h2>
        <p className="mt-2 text-sm">
          Isi variabel <code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code>{" "}
          di <code className="font-mono">frontend/.env.local</code> untuk
          mengaktifkan autentikasi.
        </p>
      </main>
    );
  }

  if (loading || !user) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <div role="status" className="text-sm font-medium text-muted">
          {loading ? "Memeriksa sesi pengguna…" : "Mengalihkan ke halaman masuk…"}
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
