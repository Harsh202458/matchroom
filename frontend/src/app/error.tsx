'use client';

import { useEffect } from 'react';
import Link from 'next/link';

/** Shown instead of a blank technical message when a page breaks. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="min-h-dvh relative z-20 flex flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl sm:text-3xl font-semibold text-white">This page ran into a problem</h1>
      <p className="text-[var(--text-secondary)] max-w-md">Your agents and dates are still in this browser. Try again, or go back to the start.</p>
      <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
        <button onClick={reset} className="btn btn-primary">Try again</button>
        <Link href="/" className="btn btn-ghost">Back home</Link>
      </div>
    </div>
  );
}
