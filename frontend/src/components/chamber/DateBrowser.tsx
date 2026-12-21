import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import { useMatchroom } from '../AppWrapper';
import { avatarUrl } from '../../utils/paths';
import { datePath, findDate, isBackupDate, type MatchData } from '../../utils/data';
import { possessive } from '../../lib/compatibility';
import { sounds } from '../../utils/sound';
import { useDialog } from '../../utils/useDialog';

/**
 * Browse the dates that already exist, person by person.
 * Phones show one list at a time; wider screens show both side by side.
 */
export default function DateBrowser({ isOpen, onClose, initialId, matches }: {
  isOpen: boolean; onClose: () => void; initialId: string; matches: MatchData;
}) {
  const router = useRouter();
  const { people, setSelection } = useMatchroom();
  const [query, setQuery] = useState('');
  const [personId, setPersonId] = useState(initialId);
  const [listing, setListing] = useState(false); // phones: true while choosing a person
  const ref = useDialog(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setPersonId(initialId);
    setListing(false);
    setQuery('');
  }, [isOpen, initialId]);

  const person = people.find(p => String(p.id) === personId) ?? people[0];

  const dates = useMemo(() => {
    if (!isOpen || !person) return [];
    return people.flatMap(p => {
      const d = p.id === person.id ? null : findDate(person, p, matches);
      return d ? [{ p, score: d.compatibilityScore as number, backup: isBackupDate(d) }] : [];
    }).sort((x, y) => y.score - x.score);
  }, [isOpen, person, people, matches]);

  if (!isOpen || !person) return null;

  const q = query.trim().toLowerCase();
  const filtered = people.filter(p => !q || p.name.toLowerCase().includes(q) || p.headline?.toLowerCase().includes(q));

  const newMatch = () => {
    sounds.playClick();
    setSelection([String(person.id)]);
    onClose();
    router.push('/field/');
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center sm:p-6 animate-fade-in" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="browse-title"
        onClick={e => e.stopPropagation()}
        className="w-full max-w-4xl h-[88dvh] sm:h-[min(80dvh,720px)] bg-[var(--surface)] text-[var(--text)] border border-[var(--line)] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="shrink-0 pl-5 pr-2 h-14 border-b border-[var(--line)] flex items-center justify-between">
          <h2 id="browse-title" className="text-base font-semibold">Change matchup</h2>
          <button onClick={onClose} aria-label="Close" className="icon-btn"><X size={18} /></button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* People */}
          <div className={`${listing ? 'flex' : 'hidden'} md:flex min-h-0 flex-col md:border-r border-[var(--line)]`}>
            <div className="p-3 relative">
              <Search size={15} aria-hidden="true" className="absolute left-7 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                aria-label="Search agents"
                placeholder={`Search ${people.length} agents`}
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="field-input !pl-11"
              />
            </div>
            <ul className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 pb-3">
              {filtered.length === 0 && <li className="p-6 text-center text-sm text-[var(--text-secondary)]">No agents fit that search.</li>}
              {filtered.map(p => (
                <li key={p.id}>
                  <button
                    onClick={() => { sounds.playClick(); setPersonId(String(p.id)); setListing(false); }}
                    aria-current={p.id === person.id}
                    className={`w-full p-2 rounded-xl flex items-center gap-3 text-left cursor-pointer ${p.id === person.id ? 'bg-[var(--violet)]/20' : 'hover:bg-white/5'}`}
                  >
                    <img src={avatarUrl(p)} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold truncate">{p.name}</span>
                      <span className="block text-xs text-[var(--text-secondary)] truncate">{p.headline}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* That person's dates */}
          <div className={`${listing ? 'hidden' : 'flex'} md:flex min-h-0 flex-col`}>
            <div className="shrink-0 p-3 border-b border-[var(--line)] flex items-center gap-2">
              <button onClick={() => setListing(true)} aria-label="Choose another agent" className="md:hidden icon-btn"><ArrowLeft size={18} /></button>
              <img src={avatarUrl(person)} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
              <p className="flex-1 min-w-0 text-sm font-semibold line-clamp-2">{possessive(person.name)} dates</p>
              <button onClick={newMatch} className="btn btn-secondary shrink-0">New date</button>
            </div>
            {dates.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--text-secondary)]">No dates yet. Press New date to pick a partner.</p>
            ) : (
              <ul className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2">
                {dates.map(({ p, score, backup }) => (
                  <li key={p.id}>
                    <button
                      onClick={() => { sounds.playClick(); onClose(); router.push(datePath(person.id, p.id)); }}
                      className="w-full p-2 rounded-xl flex items-center gap-3 text-left cursor-pointer hover:bg-white/5"
                    >
                      <img src={avatarUrl(p)} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover shrink-0" />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold truncate">{p.name}</span>
                        <span className="block text-xs text-[var(--text-secondary)] truncate">{p.headline}</span>
                      </span>
                      <span className="font-mono font-bold text-[var(--magenta)]">{backup ? '~' : ''}{score}%</span>
                      <ChevronRight size={16} aria-hidden="true" className="text-[var(--text-muted)] shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
