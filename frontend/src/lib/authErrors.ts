import { FirebaseError } from "firebase/app";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Email atau kata sandi salah.",
  "auth/user-not-found": "Akun dengan email ini tidak ditemukan.",
  "auth/wrong-password": "Kata sandi salah.",
  "auth/email-already-in-use": "Email ini sudah terdaftar. Silakan login.",
  "auth/weak-password": "Kata sandi minimal 6 karakter.",
  "auth/invalid-email": "Format email tidak valid.",
  "auth/popup-blocked": "Pop-up diblokir browser. Mengalihkan ke halaman login Google...",
  "auth/popup-closed-by-user": "Jendela login Google ditutup sebelum selesai.",
  "auth/cancelled-popup-request": "Permintaan pop-up Google dibatalkan.",
  "auth/account-exists-with-different-credential":
    "Email ini sudah terdaftar menggunakan metode login lain.",
  "auth/unauthorized-domain":
    "Domain ini belum terdaftar di Firebase Authorized Domains.",
  "auth/operation-not-allowed":
    "Metode autentikasi Google belum diaktifkan di Firebase Console.",
  "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi beberapa saat.",
};

export function getAuthErrorMessage(err: unknown): string {
  if (err instanceof FirebaseError) {
    return AUTH_ERROR_MESSAGES[err.code] ?? `Gagal autentikasi (${err.code}).`;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Terjadi kesalahan saat memproses autentikasi.";
}
