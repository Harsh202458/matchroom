'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Navbar from './Navbar';
import MatchmakingField, { PersonNode } from './MatchmakingField';
import ProfileSideSheet from './ProfileSideSheet';
import { sounds } from '../utils/sound';
import { loadPeople, datePath, requestStart, PEOPLE_CHANGED } from '../utils/data';

interface Matchroom {
  /** Everyone: agents created here first, then the seeded cohort. Empty while loading. */
  people: PersonNode[];
  peopleError: boolean;
  reloadPeople: () => void;
  /** Opens the profile side sheet over the current page. */
  openProfile: (p: PersonNode) => void;
  profileOpen: boolean;
  /** Up to two agent ids picked for the next date. */
  selection: string[];
  setSelection: (ids: string[]) => void;
  toggleSelect: (id: string | number) => void;
  /** Start (or replay) a date. Only ever called from an explicit button. */
  startDate: (a: string | number, b: string | number) => void;
}

const Context = React.createContext<Matchroom | null>(null);

export function useMatchroom(): Matchroom {
  const ctx = React.useContext(Context);
  if (!ctx) throw new Error('useMatchroom must be used inside AppWrapper');
  return ctx;
}

const SELECTION_KEY = 'matchroom_selection';

export default function AppWrapper({ children }: { children: React.ReactNode }) {
  const [people, setPeople] = useState<PersonNode[]>([]);
  const [peopleError, setPeopleError] = useState(false);
  const [profile, setProfile] = useState<PersonNode | null>(null);
  const [selection, setSelectionState] = useState<string[]>([]);

  const router = useRouter();
  const pathname = usePathname() || '/';
  const isDatePage = pathname.startsWith('/dates/');
  const isHome = pathname === '/';

  const reloadPeople = useCallback(() => {
    setPeopleError(false);
    loadPeople<PersonNode>().then(setPeople).catch(() => setPeopleError(true));
  }, []);

  useEffect(() => {
    reloadPeople();
    window.addEventListener(PEOPLE_CHANGED, reloadPeople);
    return () => window.removeEventListener(PEOPLE_CHANGED, reloadPeople);
  }, [reloadPeople]);

  // The picked pair survives a refresh, but only in this tab
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SELECTION_KEY) || '[]');
      if (Array.isArray(saved)) setSelectionState(prev => (prev.length ? prev : saved.slice(0, 2).map(String)));
    } catch { /* nothing saved */ }
  }, []);

  const setSelection = useCallback((ids: string[]) => {
    const next = [...new Set(ids.map(String))].slice(0, 2);
    setSelectionState(next);
    try {
      sessionStorage.setItem(SELECTION_KEY, JSON.stringify(next));
    } catch { /* storage unavailable */ }
  }, []);

  const toggleSelect = useCallback((id: string | number) => {
    const key = String(id);
    setSelection(selection.includes(key) ? selection.filter(x => x !== key) : [...selection.slice(0, 1), key]);
  }, [selection, setSelection]);

  const openProfile = useCallback((p: PersonNode) => setProfile(p), []);
  const closeProfile = useCallback(() => setProfile(null), []);

  // Close the sheet when the page changes underneath it
  useEffect(() => {
    setProfile(null);
  }, [pathname]);

  const startDate = useCallback((a: string | number, b: string | number) => {
    sounds.playClick();
    requestStart(a, b);
    router.push(datePath(a, b));
  }, [router]);

  // Demo tour: timed walkthrough that stops as soon as the user takes over
  const tourTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopTour = useCallback(() => {
    tourTimers.current.forEach(clearTimeout);
    tourTimers.current = [];
  }, []);
  useEffect(() => stopTour, [stopTour]);

  const handleStartDemoTour = useCallback(() => {
    const first = people.find(p => String(p.id) === '1');
    if (!first) return;
    stopTour();
    setProfile(first);
    const steps: [number, () => void][] = [
      [4500, () => { setProfile(null); setSelection(['1', '14']); router.push('/field/'); }],
      // 1 x 14 is a saved date, so the tour never calls the AI
      [9000, () => startDate('1', '14')],
      [18000, () => router.push('/rankings/1/')],
      [24000, () => router.push('/create/')],
    ];
    tourTimers.current = steps.map(([ms, fn]) => setTimeout(fn, ms));
    // Any real click or key press after the tour starts cancels the remaining steps
    const cancel = () => {
      stopTour();
      window.removeEventListener('pointerdown', cancel, true);
      window.removeEventListener('keydown', cancel, true);
    };
    setTimeout(() => {
      window.addEventListener('pointerdown', cancel, true);
      window.addEventListener('keydown', cancel, true);
    }, 0);
  }, [people, router, startDate, setSelection, stopTour]);

  const value = useMemo<Matchroom>(() => ({
    people, peopleError, reloadPeople, openProfile, profileOpen: Boolean(profile),
    selection, setSelection, toggleSelect, startDate,
  }), [people, peopleError, reloadPeople, openProfile, profile, selection, setSelection, toggleSelect, startDate]);

  return (
    <Context.Provider value={value}>
      <div className="relative min-h-dvh">
        {/* Animated field behind the page (not rendered under the opaque date chamber) */}
        {!isDatePage && (
          <MatchmakingField
            people={people}
            onSelectPerson={openProfile}
            selectedPersonId={profile?.id}
            ambientOnly={!isHome}
          />
        )}

        {/* The chamber has its own header */}
        {!isDatePage && <Navbar onStartDemoTour={handleStartDemoTour} />}

        {/* On the home page, empty areas let taps reach the animated field
            underneath; interactive parts opt back in. */}
        <div className={`relative z-10 ${isHome ? 'pointer-events-none' : ''}`}>
          {children}
        </div>

        <ProfileSideSheet person={profile} onClose={closeProfile} />
      </div>
    </Context.Provider>
  );
}
