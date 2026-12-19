const receiptPath = /^\/api\/v1\/receipts\/[A-Za-z0-9_-]+$/;

export function extractBackendReceiptPath(rawUrl?: string): string | null {
  const source = rawUrl?.trim();
  if (!source) return null;

  try {
    const url = source.startsWith("/") ? new URL(source, "http://localhost") : new URL(source);
    const path = decodeURIComponent(url.pathname);
    return receiptPath.test(path) ? path : null;
  } catch {
    return null;
  }
}
