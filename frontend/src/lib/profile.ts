import type { User } from "firebase/auth";
import type { SyncedUser } from "@/context/AuthContext";

/** Profil yang diisi pengguna menang atas data akun Firebase/Google. */
export function profileView(user: User | null, profile: SyncedUser | null) {
  const name = profile?.display_name?.trim() || user?.displayName?.trim() || "";
  return {
    name,
    label: name || user?.email || "Pengguna",
    photo: profile?.avatar || user?.photoURL || null,
  };
}

const AVATAR_SIZE = 256;
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;

/** Potong tengah jadi persegi dan kecilkan sebelum dikirim ke server. */
export async function fileToAvatar(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Pilih foto JPG, PNG, atau WebP.");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("Ukuran foto maksimum 5 MB.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Foto tidak bisa dibaca. Coba berkas lain.");
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = AVATAR_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Browser tidak bisa memproses foto ini.");
  // JPEG tidak punya transparansi.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
