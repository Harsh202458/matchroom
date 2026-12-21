'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, Check, Play, Plus, Search, X } from 'lucide-react';
import { useMatchroom } from '../../components/AppWrapper';
import { PersonNode } from '../../components/MatchmakingField';
import PageStatus from '../../components/PageStatus';
import { scoreProfiles } from '../../lib/compatibility';
import { avatarUrl } from '../../utils/paths';
import DeleteAgent from '../../components/DeleteAgent';
import { findDate, isBackupDate, isOwnAgent } from '../../utils/data';
import { genderLabel, isEligiblePair, seekingLabel } from '../../utils/matching';
import { sounds } from '../../utils/sound';
import { useMatches } from '../../utils/useMatches';

const FILTERS = [
  { id: 'all', label: 'Everyone' },
  { id: 'women', label: 'Women' },
  { id: 'men', label: 'Men' },
  { id: 'fits', label: 'Mutual fit' },
  { id: 'mine', label: 'My agents' },
];

export default function FieldClient() {
  const { people, peopleError, reloadPeople, openProfile, selection, setSelection, toggleSelect, startDate } = useMatchroom();
  const matches = useMatches();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('default');
  const [created, setCreated] = useState<string | null>(null);

  // Arriving from the create page: the new agent is already picked
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('created');
    if (!id) return;
    setSelection([id]);
    setCreated(id);
    window.history.replaceState(null, '', window.location.pathname);
  }, [setSelection]);

  const picked = selection.map(id => people.find(p => String(p.id) === id)).filter(Boolean) as PersonNode[];
  const [first, second] = picked;

  // Score of everyone against the first pick: the saved date if there is one, else an estimate
  const scores = useMemo(() => {
    const map = new Map<string, { score: number; saved: boolean }>();
    if (!first || matches === undefined) return map;
    for (const p of people) {
      if (p.id === first.id) continue;
      const saved = findDate(first, p, matches);
      map.set(String(p.id), saved && !isBackupDate(saved)
        ? { score: saved.compatibilityScore, saved: true }
        : { score: saved?.compatibilityScore ?? scoreProfiles(first as any, p as any).total, saved: false });
    }
    return map;
  }, [first, people, matches]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = people.filter(p => {
      if (q && ![p.name, p.headline, p.location, ...(p.interests ?? [])].some(t => t?.toLowerCase().includes(q))) return false;
      if (filter === 'women') return p.gender === 'female';
      if (filter === 'men') return p.gender === 'male';
      if (filter === 'mine') return isOwnAgent(p.id);
      if (filter === 'fits') return first ? p.id === first.id || isEligiblePair(first, p) : true;
      return true;
    });
    if (sort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'match' && first) {
      const rank = (p: PersonNode) => {
        const s = scores.get(String(p.id));
        return s ? s.score + (s.saved ? 1000 : 0) : 5000;
      };
      return [...list].sort((a, b) => rank(b) - rank(a));
    }
    return list;
  }, [people, query, filter, sort, first, scores]);

  if (peopleError) return <PageStatus error message="The agents could not be loaded." onRetry={reloadPeople} />;

  const savedDate = second ? scores.get(String(second.id))?.saved : undefined;
  const createdPerson = created ? people.find(p => String(p.id) === created) : null;

  return (
    <div className="relative z-20 min-h-dvh flex flex-col">
      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-8">
        {createdPerson && (
          <p role="status" className="mb-6 rounded-xl border border-[var(--violet)]/50 bg-[var(--violet)]/15 px-4 py-3 text-sm">
            <strong>{createdPerson.name}</strong> is in the field and picked. Now choose someone to date.
          </p>
        )}

        <h1 className="page-title">Who should meet?</h1>
        <p className="body-text mt-3 max-w-xl">
          Pick two agents. Nothing starts until you press Start date.
        </p>

        <div className="mt-7 flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              aria-label="Search agents"
              placeholder="Name, job or interest"
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="field-input !pl-11"
            />
          </div>
          <div className="flex gap-3">
            <label className="flex-1 min-w-0 lg:w-44">
              <span className="sr-only">Show</span>
              <select value={filter} onChange={e => setFilter(e.target.value)} className="field-input [&>option]:bg-[var(--surface)]">
                {FILTERS.map(f => (
                  <option key={f.id} value={f.id} disabled={f.id === 'fits' && !first}>
                    {f.id === 'fits' && !first ? 'Mutual fit (pick one first)' : f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex-1 min-w-0 lg:w-44">
              <span className="sr-only">Sort by</span>
              <select value={sort} onChange={e => setSort(e.target.value)} className="field-input [&>option]:bg-[var(--surface)]">
                <option value="default">Newest first</option>
                <option value="name">Name, A to Z</option>
                <option value="match" disabled={!first}>{first ? 'Best match' : 'Best match (pick one first)'}</option>
              </select>
            </label>
          </div>
        </div>

        <p role="status" className="mt-4 text-sm text-[var(--text-secondary)]">
          {people.length ? `${shown.length} of ${people.length} agents` : 'Loading agents…'}
          {first && <> · match shown against {first.name}</>}
        </p>

        {people.length > 0 && shown.length === 0 && (
          <div className="mt-6 card-panel p-8 text-center">
            <p className="text-[var(--text)]">
              {filter === 'mine' && !query ? 'You have not created an agent yet.' : 'No agents fit that search.'}
            </p>
            <div className="mt-4">
              {filter === 'mine' && !query
                ? <Link href="/create/" className="btn btn-primary"><Plus size={14} /> Create agent</Link>
                : <button onClick={() => { setQuery(''); setFilter('all'); }} className="btn btn-ghost">Show everyone</button>}
            </div>
          </div>
        )}

        <ul className="mt-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {people.length === 0 && Array.from({ length: 8 }, (_, i) => (
            <li key={i} aria-hidden="true" className="card-panel h-56 animate-pulse" />
          ))}
          {shown.map(p => {
            const slot = selection.indexOf(String(p.id));
            const s = scores.get(String(p.id));
            return (
              <li
                key={p.id}
                className={`card-panel p-3 sm:p-4 flex flex-col transition-colors ${
                  slot === 0 ? '!border-[var(--violet)] !bg-[var(--violet)]/10' : slot === 1 ? '!border-[var(--magenta)] !bg-[var(--magenta)]/10' : 'hover:!border-white/30'
                }`}
              >
                <button
                  onClick={() => { sounds.playClick(); openProfile(p); }}
                  className="flex-1 min-w-0 flex flex-col items-center text-center cursor-pointer rounded-lg"
                >
                  <img src={avatarUrl(p)} alt="" width={72} height={72} loading="lazy" decoding="async" className="w-[72px] h-[72px] rounded-full object-cover object-[center_20%]" />
                  <span className="mt-3 text-sm font-semibold leading-snug text-[var(--text)] [overflow-wrap:anywhere]">{p.name}</span>
                  <span className="mt-1 text-xs leading-snug text-[var(--text-secondary)] line-clamp-2">
                    {p.headline || `${genderLabel(p)}, looking for ${seekingLabel(p)}`}
                  </span>
                  <span className="mt-auto pt-2.5 text-xs font-mono text-[var(--violet-text)]">
                    {s ? (s.saved ? `${s.score}% match` : `about ${s.score}%${matches ? ', not dated yet' : ''}`) : 'View profile'}
                  </span>
                </button>
                <button
                  onClick={() => { sounds.playClick(); toggleSelect(p.id); }}
                  aria-pressed={slot >= 0}
                  aria-label={slot >= 0 ? `Remove ${p.name}` : `Pick ${p.name}`}
                  className={`btn mt-3 w-full !px-2 ${slot >= 0 ? 'btn-secondary' : 'btn-ghost'}`}
                >
                  {slot >= 0 ? <><Check size={14} /> Picked</> : 'Pick'}
                </button>
                {isOwnAgent(p.id) && <div className="mt-2 flex flex-wrap"><DeleteAgent person={p} className="w-full !px-2" /></div>}
              </li>
            );
          })}
        </ul>
      </div>

      {/* The pair, and the only control that starts a date */}
      <div
        role="region"
        aria-label="Your pair"
        className="sticky bottom-0 z-30 border-t border-[var(--line)] bg-[var(--surface)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Slot person={first} label="First agent" onRemove={toggleSelect} />
            <button
              onClick={() => { sounds.playClick(); setSelection([selection[1], selection[0]]); }}
              disabled={!second}
              aria-label="Swap who speaks first"
              title="Swap who speaks first"
              className="icon-btn disabled:opacity-30"
            >
              <ArrowLeftRight size={16} />
            </button>
            <Slot person={second} label="Second agent" onRemove={toggleSelect} />
          </div>
          <div className="flex items-center gap-3 sm:shrink-0">
            {second && (
              <p className="hidden md:block text-xs text-[var(--text-secondary)] max-w-[210px] leading-snug">
                {savedDate ? 'Already dated: replays their saved date.' : 'New date: written by AI, up to 20 seconds.'}
                {!isEligiblePair(first, second) && ' Outside their usual preferences.'}
              </p>
            )}
            <button
              onClick={() => startDate(first.id, second.id)}
              disabled={!second || savedDate === undefined}
              className="btn btn-primary w-full sm:w-auto sm:min-w-[170px]"
            >
              <Play size={13} fill="currentColor" aria-hidden="true" />
              {!first ? 'Pick two agents' : !second ? 'Pick one more' : savedDate ? 'Replay date' : 'Start date'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Slot({ person, label, onRemove }: { person?: PersonNode; label: string; onRemove: (id: string | number) => void }) {
  if (!person) {
    return (
      <div className="flex-1 min-w-0 min-h-11 px-3 rounded-full border border-dashed border-white/25 flex items-center text-xs text-[var(--text-muted)]">
        <span className="truncate">{label}</span>
      </div>
    );
  }
  return (
    <div className="flex-1 min-w-0 min-h-11 pl-1.5 rounded-full bg-white/5 border border-[var(--line)] flex items-center gap-2">
      <img src={avatarUrl(person)} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
      <span className="flex-1 min-w-0 truncate text-xs font-semibold">{person.name}</span>
      <button onClick={() => onRemove(person.id)} aria-label={`Remove ${person.name}`} className="icon-btn !w-9">
        <X size={14} />
      </button>
    </div>
  );
}
