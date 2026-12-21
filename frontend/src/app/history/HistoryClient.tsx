'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Play, Trash2 } from 'lucide-react';
import { useMatchroom } from '../../components/AppWrapper';
import PageStatus from '../../components/PageStatus';
import { verdictFor } from '../../lib/compatibility';
import { findDate, isBackupDate, pairKey, readCustomDates, readHistory, removeHistory, type HistoryEntry } from '../../utils/data';
import { avatarUrl } from '../../utils/paths';
import { reloadMatches, useMatches } from '../../utils/useMatches';

const when = (at: number) => at
  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(at)
  : 'Earlier';

/** Watched dates, plus ones generated before history was recorded. */
function allEntries(): HistoryEntry[] {
  const list = readHistory();
  const seen = new Set(list.map(h => pairKey(h.a, h.b)));
  const older = Object.entries(readCustomDates()).filter(([key]) => !seen.has(key)).map(([key, d]) => {
    const [x, y] = key.split('_');
    const a = String(d.personAId ?? x);
    return { a, b: a === x ? y : x, at: 0, finished: true };
  });
  return [...list, ...older];
}

export default function HistoryClient() {
  const { people, peopleError, reloadPeople, startDate } = useMatchroom();
  const matches = useMatches();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => setEntries(allEntries()), []);

  const rows = useMemo(() => entries.flatMap(h => {
    const a = people.find(p => String(p.id) === h.a);
    const b = people.find(p => String(p.id) === h.b);
    const date = a && b && matches !== undefined ? findDate(a, b, matches) : null;
    return a && b && date ? [{ ...h, key: pairKey(h.a, h.b), pa: a, pb: b, date }] : [];
  }), [entries, people, matches]);

  if (peopleError) return <PageStatus error message="Your history could not be loaded." onRetry={reloadPeople} />;
  if (!people.length || matches === undefined) return <PageStatus message="Loading your dates…" />;

  if (matches === null && rows.length < entries.length) return <PageStatus error message="Some of your dates could not be loaded. Check your connection." onRetry={reloadMatches} />;

  return (
    <div className="relative z-20 min-h-dvh max-w-3xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-16">
      <h1 className="page-title">Your dates</h1>
      <p className="body-text mt-3">Every date you have watched. Kept in this browser only.</p>

      {rows.length === 0 ? (
        <div className="card-panel p-8 mt-8 text-center">
          <p>No dates yet. Pick two agents to watch the first one.</p>
          <Link href="/field/" className="btn btn-primary mt-5">Go to the field</Link>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {rows.map(r => (
            <li key={r.key} className="py-4 flex flex-wrap items-center gap-x-4 gap-y-3">
              <div className="flex -space-x-3 shrink-0">
                {[r.pa, r.pb].map(p => (
                  <img key={p.id} src={avatarUrl(p)} alt="" className="w-11 h-11 rounded-full object-cover ring-2 ring-[var(--bg)]" />
                ))}
              </div>
              <div className="flex-1 min-w-[170px]">
                <p className="font-semibold text-sm [overflow-wrap:anywhere]">{r.pa.name} and {r.pb.name}</p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {r.finished ? isBackupDate(r.date) ? `About ${r.date.compatibilityScore}% · simple version` : `${r.date.compatibilityScore}% · ${verdictFor(r.date.compatibilityScore).title}` : 'Not finished'}
                  {' · '}{when(r.at)}
                </p>
              </div>
              {confirming === r.key ? (
                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => {
                      removeHistory(r.a, r.b);
                      setConfirming(null);
                      setEntries(allEntries());
                    }}
                    className="btn btn-danger flex-1"
                  >
                    Remove date
                  </button>
                  <button onClick={() => setConfirming(null)} className="btn btn-ghost flex-1">Keep</button>
                </div>
              ) : (
                <div className="flex gap-1">
                  <button onClick={() => startDate(r.a, r.b)} className="btn btn-ghost">
                    <Play size={12} fill="currentColor" aria-hidden="true" /> Replay
                  </button>
                  <button
                    onClick={() => setConfirming(r.key)}
                    aria-label={`Remove the date between ${r.pa.name} and ${r.pb.name}`}
                    className="icon-btn"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
