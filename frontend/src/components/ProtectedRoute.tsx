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
      <div className="mx-auto my-16 max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
        <h2 className="text-base font-semibold">Firebase Belum Dikonfigurasi</h2>
        <p className="mt-2 text-sm">
          Isi variabel <code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code>{" "}
          di <code className="font-mono">frontend/.env.local</code> untuk
          mengaktifkan autentikasi.
        </p>
      </div>
    );
  }

  if (loading || !user) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="text-sm font-medium text-slate-500">
          Memeriksa sesi pengguna...
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
