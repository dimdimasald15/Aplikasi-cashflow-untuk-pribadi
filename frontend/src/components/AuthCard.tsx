import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const button = `flex min-h-11 w-full items-center justify-center rounded-ctrl px-4 py-2.5 text-sm font-bold transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none ${focusRing}`;
export const authLabel = "block text-xs font-medium text-muted";
export const authInput = `mt-1.5 block min-h-11 w-full rounded-ctrl border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted ${focusRing}`;
export const authPrimaryButton = `${button} bg-primary text-on-primary hover:bg-primary-deep`;

interface AuthCardProps {
  title: string;
  description: string;
  firebaseReady: boolean;
  status?: string;
  error: string | null;
  disabled: boolean;
  googleLabel: string;
  onGoogle: () => void;
  alternate: { prompt: string; href: string; label: string };
  children: ReactNode;
}

export function AuthCard({
  title, description, firebaseReady, status, error, disabled, googleLabel, onGoogle, alternate, children,
}: AuthCardProps) {
  return (
    <main className="relative isolate flex flex-1 flex-col items-center px-4 pt-9 pb-8 sm:px-6 sm:pt-14 sm:pb-12">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-58 bg-linear-to-r from-forest to-primary sm:h-68" />
      <header className="w-full max-w-md text-center text-on-primary">
        <p className="flex items-center justify-center gap-2 text-[32px] leading-tight font-bold tracking-tight text-lime-hero sm:text-[52px]">
          <BrandMark />
          <span>Arus Tenang</span>
        </p>
        <p className="mt-2 text-sm sm:text-base">Arus kas pribadi, tanpa panik.</p>
      </header>

      <section aria-labelledby="auth-title" className="mt-7 w-full max-w-md rounded-card border border-hairline-strong bg-canvas p-5 sm:mt-9 sm:p-8">
        <h1 id="auth-title" className="text-[28px] leading-tight font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm text-body">{description}</p>

        {!firebaseReady && (
          <p role="status" className="mt-4 rounded-card border border-hairline-strong bg-canvas-soft p-3 text-sm wrap-anywhere text-body">
            Konfigurasi Firebase belum diisi di <code className="font-mono">frontend/.env.local</code>.
          </p>
        )}
        {status && (
          <p role="status" className="mt-4 flex items-center gap-2.5 rounded-card bg-mint-50 p-3 text-sm text-forest">
            <span aria-hidden="true" className="size-4 shrink-0 rounded-full border-2 border-mint-200 border-t-primary motion-safe:animate-spin" />
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-card border border-danger p-3 text-sm wrap-anywhere text-danger">
            {error}
          </p>
        )}

        {children}

        <div className="my-5 flex items-center gap-3">
          <span aria-hidden="true" className="h-px flex-1 bg-hairline-strong" />
          <span className="text-xs text-muted">atau</span>
          <span aria-hidden="true" className="h-px flex-1 bg-hairline-strong" />
        </div>

        <button
          type="button"
          onClick={onGoogle}
          disabled={disabled}
          className={`${button} border border-hairline-strong bg-canvas text-primary-deep hover:bg-mint-50`}
        >
          {googleLabel}
        </button>

        <p className="mt-4 text-center text-sm text-body">
          {alternate.prompt}{" "}
          <Link
            href={alternate.href}
            className={`inline-flex min-h-11 items-center rounded-ctrl font-bold text-link underline-offset-4 hover:underline ${focusRing}`}
          >
            {alternate.label}
          </Link>
        </p>
      </section>
    </main>
  );
}
