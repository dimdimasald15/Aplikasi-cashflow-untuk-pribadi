"use client";

import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { useAuth } from "@/context/AuthContext";

const greenFocus = "focus:outline-none focus-visible:ring-2 focus-visible:ring-on-primary focus-visible:ring-offset-2 focus-visible:ring-offset-primary";
const canvasButton = `inline-flex min-h-11 items-center justify-center rounded-ctrl bg-canvas px-5 py-2.5 text-sm font-bold text-primary transition-colors duration-150 hover:bg-mint-50 motion-reduce:transition-none ${greenFocus}`;
const outlineButton = `inline-flex min-h-11 items-center justify-center rounded-card border border-on-primary px-5 py-2.5 text-sm font-bold text-on-primary transition-colors duration-150 hover:bg-forest motion-reduce:transition-none ${greenFocus}`;

const features = [
  {
    title: "Lima tipe transaksi",
    text: "Income, expense, investment, hutang, dan piutang tercatat terpisah dengan saldo kas yang jelas.",
  },
  {
    title: "Anggaran bulanan",
    text: "Tetapkan batas per kategori dan lihat realisasinya bertambah otomatis dari transaksi bulan berjalan.",
  },
  {
    title: "Scan struk (OCR)",
    text: "Unggah foto struk, pisahkan itemnya, lalu beri kategori berbeda pada belanja dari satu nota.",
  },
  {
    title: "Dashboard analitik",
    text: "Pantau tren tahunan, pivot lima tipe, serta pengeluaran terbesar melalui grafik dan insight sederhana.",
  },
];

export default function Home() {
  const { user, loading } = useAuth();

  return (
    <main className="@container flex flex-1 flex-col bg-canvas-soft text-body">
      <section className="bg-linear-to-r from-forest to-primary px-5 py-10 text-on-primary sm:px-8 sm:py-16">
        <div className="mx-auto w-full max-w-[1200px]">
          <p className="flex items-center gap-2 text-xl font-medium text-lime-hero">
            <BrandMark />
            <span>Arus Tenang</span>
          </p>

          <h1 className="mt-8 max-w-3xl text-[40px] leading-[1.15] font-bold tracking-tight text-on-primary sm:text-[52px]">
            Arus kas pribadi, tanpa panik.
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-on-primary">
            Catat pemasukan dan pengeluaran, pantau anggaran bulanan, dan putuskan pembelian besar dengan lebih tenang.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {!loading && user ? (
              <Link href="/dashboard" className={canvasButton}>
                Buka dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className={canvasButton}>
                  Masuk
                </Link>
                <Link href="/register" className={outlineButton}>
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Fitur utama" className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-10 sm:px-8 sm:py-12">
        <div className="grid gap-4 @md:grid-cols-2 @4xl:grid-cols-4">
          {features.map((feature) => (
            <article key={feature.title} className="min-w-0 rounded-card border border-hairline-strong bg-canvas p-5">
              <h2 className="text-xl leading-snug font-bold text-ink">{feature.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-body">{feature.text}</p>
            </article>
          ))}
        </div>

        <footer className="mt-10 border-t border-hairline pt-5 text-sm text-muted">
          Arus Tenang
        </footer>
      </section>
    </main>
  );
}
