'use client';

import Link from 'next/link';

/** Full-page loading or error state shared by the data-driven pages. */
export default function PageStatus({
  message,
  error,
  notFound,
  onRetry,
}: {
  message: string;
  error?: boolean;
  /** Shows a 404-style state with links back into the app (no retry). */
  notFound?: boolean;
  onRetry?: () => void;
}) {
  if (notFound) {
    return (
      <div
        className="min-h-dvh relative z-20 flex flex-col items-center justify-center gap-4 px-6 text-center"
        role="alert"
      >
        <div className="font-mono text-xs tracking-widest text-[var(--violet-text)]">404</div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-white">Not found</h1>
        <p className="font-mono text-sm text-[var(--text-secondary)] max-w-md">{message}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono mt-2">
          <Link href="/field/" className="btn btn-ghost">
            Browse agents
          </Link>
          <Link href="/" className="btn btn-ghost">
            Back home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-dvh relative z-20 flex flex-col items-center justify-center gap-5 px-6 text-center font-mono text-[var(--text-secondary)]"
      role={error ? 'alert' : 'status'}
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        {!error && <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[var(--violet)] animate-pulse" />}
        <span>{message}</span>
      </div>
      {error && (
        <div className="flex items-center gap-3 text-xs">
          {onRetry && (
            <button onClick={onRetry} className="btn btn-ghost">
              Try again
            </button>
          )}
          <Link href="/" className="btn btn-ghost">
            Back home
          </Link>
        </div>
      )}
    </div>
  );
}
