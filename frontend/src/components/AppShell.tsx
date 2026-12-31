"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { Avatar } from "@/components/Avatar";
import { profileView } from "@/lib/profile";
import { BrandMark } from "@/components/BrandMark";
import { ToastProvider } from "@/components/Toast";

interface NavItem {
  href: string;
  label: string;
  /** Ikon SVG inline 20x20 (tidak ada library ikon di proyek). */
  icon: ReactNode;
}

const ICON_PROPS = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function HamburgerIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

function CollapseDesktopIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M14 6l-6 6 6 6" />
    </svg>
  );
}

function ExpandDesktopIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M10 6l6 6-6 6" />
    </svg>
  );
}

const SETTINGS_LINK: NavItem = {
  href: "/settings",
  label: "Pengaturan",
  icon: (
    <svg {...ICON_PROPS}>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.5" />
      <circle cx="8" cy="17" r="2.5" />
    </svg>
  ),
};

const NAV_LINKS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 11.5 12 4l9 7.5" />
        <path d="M5.5 9.8V20h13V9.8" />
      </svg>
    ),
  },
  {
    href: "/transactions",
    label: "Transaksi",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 7h13" />
        <path d="m13.5 3.5 3.5 3.5-3.5 3.5" />
        <path d="M20 17H7" />
        <path d="m10.5 13.5-3.5 3.5 3.5 3.5" />
      </svg>
    ),
  },
  {
    href: "/categories",
    label: "Kategori",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 4h7v7H4z" />
        <path d="M13 4h7v7h-7z" />
        <path d="M4 13h7v7H4z" />
        <path d="M13 13h7v7h-7z" />
      </svg>
    ),
  },
  {
    href: "/budgets",
    label: "Anggaran",
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M3 11h18" />
        <path d="M8 7V4h8v3" />
      </svg>
    ),
  },
  {
    href: "/decision",
    label: "SPK",
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </svg>
    ),
  },
];

