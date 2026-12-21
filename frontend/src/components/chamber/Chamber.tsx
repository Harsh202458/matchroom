'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useMatchroom } from '../AppWrapper';
import { PersonNode } from '../MatchmakingField';
import PageStatus from '../PageStatus';
import DateBrowser from './DateBrowser';
import LiveDate, { STAGES } from './LiveDate';
import ResultCard from './ResultCard';
import { sounds } from '../../utils/sound';
import { avatarUrl, getDataUrl } from '../../utils/paths';
import { isEligiblePair } from '../../utils/matching';
import {
  consumeStart, datePath, findDate, isBackupDate, isOwnAgent, pairKey, readCustomDates, readProgress, recordHistory,
  saveCustomDate, writeProgress, type MatchData,
} from '../../utils/data';
import { reloadMatches, useMatches } from '../../utils/useMatches';

type Phase = 'ready' | 'simulating' | 'busy' | 'error' | 'live' | 'done';

const CLIENT_TIMEOUT_MS = 45_000;

export const shortName = (name: string) => name.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').split(/\s+/)[0];

/** The twelve best-scoring dates that exist, for the previous / next arrows. */
function topPairs(people: PersonNode[], matches: MatchData): [string, string][] {
  const byId = new Map(people.map(p => [String(p.id), p]));
  const pairs = new Map<string, [string, string, number]>();
  const add = (a: string, b: string) => {
    const key = pairKey(a, b);
    if (pairs.has(key) || !byId.has(a) || !byId.has(b)) return;
    pairs.set(key, [a, b, 0]);
  };
  for (const key of Object.keys(readCustomDates())) add(...(key.split('_') as [string, string]));
  const custom = new Set(pairs.keys());
  for (const [a, row] of Object.entries(matches ?? {})) for (const b of Object.keys(row)) add(a, b);
  for (const [key, pair] of pairs) {
    const [a, b] = pair;
    pair[2] = custom.has(key)
      ? findDate(byId.get(a), byId.get(b), matches)?.compatibilityScore ?? 0
      : matches?.[a]?.[b]?.compatibilityScore ?? 0;
  }
  return [...pairs.values()].sort((x, y) => y[2] - x[2]).slice(0, 12).map(([a, b]) => [a, b]);
}

