"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Avatar } from "@/components/Avatar";
import { useAuth, type SyncedUser } from "@/context/AuthContext";
import { fileToAvatar, profileView } from "@/lib/profile";

const field =
  "mt-1 w-full rounded-ctrl border border-hairline-strong bg-canvas px-3 py-3 text-base text-ink focus:border-primary focus:outline-2 focus:outline-primary";
const outline =
  "inline-flex min-h-11 items-center rounded-card border border-hairline-strong px-4 text-sm font-bold text-primary hover:bg-canvas-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";

export function ProfileForm({ profile }: { profile: SyncedUser }) {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(profile.display_name ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatar, setAvatar] = useState(profile.avatar ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const view = profileView(user, { ...profile, display_name: name, avatar });

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setSaved(false);
    try {
      setError(null);
      setAvatar(await fileToAvatar(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Foto tidak bisa diproses.");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateProfile({ display_name: name.trim(), bio: bio.trim(), avatar });
      setName(name.trim());
      setBio(bio.trim());
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Profil gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar src={view.photo} name={view.label} className="h-20 w-20 text-2xl" />
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickPhoto} className="hidden" />
          <button type="button" disabled={saving} onClick={() => fileRef.current?.click()} className={outline}>
            Pilih foto
          </button>
          {avatar && (
            <button type="button" disabled={saving} onClick={() => { setAvatar(""); setSaved(false); }} className={outline}>
              Hapus foto
            </button>
          )}
        </div>
      </div>

      <label className="block text-xs font-medium text-muted">
        Nama tampilan
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} autoComplete="nickname"
          placeholder={user?.displayName ?? "Nama panggilanmu"} className={field} />
      </label>
      <label className="block text-xs font-medium text-muted">
        Bio atau target keuangan
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={3}
          placeholder="Contoh: kumpulkan dana darurat 6 bulan" className={field} />
      </label>

      <dl className="space-y-1 text-sm">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted">Email</dt>
          <dd className="wrap-anywhere text-ink">{profile.email}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted">Terdaftar</dt>
          <dd className="text-ink">{new Date(profile.created_at).toLocaleDateString("id-ID", { dateStyle: "long" })}</dd>
        </div>
      </dl>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving}
          className="min-h-11 rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary hover:bg-primary-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60">
          {saving ? "Menyimpan…" : "Simpan profil"}
        </button>
        <p role="status" className="text-sm font-medium text-primary">{saved ? "Profil disimpan" : ""}</p>
      </div>
    </form>
  );
}
