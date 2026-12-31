"use client";

import { AppShell } from "@/components/AppShell";
import { LoadError } from "@/components/LoadError";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { ProfileForm } from "./ProfileForm";
import { ThemePicker } from "./ThemePicker";

const card = "min-w-0 rounded-card border border-hairline-strong bg-canvas p-5 sm:p-6";

export default function SettingsPage() {
  const { syncedProfile, syncError, refreshSync } = useAuth();

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="max-w-3xl space-y-6">
          <h1 className="text-[28px] font-bold text-ink">Pengaturan</h1>

          <section aria-labelledby="profil-title" className={card}>
            <h2 id="profil-title" className="mb-4 text-xl font-bold text-ink">Profil</h2>
            {syncedProfile ? (
              <ProfileForm key={syncedProfile.uid} profile={syncedProfile} />
            ) : syncError ? (
              <LoadError message={syncError} onRetry={refreshSync} />
            ) : (
              <p role="status" className="text-sm text-muted">Memuat profil…</p>
            )}
          </section>

          <section aria-labelledby="tampilan-title" className={card}>
            <h2 id="tampilan-title" className="text-xl font-bold text-ink">Tampilan</h2>
            <p className="mt-1 mb-4 text-sm text-body">
              Tema langsung diterapkan dan tersimpan di perangkat ini.
            </p>
            <ThemePicker />
          </section>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