export default function Chamber({ id1, id2 }: { id1: string; id2: string }) {
  const router = useRouter();
  const { people, peopleError, reloadPeople, profileOpen, setSelection } = useMatchroom();
  const matches = useMatches();
  const a = people.find(p => String(p.id) === id1);
  const b = people.find(p => String(p.id) === id2);

  const [phase, setPhase] = useState<Phase | null>(null);
  const [date, setDate] = useState<any>(null);
  const [turn, setTurn] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState('');
  /** The simple version the server sent because the AI was busy. Shown only if the visitor asks for it. */
  const [simple, setSimple] = useState<any>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [browsing, setBrowsing] = useState(false);

  const key = pairKey(id1, id2);
  // These two may well have a saved date, but the file did not load: never pretend they have not met
  const lost = Boolean(a && b && matches === null && !isOwnAgent(id1) && !isOwnAgent(id2) && !findDate(a, b, null));
  const abortRef = useRef<AbortController | null>(null);

  const play = useCallback((d: any) => {
    setDate(d);
    setTurn(0);
    setPlaying(true);
    setPhase('live');
    recordHistory(id1, id2, false);
    window.scrollTo(0, 0);
  }, [id1, id2]);

  /** Ask the server for a new date. Only reached from an explicit start. */
  const simulate = useCallback(async () => {
    if (!a || !b) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, CLIENT_TIMEOUT_MS);
    setPhase('simulating');
    try {
      const res = await fetch(getDataUrl('api/simulate-date/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personA: { ...a, photo: undefined }, personB: { ...b, photo: undefined } }), // photos stay here
        signal: ctrl.signal,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'The date could not be written.');
      if (ctrl.signal.aborted) return;
      if (isBackupDate(json.data)) {
        setSimple(json.data);
        setPhase('busy');
        return;
      }
      setUnsaved(!saveCustomDate(a, b, json.data));
      sounds.playConnect();
      play({ ...json.data });
    } catch (err: any) {
      if (ctrl.signal.aborted && !timedOut) return; // cancelled, or the visitor left
      setError(timedOut ? 'The date took too long to write.' : err instanceof TypeError ? 'No connection to the server.' : err.message);
      setPhase('error');
    } finally {
      clearTimeout(timer);
    }
  }, [a, b, play]);

  const playSimple = () => {
    sounds.playClick();
    // Keep an earlier simple version's place, but never put one over a date the AI wrote
    if (!date || isBackupDate(date)) setUnsaved(!saveCustomDate(a, b, simple));
    play({ ...simple });
  };

  // Decide once what to show: play (the visitor pressed Start), resume after a refresh, or wait
  const started = useRef(false);
  const ready = useRef(false);
  useEffect(() => {
    if (ready.current || !a || !b || a === b || matches === undefined || lost) return;
    ready.current = true;
    const saved = findDate(a, b, matches);
    setDate(saved);
    started.current = started.current || consumeStart(id1, id2);
    const progress = readProgress();
    if (started.current) {
      if (!saved) simulate();
      else if (isBackupDate(saved)) setPhase('ready'); // offers the AI again next to the simple version
      else play(saved);
    } else if (saved && progress?.key === key) {
      setTurn(Math.min(progress.turn, saved.conversation.length - 1));
      setPhase(progress.finished ? 'done' : 'live');
    } else {
      setPhase('ready');
    }
  }, [a, b, matches, lost, id1, id2, key, play, simulate]);

  // Leaving cancels a date that is still being written
  useEffect(() => () => {
    abortRef.current?.abort();
    ready.current = false;
  }, []);

  useEffect(() => {
    if (phase === 'live' || phase === 'done') writeProgress({ key, turn, finished: phase === 'done' });
  }, [phase, turn, key]);

  const finish = useCallback(() => {
    sounds.playMatch();
    setPhase('done');
    setPlaying(false);
    recordHistory(id1, id2, true);
    window.scrollTo(0, 0);
  }, [id1, id2]);

  const onTurnDone = useCallback(() => {
    if (date && turn < date.conversation.length - 1) setTurn(turn + 1);
    else finish();
  }, [date, turn, finish]);

  const top = useMemo(() => (people.length && matches !== undefined ? topPairs(people, matches) : []), [people, matches]);
  const step = (dir: 1 | -1) => {
    if (!top.length) return;
    sounds.playClick();
    const at = top.findIndex(([x, y]) => pairKey(x, y) === key);
    const next = top[at === -1 ? (dir === 1 ? 0 : top.length - 1) : (at + dir + top.length) % top.length];
    router.push(datePath(next[0], next[1]));
  };

  if (peopleError) return <PageStatus error message="This date could not be loaded." onRetry={reloadPeople} />;
  if (people.length && (!a || !b)) {
    const bad = [!a && id1, !b && id2].filter(Boolean).map(x => `#${x}`).join(' and ');
    return <PageStatus notFound message={`There's no agent ${bad}. The link may be wrong, or the agent was created in another browser.`} />;
  }
  if (a && a === b) return <PageStatus notFound message="An agent can't date itself. Pick two different agents." />;
  if (lost) return <PageStatus error message="The saved dates could not be loaded. Check your connection." onRetry={reloadMatches} />;
  if (!a || !b || !phase) return <PageStatus message="Opening the chamber…" />;

  return (
    <div className="relative z-30 min-h-dvh bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(circle at 50% 45%, rgba(139,92,246,0.12), transparent 50%)' }}
      />

      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--line)]">
        <div className="max-w-5xl mx-auto h-14 px-1.5 sm:px-4 flex items-center gap-1 sm:gap-3">
          <Link href="/field/" onClick={() => sounds.playClick()} aria-label="Back to the field" className="icon-btn sm:!w-auto sm:px-3 gap-2 text-sm">
            <ArrowLeft size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Field</span>
          </Link>
          <div className="flex-1 min-w-0 flex items-center justify-center">
            <button onClick={() => step(-1)} aria-label="Previous top date" className="icon-btn"><ChevronLeft size={18} /></button>
            <button
              onClick={() => { sounds.playClick(); setBrowsing(true); }}
              aria-haspopup="dialog"
              aria-label={`${a.name} and ${b.name}. Change matchup`}
              className="min-w-0 min-h-11 px-2 flex items-center gap-1.5 rounded-full hover:bg-white/10 cursor-pointer text-sm font-semibold"
            >
              <span className="truncate">{shortName(a.name)} × {shortName(b.name)}</span>
              <ChevronDown size={15} aria-hidden="true" className="shrink-0 text-[var(--text-muted)]" />
            </button>
            <button onClick={() => step(1)} aria-label="Next top date" className="icon-btn"><ChevronRight size={18} /></button>
          </div>
          {/* Balances the back button so the matchup stays centred */}
          <span aria-hidden="true" className="w-11 sm:w-[84px] shrink-0 hidden min-[360px]:block" />
        </div>
        {(phase === 'live' || phase === 'done') && (
          <div className="max-w-5xl mx-auto px-4 pb-2">
            <div className="flex gap-1" aria-hidden="true">
              {STAGES.map((s, i) => (
                <span
                  key={s}
                  className={`h-1 flex-1 rounded-full ${phase === 'done' || i < turn ? 'bg-[var(--magenta)]' : i === turn ? 'bg-[var(--violet)]' : 'bg-white/15'}`}
                />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              {phase === 'done' ? 'All 6 stages finished' : `Stage ${turn + 1} of 6: ${STAGES[turn] ?? ''}`}
              {isBackupDate(date) && ' · Simple version, not written by the AI'}
            </p>
          </div>
        )}
      </header>

      <main className="relative z-20 flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-5 sm:py-10 flex flex-col">
        <h1 className="sr-only">Date between {a.name} and {b.name}</h1>

        {phase === 'ready' && (
          <div className="my-auto text-center animate-fade-in">
            <div className="flex items-start justify-center gap-6 sm:gap-14">
              {[a, b].map((p, i) => (
                <div key={p.id} className="flex-1 max-w-[220px] min-w-0">
                  <img
                    src={avatarUrl(p)}
                    alt=""
                    className={`w-24 h-24 sm:w-36 sm:h-36 mx-auto rounded-full object-cover object-[center_20%] ring-2 ring-offset-4 ring-offset-[var(--bg)] ${i ? 'ring-[var(--magenta)]' : 'ring-[var(--violet)]'}`}
                  />
                  <p className="mt-4 font-semibold text-base sm:text-lg [overflow-wrap:anywhere]">{p.name}</p>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">{p.headline}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              {isBackupDate(date)
                ? 'You have a simple version of this date. The AI can try to write the full one, which can take up to 20 seconds.'
                : date
                ? 'These two have already dated. Watch their saved date, six stages in about a minute.'
                : 'These two have never met. The AI writes a new date, which can take up to 20 seconds.'}
              {!isEligiblePair(a, b) && ' This pair is outside their usual preferences.'}
            </p>
            <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
              <button onClick={() => { sounds.playClick(); if (date && !isBackupDate(date)) play(date); else simulate(); }} className="btn btn-primary sm:min-w-[190px]">
                <Play size={13} fill="currentColor" aria-hidden="true" /> {isBackupDate(date) ? 'Ask the AI' : date ? 'Watch date' : 'Start date'}
              </button>
              {isBackupDate(date) && <button onClick={() => { sounds.playClick(); play(date); }} className="btn btn-secondary">Watch simple version</button>}
              <Link href="/field/" onClick={() => setSelection([id1, id2])} className="btn btn-ghost">Change agents</Link>
            </div>
          </div>
        )}

        {phase === 'simulating' && (
          <div role="status" className="my-auto text-center animate-fade-in">
            <div className="flex items-center justify-center -space-x-3">
              {[a, b].map(p => (
                <img key={p.id} src={avatarUrl(p)} alt="" className="w-20 h-20 rounded-full object-cover ring-4 ring-[var(--bg)] animate-pulse" />
              ))}
            </div>
            <p className="mt-6 text-xl font-semibold">{shortName(a.name)} and {shortName(b.name)} are meeting</p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">The AI is writing all six stages. This can take up to 20 seconds.</p>
            <button onClick={() => { abortRef.current?.abort(); setPhase(date ? 'done' : 'ready'); }} className="btn btn-ghost mt-6">Cancel</button>
          </div>
        )}

        {phase === 'busy' && (
          <div role="alert" className="my-auto card-panel p-7 text-center max-w-md mx-auto animate-fade-in">
            <p className="text-lg font-semibold">The AI cannot write this date right now</p>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              It is busy, or has written as many dates as it can for now. Try again, or watch a simple version made by comparing the two profiles.
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <button onClick={() => { sounds.playClick(); simulate(); }} className="btn btn-primary">Try the AI again</button>
              <button onClick={playSimple} className="btn btn-secondary">Watch simple version</button>
              <Link href="/field/" className="btn btn-ghost">Back to the field</Link>
            </div>
          </div>
        )}

        {phase === 'error' && (
          <div role="alert" className="my-auto card-panel p-7 text-center max-w-md mx-auto">
            <AlertTriangle size={26} aria-hidden="true" className="mx-auto text-rose-300" />
            <p className="mt-3 text-lg font-semibold">The date did not happen</p>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{error}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button onClick={() => { sounds.playClick(); simulate(); }} className="btn btn-primary">Try again</button>
              <Link href="/field/" className="btn btn-ghost">Back to the field</Link>
            </div>
          </div>
        )}

        {phase === 'live' && date && (
          <LiveDate
            a={a}
            b={b}
            turn={date.conversation[turn]}
            index={turn}
            speed={speed}
            playing={playing && !browsing && !profileOpen}
            onDone={onTurnDone}
          />
        )}

        {phase === 'done' && date && (
          <ResultCard
            a={a}
            b={b}
            date={date}
            unsaved={unsaved}
            onReplay={() => { sounds.playClick(); play(date); }}
            onNewMatch={() => { setSelection([]); router.push('/field/'); }}
            onRetryAI={() => { sounds.playClick(); simulate(); }}
          />
        )}
      </main>

      {phase === 'live' && (
        <div
          role="group"
          aria-label="Playback"
          className="sticky bottom-0 z-30 bg-[var(--surface)] border-t border-[var(--line)] px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
        >
          <div className="max-w-3xl mx-auto flex items-center gap-2">
            <button onClick={() => { sounds.playClick(); setPlaying(!playing); }} className="btn btn-primary min-w-[104px]">
              {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} fill="currentColor" aria-hidden="true" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={() => { sounds.playClick(); setSpeed(s => (s === 4 ? 1 : s * 2)); }}
              aria-label={`Speed ${speed} times. Change speed`}
              className="btn btn-ghost min-w-[60px]"
            >
              {speed}×
            </button>
            <button onClick={finish} className="btn btn-ghost ml-auto">Skip to result</button>
          </div>
        </div>
      )}

      <DateBrowser isOpen={browsing} onClose={() => setBrowsing(false)} initialId={id1} matches={matches ?? null} />
    </div>
  );
}
