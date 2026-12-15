"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/transactions", label: "Transaksi" },
  { href: "/categories", label: "Kategori" },
  { href: "/budgets", label: "Anggaran" },
  { href: "/decision", label: "SPK Belanja" },
];

export function AppShell({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const containerWidth = wide ? "max-w-[1376px]" : "max-w-5xl";

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div
          className={`mx-auto flex w-full ${containerWidth} flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-6 lg:px-8`}
        >
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link
              href="/dashboard"
              className="text-base font-bold tracking-tight text-slate-900"
            >
              Arus Tenang
            </Link>
            <nav className="flex flex-wrap items-center gap-1 text-sm">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                    pathname === item.href
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user?.email && (
              <span className="hidden text-xs font-medium text-slate-500 sm:inline">
                {user.email}
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto w-full ${containerWidth} flex-1 px-3 py-6 sm:px-6 sm:py-8 lg:px-8`}
      >
        {children}
      </main>
    </div>
  );
}
