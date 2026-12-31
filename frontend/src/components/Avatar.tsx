/** Foto profil, atau inisial nama bila belum ada foto. */
export function Avatar({
  src,
  name,
  className = "h-9 w-9 text-sm",
}: {
  src?: string | null;
  name: string;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();

  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- data URL / foto akun Google
    <img src={src} alt="" referrerPolicy="no-referrer" className={`shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-primary font-bold text-on-primary ${className}`}>
      {initials || "?"}
    </span>
  );
}