function Wordmark({
  compact = false,
  onClick,
}: {
  compact?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href="/dashboard"
      onClick={onClick}
      className="flex items-center gap-2 rounded-ctrl px-1 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <BrandMark />
      {!compact && (
        <span className="text-xl font-medium text-primary">Arus Tenang</span>
      )}
    </Link>
  );
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Visibilitas label: terlihat di bawah lg jika drawer tablet terbuka, dan di
 * lg+ jika sidebar desktop tidak dilipat — murni lewat kelas, tanpa JS breakpoint.
 */
function labelVisibilityClass(drawerOpen: boolean, desktopCollapsed: boolean) {
  if (drawerOpen) {
    return desktopCollapsed ? "lg:sr-only" : undefined;
  }
  return desktopCollapsed ? "sr-only" : "sr-only lg:not-sr-only";
}

function SidebarRow({
  item,
  active,
  drawerOpen,
  desktopCollapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  drawerOpen: boolean;
  desktopCollapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={
        drawerOpen && !desktopCollapsed ? undefined : item.label
      }
      className={`relative flex min-h-11 items-center rounded-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        drawerOpen
          ? "gap-3 px-3 text-sm font-medium"
          : "justify-center px-2"
      } ${
        desktopCollapsed
          ? "lg:justify-center lg:gap-0 lg:px-2"
          : "lg:justify-start lg:gap-3 lg:px-3 lg:text-sm lg:font-medium"
      } ${
        active
          ? "bg-mint-50 text-primary before:absolute before:inset-y-1 before:left-0 before:w-[3px] before:rounded-full before:bg-primary"
          : "text-body hover:bg-canvas-soft"
      }`}
    >
      <span className="shrink-0">{item.icon}</span>
      <span className={labelVisibilityClass(drawerOpen, desktopCollapsed)}>
        {item.label}
      </span>
    </Link>
  );
}

function MobileMenu({ name, photo, email, onLogout }: { name: string; photo: string | null; email?: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label="Menu navigasi"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-ctrl text-body transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && (
        <div id={menuId} className="absolute right-0 top-full z-50 mt-1 w-56 max-w-[calc(100vw-1.5rem)] rounded-card border border-hairline-strong bg-canvas p-2 shadow-overlay">
          <div className="flex items-center gap-2 px-3 py-2">
            <Avatar src={photo} name={name} />
            <div className="min-w-0 text-xs wrap-anywhere">
              <p className="font-bold text-ink">{name}</p>
              {email && email !== name && <p className="text-muted">{email}</p>}
            </div>
          </div>
          <Link
            href="/settings"
            onClick={() => setOpen(false)}
            className="block min-h-11 rounded-sm px-3 py-2.5 text-sm font-medium text-body transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Pengaturan
          </Link>
          <Link
            href="/categories"
            onClick={() => setOpen(false)}
            className="block min-h-11 rounded-sm px-3 py-2.5 text-sm font-medium text-body transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Kategori
          </Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="block min-h-11 w-full rounded-sm px-3 py-2.5 text-left text-sm font-medium text-danger transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children?: ReactNode; wide?: boolean }) {
  const { user, logout, syncedProfile } = useAuth();
  const profile = profileView(user, syncedProfile);
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!window.matchMedia("(min-width: 768px) and (max-width: 1023px)").matches) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        drawerToggleRef.current?.focus();
      } else if (event.key === "Tab") {
        const drawer = drawerRef.current;
        const items = drawer?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)");
        const visible = items ? Array.from(items).filter((item) => item.getClientRects().length) : [];
        const first = visible[0];
        const last = visible[visible.length - 1];
        if (first && last && (!drawer?.contains(document.activeElement) ||
            document.activeElement === (event.shiftKey ? first : last))) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-canvas-soft">
        <a href="#app-main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[61] focus:rounded-ctrl focus:bg-canvas focus:px-4 focus:py-3 focus:text-primary focus:outline-2 focus:outline-offset-2 focus:outline-primary">
          Lewati ke konten utama
        </a>
        {/* Scrim overlay tablet: hanya 768-1023px, hilang via lg:hidden */}
        {drawerOpen && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Tutup menu"
            onClick={() => {
              setDrawerOpen(false);
              drawerToggleRef.current?.focus();
            }}
            className="fixed inset-0 z-40 hidden bg-scrim/30 md:block lg:hidden"
          />
        )}
        {/* Sidebar: overlay penuh saat drawer terbuka di 768-1023px, rel ikon
            64px saat tertutup, penuh/dilipat di >= 1024px sesuai desktopCollapsed,
            hilang < 768px (fixed: konten tablet tak bergeser, desktop bergeser
            lewat padding konten). Transisi lebar hanya di bawah lg. */}
        <aside
          ref={drawerRef}
          id="app-sidebar"
          className={`fixed inset-y-0 left-0 z-50 hidden flex-col border-r border-hairline bg-canvas transition-[width] duration-150 motion-reduce:transition-none md:flex lg:transition-none lg:shadow-none ${
            drawerOpen ? "w-60 shadow-overlay" : "w-16"
          } ${desktopCollapsed ? "lg:w-16" : "lg:w-60"}`}
        >
          <div
            className={`${
              drawerOpen
                ? "flex h-16 items-center gap-2 px-3"
                : "flex flex-col items-center gap-1 px-2 py-2"
            } ${
              desktopCollapsed
                ? "lg:h-auto lg:flex-col lg:items-center lg:gap-1 lg:px-2 lg:py-2"
                : "lg:h-16 lg:flex-row lg:items-center lg:justify-start lg:gap-2 lg:px-4 lg:py-0"
            }`}
          >
            <button
              ref={drawerToggleRef}
              type="button"
              aria-label={drawerOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={drawerOpen}
              aria-controls="app-sidebar"
              onClick={() => setDrawerOpen((v) => !v)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctrl text-body transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
            >
              {drawerOpen ? <CloseIcon /> : <HamburgerIcon />}
            </button>
            <span
              className={
                drawerOpen
                  ? desktopCollapsed
                    ? "lg:hidden"
                    : undefined
                  : desktopCollapsed
                    ? "hidden"
                    : "hidden lg:block"
              }
            >
              <Wordmark onClick={() => setDrawerOpen(false)} />
            </span>
            <span
              className={
                drawerOpen
                  ? desktopCollapsed
                    ? "hidden lg:block"
                    : "hidden"
                  : desktopCollapsed
                    ? undefined
                    : "lg:hidden"
              }
            >
              <Wordmark compact onClick={() => setDrawerOpen(false)} />
            </span>
            <button
              type="button"
              aria-label={
                desktopCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"
              }
              aria-expanded={!desktopCollapsed}
              aria-controls="app-sidebar"
              title={desktopCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              onClick={() => setDesktopCollapsed((v) => !v)}
              className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-ctrl text-body transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:flex ${
                desktopCollapsed ? "" : "ml-auto"
              }`}
            >
              {desktopCollapsed ? (
                <ExpandDesktopIcon />
              ) : (
                <CollapseDesktopIcon />
              )}
            </button>
          </div>
          <nav aria-label="Navigasi samping" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-2 py-2">
            {NAV_LINKS.map((item) => (
              <SidebarRow
                key={item.href}
                item={item}
                active={isActive(pathname, item.href)}
                drawerOpen={drawerOpen}
                desktopCollapsed={desktopCollapsed}
                onNavigate={() => setDrawerOpen(false)}
              />
            ))}
          </nav>
          <div className="border-t border-hairline px-2 py-3">
            <div
              className={`${drawerOpen ? "flex" : "hidden"} items-center gap-2 px-3 pb-2 ${
                desktopCollapsed ? "lg:hidden" : "lg:flex"
              }`}
            >
              <Avatar src={profile.photo} name={profile.label} />
              <p className="min-w-0 truncate text-xs font-bold text-ink">{profile.label}</p>
            </div>
            <SidebarRow
              item={SETTINGS_LINK}
              active={isActive(pathname, SETTINGS_LINK.href)}
              drawerOpen={drawerOpen}
              desktopCollapsed={desktopCollapsed}
              onNavigate={() => setDrawerOpen(false)}
            />
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar"
              title={drawerOpen && !desktopCollapsed ? undefined : "Keluar"}
              className={`flex min-h-11 w-full items-center rounded-sm text-sm font-medium text-body transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                drawerOpen ? "gap-3 px-3" : "justify-center px-2"
              } ${
                desktopCollapsed
                  ? "lg:justify-center lg:gap-0 lg:px-2"
                  : "lg:justify-start lg:gap-3 lg:px-3"
              }`}
            >
              <span className="shrink-0">
                <LogoutIcon />
              </span>
              <span
                className={labelVisibilityClass(drawerOpen, desktopCollapsed)}
              >
                Keluar
              </span>
            </button>
          </div>
        </aside>

        <div
          className={`flex min-w-0 flex-1 flex-col md:pl-16 ${
            desktopCollapsed ? "lg:pl-16" : "lg:pl-60"
          }`}
        >
          {/* Nav-bar ponsel: wordmark + menu "..." (Kategori, email, Keluar) */}
          <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-hairline bg-canvas px-3 md:hidden">
            <Wordmark />
            <MobileMenu name={profile.label} photo={profile.photo} email={user?.email ?? undefined} onLogout={handleLogout} />
          </header>

          <main id="app-main" tabIndex={-1} className="mx-auto w-full max-w-[1200px] flex-1 scroll-mt-16 px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 md:scroll-mt-0 md:pb-8 lg:px-8">
            {children}
          </main>
        </div>

        {/* Bottom-tab-bar ponsel: 5 slot, tengah [+]; kategori ada di menu nav-bar */}
        <nav
          aria-label="Navigasi bawah"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <div className="flex items-stretch justify-around">
            {NAV_LINKS.slice(0, 2).map((item) => (
              <MobileTab key={item.href} item={item} pathname={pathname} />
            ))}
            {/* Slot "+": Transactions belum membuka form lewat URL, jadi arahkan ke /transactions */}
            <Link
              href="/transactions"
              aria-label="Tambah transaksi"
              className="flex min-h-11 w-14 items-center justify-center py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-on-primary shadow-lift">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
            </Link>
            {NAV_LINKS.slice(3).map((item) => (
              <MobileTab key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        </nav>
      </div>
    </ToastProvider>
  );
}

function MobileTab({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        active ? "text-primary" : "text-muted"
      }`}
    >
      {item.icon}
      <span className="font-medium">{item.label}</span>
    </Link>
  );
}
