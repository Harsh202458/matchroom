import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, RotateCcw } from 'lucide-react';
import ScoreBars from '../ScoreBars';
import { PersonNode } from '../MatchmakingField';
import { STAGES, Turn } from './LiveDate';
import { possessive, verdictFor } from '../../lib/compatibility';
import { avatarUrl } from '../../utils/paths';
import { isBackupDate } from '../../utils/data';

/** Animated score number; isolated so the counter does not re-render the page. */
function CountUp({ value }: { value: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setN(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <><span aria-hidden="true">{n}%</span><span className="sr-only">{value}%</span></>;
}

export default function ResultCard({ a, b, date, unsaved, onReplay, onNewMatch, onRetryAI }: {
  a: PersonNode; b: PersonNode; date: any; unsaved?: boolean;
  onReplay: () => void; onNewMatch: () => void; onRetryAI: () => void;
}) {
  const [showTranscript, setShowTranscript] = useState(false);
  const score = date.compatibilityScore;
  const verdict = verdictFor(score);
  const backup = isBackupDate(date);

  return (
    <div className="w-full animate-fade-in">
      <section aria-label="Result" className="text-center">
        <div className="flex items-center justify-center -space-x-3">
          <img src={avatarUrl(a)} alt="" className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover object-[center_20%] ring-2 ring-[var(--violet)]" />
          <img src={avatarUrl(b)} alt="" className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover object-[center_20%] ring-2 ring-[var(--magenta)]" />
        </div>
        <p className="mt-3 text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]">{a.name} and {b.name}</p>
        <p className="mt-1 text-7xl sm:text-8xl font-mono font-bold tracking-tighter bg-gradient-to-r from-[var(--violet)] to-[var(--magenta)] bg-clip-text text-transparent">
          {backup && <span aria-hidden="true">~</span>}<CountUp value={score} />
        </p>
        {backup && <p className="text-sm text-[var(--text-secondary)]">Estimate only. A date written by the AI can score higher or lower.</p>}
        <h2 role="status" className="text-2xl sm:text-3xl font-semibold mt-1">{verdict.title}</h2>
        <p className="mt-3 text-base text-[var(--text-secondary)] leading-relaxed max-w-xl mx-auto">{date.matchReason}</p>
      </section>

      <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
        <button onClick={onNewMatch} className="btn btn-primary">New match</button>
        <button onClick={onReplay} className="btn btn-secondary"><RotateCcw size={14} aria-hidden="true" /> Replay</button>
        <Link href="/field/" className="btn btn-ghost">Back to the field</Link>
      </div>

      {unsaved && (
        <p role="status" className="mt-6 rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-100">
          This browser could not save the date, so it will be gone when you leave. Its storage may be full or turned off. Removing old dates in your history can help.
        </p>
      )}

      {backup && (
        <div className="mt-6 rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3 text-sm text-amber-100">
          <p className="flex-1">This is a simple version, made by comparing the two profiles. The AI can still write the full date.</p>
          <button onClick={onRetryAI} className="btn btn-ghost shrink-0">Try the AI again</button>
        </div>
      )}

      <section className="mt-9 pt-7 border-t border-[var(--line)]">
        <h3 className="text-lg font-semibold mb-5">Why {backup ? 'about ' : ''}{score}%</h3>
        <ScoreBars breakdown={date.breakdown} />
      </section>

      <div className="mt-8 pt-7 border-t border-[var(--line)] grid sm:grid-cols-2 gap-7">
        {date.sparks?.length > 0 && (
          <Points title={verdict.tier === 'low' ? 'What they share' : 'What connected them'} color="var(--violet-text)" items={date.sparks} />
        )}
        {date.tensions?.length > 0 && <Points title="Possible friction" color="var(--pink)" items={date.tensions} />}
      </div>

      <section className="mt-8 border-y border-[var(--line)]">
        <button
          onClick={() => setShowTranscript(s => !s)}
          aria-expanded={showTranscript}
          className="w-full min-h-14 flex items-center justify-between text-left text-lg font-semibold cursor-pointer"
        >
          Full conversation
          <ChevronDown size={20} aria-hidden="true" className={`transition-transform ${showTranscript ? 'rotate-180' : ''}`} />
        </button>
        {showTranscript && (
          <ol className="pb-7 space-y-6 animate-fade-in">
            {date.conversation.map((t: Turn, i: number) => {
              const p = t.agent === 'A' ? a : b;
              return (
                <li key={i} className="flex gap-3">
                  <img src={avatarUrl(p)} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {possessive(p.name)} agent <span className="font-normal text-[var(--text-muted)]">· {STAGES[i]}</span>
                    </p>
                    <p className="mt-1 text-[15px] leading-relaxed text-[var(--text-secondary)] [overflow-wrap:anywhere]">{t.message}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        {[a, b].map(p => (
          <Link key={p.id} href={`/rankings/${p.id}/`} className="btn btn-ghost flex-1 min-w-0">
            <span className="[overflow-wrap:anywhere]">{possessive(p.name)} matches</span>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-center text-xs text-[var(--text-muted)]">Simulated. Not a real conversation.</p>
    </div>
  );
}

function Points({ title, color, items }: { title: string; color: string; items: string[] }) {
  return (
    <section>
      <h3 className="text-base font-semibold" style={{ color }}>{title}</h3>
      <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-[var(--text-secondary)] list-disc pl-4">
        {items.map(s => <li key={s}>{s}</li>)}
      </ul>
    </section>
  );
}
