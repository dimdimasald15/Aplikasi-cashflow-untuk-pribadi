export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-card border border-hairline-strong bg-canvas p-4">
      <p role="alert" className="text-sm wrap-anywhere text-danger">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 min-h-11 rounded-card border px-3 text-sm font-bold btn-outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Coba lagi
      </button>
    </div>
  );
}
