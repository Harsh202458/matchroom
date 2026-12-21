'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronDown, Play } from 'lucide-react';
import { useMatchroom } from '../../../components/AppWrapper';
import { PersonNode } from '../../../components/MatchmakingField';
import PageStatus from '../../../components/PageStatus';
import ScoreBars from '../../../components/ScoreBars';
import { generateProfileEncounter, possessive } from '../../../lib/compatibility';
import { findDate, isBackupDate, isOwnAgent } from '../../../utils/data';
import { getCandidates, seekingLabel } from '../../../utils/matching';
import { avatarUrl } from '../../../utils/paths';
import { reloadMatches, useMatches } from '../../../utils/useMatches';

export default function RankingsClient({ id }: { id: string }) {
  const { people, peopleError, reloadPeople } = useMatchroom();
  const matches = useMatches();
  const person = people.find(p => String(p.id) === id);

  const ranked = useMemo(() => {
    if (!person || matches === undefined) return null;
    const { list, mutual } = getCandidates(person, people);
    const rows = list.map(p => {
      const date = findDate(person, p, matches);
      return { p, dated: Boolean(date) && !isBackupDate(date), info: date ?? generateProfileEncounter(person as any, p as any) };
    }).sort((x, y) => y.info.compatibilityScore - x.info.compatibilityScore);
    return { mutual, dated: rows.filter(r => r.dated), estimated: rows.filter(r => !r.dated) };
  }, [person, people, matches]);

  if (peopleError) return <PageStatus error message="Rankings could not be loaded." onRetry={reloadPeople} />;
  if (people.length && !person) return <PageStatus notFound message={`There's no agent #${id}, so there are no matches to show.`} />;
  if (matches === null && person && !isOwnAgent(person.id)) return <PageStatus error message="The saved dates could not be loaded. Check your connection." onRetry={reloadMatches} />;
  if (!person || !ranked) return <PageStatus message="Ranking matches…" />;

  const own = isOwnAgent(person.id);
  const total = ranked.dated.length + ranked.estimated.length;

  return (
    <div className="relative z-20 min-h-dvh max-w-4xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-16">
      <div className="flex items-center justify-between gap-3">
        <Link href="/rankings/" className="inline-flex items-center gap-2 min-h-11 text-sm text-[var(--text-secondary)] hover:text-white">
          <ArrowLeft size={15} /> All agents
        </Link>
        <Link href={`/profile/${person.id}/`} className="btn btn-ghost">View profile</Link>
      </div>

      <div className="flex items-center gap-4 sm:gap-6 mt-5">
        <img src={avatarUrl(person)} alt="" className="w-16 h-16 sm:w-24 sm:h-24 rounded-full object-cover shrink-0" />
        <h1 className="page-title min-w-0 !text-[clamp(24px,5vw,48px)]">
          {own ? `Who did ${possessive(person.name)} agent choose?` : `${possessive(person.name)} best matches`}
        </h1>
      </div>
      <p className="body-text mt-4 max-w-2xl">
        {total} {total === 1 ? 'agent' : 'agents'}, looking for {seekingLabel(person)}. Each score is 30% values, 25% interests, 25% lifestyle and 20% needs. Open a row to see why.
      </p>

      {!ranked.mutual && total > 0 && (
        <p className="mt-5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          Nobody here is looking for someone like {person.name} yet. This list only follows {possessive(person.name)} own preference.
        </p>
      )}

      {total === 0 && (
        <div className="card-panel p-8 mt-8 text-center">
          <p>No agents fit this preference yet.</p>
          <Link href="/field/" className="btn btn-primary mt-5">Pick any two agents</Link>
        </div>
      )}

      {ranked.dated.length > 0 && <Rows title="Dated" rows={ranked.dated} person={person} />}
      {ranked.estimated.length > 0 && (
        <Rows
          title="Not dated yet"
          note="Estimates from profile overlap. A real date can score higher or lower."
          rows={ranked.estimated}
          person={person}
        />
      )}
    </div>
  );
}

function Rows({ title, note, rows, person }: { title: string; note?: string; rows: any[]; person: PersonNode }) {
  const { startDate } = useMatchroom();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="mt-9">
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="text-sm text-[var(--text-secondary)] mt-1">{note}</p>}
      <ol className="mt-3 border-t border-[var(--line)]">
        {rows.map(({ p, info, dated }, i) => {
          const key = String(p.id);
          const isOpen = open === key;
          return (
            <li key={key} className="border-b border-[var(--line)]">
              <button
                onClick={() => setOpen(isOpen ? null : key)}
                aria-expanded={isOpen}
                className="w-full min-h-[68px] py-3 flex items-center gap-3 sm:gap-4 text-left cursor-pointer hover:bg-white/[0.03]"
              >
                <span className="w-6 text-sm font-mono text-[var(--text-muted)] text-right shrink-0">{i + 1}</span>
                <img src={avatarUrl(p)} alt="" loading="lazy" className="w-11 h-11 rounded-full object-cover shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-sm sm:text-base [overflow-wrap:anywhere]">{p.name}</span>
                  <span className="block text-xs text-[var(--text-secondary)] truncate">{p.headline}</span>
                </span>
                <span className={`font-mono font-bold text-lg sm:text-xl ${dated ? 'text-[var(--magenta)]' : 'text-[var(--text-secondary)]'}`}>
                  {dated ? '' : '~'}{info.compatibilityScore}%
                </span>
                <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-[var(--text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>

              {isOpen && (
                <div className="pb-6 pt-2 sm:pl-10 space-y-5 animate-fade-in">
                  <p className="text-sm text-[var(--text)] leading-relaxed">{p.headline}</p>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{info.matchReason}</p>
                  <ScoreBars breakdown={info.breakdown} />
                  {info.tensions?.[0] && (
                    <p className="text-sm text-[var(--text-secondary)]"><strong className="text-[var(--pink)]">Friction: </strong>{info.tensions[0]}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => startDate(person.id, p.id)} className="btn btn-primary">
                      <Play size={12} fill="currentColor" aria-hidden="true" /> {dated ? 'Replay date' : 'Start date'}
                    </button>
                    <Link href={`/profile/${p.id}/`} className="btn btn-ghost">View profile</Link>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
