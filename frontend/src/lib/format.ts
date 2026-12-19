const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

// Sumber kebenaran format Rupiah (DESIGN.md): id-ID tanpa desimal, minus pakai "−".
export function rupiah(n: number): string {
  return idrFormatter.format(n).replace("-", "\u2212");
}

const pctFormatter = new Intl.NumberFormat("id-ID", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

// Input rasio 0–1 (0.403 -> "40,3%"). Persentase API Dashboard berskala 0–100,
// jadi titik pemanggil membagi 100 terlebih dahulu.
export function persen(ratio: number): string {
  return pctFormatter.format(ratio);
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateID(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(year, month, day);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function todayDateInput(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function extractDateInputFromISO(rawTimestamp?: string): string {
  const value = rawTimestamp?.trim() ?? "";
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? todayDateInput() : todayDateInput(parsed);
}

export function computeWeekOfMonth(dateStr: string): number {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(day) || day < 1) return 1;
  return Math.min(5, Math.ceil(day / 7));
}
