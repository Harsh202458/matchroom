import { getDataUrl } from './paths';
import { weightedTotal } from '../lib/compatibility';

/**
 * Shared, cached data loading.
 * Each JSON file is fetched and parsed once per page session; every component
 * that asks for it gets the same promise. (matches.json alone is ~1.4 MB, and
 * several pages used to fetch and parse it again on every navigation.)
 */
const cache = new Map<string, Promise<any>>();

export function loadJson<T = any>(path: string): Promise<T> {
  let p = cache.get(path);
  if (!p) {
    p = fetch(getDataUrl(path)).then(r => {
      if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
      return r.json();
    });
    // Do not cache failures: allow a retry
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

/** Read a JSON value from localStorage without ever throwing. */
export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? ((JSON.parse(raw) as T) ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false if the browser refused to store it (full, or private mode). */
export function writeStorage(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------- People ---------- */

export const PEOPLE_CHANGED = 'matchroom:people';

const LISTS = ['interests', 'hobbies', 'values', 'needs', 'dealbreakers', 'personality'];

/** Agents made in this browser. Entries too damaged to show are skipped, so one bad entry cannot break a page. */
export function readOwnAgents(): any[] {
  const all = readStorage<any>('added_people', []);
  if (!Array.isArray(all)) return [];
  return all
    .filter(p => p && ['string', 'number'].includes(typeof p.id) && typeof p.name === 'string' && p.name.trim())
    .map(p => {
      const clean = { ...p };
      for (const k of LISTS) if (k in p) clean[k] = Array.isArray(p[k]) ? p[k].filter((x: unknown) => typeof x === 'string') : [];
      for (const k of ['headline', 'summary', 'gender', 'looking_for', 'linkedin_url', 'instagram_url', 'photo']) if (k in p && typeof p[k] !== 'string') delete clean[k];
      return clean;
    });
}
export const isOwnAgent = (id: string | number) => readOwnAgents().some(p => String(p.id) === String(id));

/** Seeded profiles plus people the user created on this device. */
export async function loadPeople<T = any>(): Promise<T[]> {
  const base = await loadJson<T[]>('data/profiles_analyzed.json');
  return [...(readOwnAgents() as T[]), ...base];
}

function writeOwnAgents(list: any[]): boolean {
  const ok = writeStorage('added_people', list);
  if (ok) window.dispatchEvent(new Event(PEOPLE_CHANGED));
  return ok;
}

export const addAgent = (agent: any) => writeOwnAgents([agent, ...readOwnAgents()]);

/** Save edits. Dates made with the old details no longer describe this agent, so they are cleared; a new photo changes nothing in them. */
export function updateAgent(id: string | number, patch: Record<string, unknown>): boolean {
  const before = readOwnAgents().find(p => String(p.id) === String(id));
  const changed = Object.keys(patch).some(k => k !== 'photo' && JSON.stringify(before?.[k]) !== JSON.stringify(patch[k]));
  const ok = writeOwnAgents(readOwnAgents().map(p => (String(p.id) === String(id) ? { ...p, ...patch } : p)));
  if (ok && changed) clearDatesOf(id);
  return ok;
}

export function deleteAgent(id: string | number): boolean {
  clearDatesOf(id);
  return writeOwnAgents(readOwnAgents().filter(p => String(p.id) !== String(id)));
}

function clearDatesOf(id: string | number) {
  const has = (key: string) => key.split('_').includes(String(id));
  const dates = readCustomDates();
  for (const key of Object.keys(dates)) if (has(key)) delete dates[key];
  writeStorage('custom_matches', dates);
  writeStorage('date_history', readHistory().filter(h => !has(pairKey(h.a, h.b))));
}

/* ---------- Dates ---------- */

export type MatchData = Record<string, Record<string, any>> | null;

export const loadMatches = (): Promise<MatchData> => loadJson('data/matches.json').catch(() => null);

export const pairKey = (a: string | number, b: string | number) => [String(a), String(b)].sort().join('_');
export const datePath = (a: string | number, b: string | number) => `/dates/${a}-${b}/`;

export function readCustomDates(): Record<string, any> {
  const all = readStorage<any>('custom_matches', {});
  return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
}

/** A simple version written without the AI. Its score is only an estimate. */
export const isBackupDate = (date: any) => date?.source === 'profile-engine';

/** Returns false if the browser would not keep it. */
export function saveCustomDate(a: any, b: any, date: any): boolean {
  const all = readCustomDates();
  // Remember who spoke as agent A: the storage key is sorted and does not say
  all[pairKey(a.id, b.id)] = { ...date, personAId: String(a.id) };
  return writeStorage('custom_matches', all);
}

/**
 * The saved date between two people as seen from `a` (a speaks as agent A),
 * or null if they have never dated. The total always comes from the four factors.
 */
export function findDate(a: any, b: any, matches: MatchData): any | null {
  const direct = matches?.[a.id]?.[b.id];
  const stored = readCustomDates()[pairKey(a.id, b.id)];
  // The built-in agents used to carry other names: ignore dates stored in this browser before that
  const turns = Array.isArray(stored?.conversation) ? stored.conversation : [];
  const names = turns.map((t: any) => t?.name).filter(Boolean);
  const custom = names.length && !names.some((n: string) => n === a.name || n === b.name) ? undefined : stored;
  const raw = custom ?? direct ?? matches?.[b.id]?.[a.id];
  if (!raw || !Array.isArray(raw.conversation) || raw.conversation.length < 6
    || raw.conversation.some((t: any) => typeof t?.message !== 'string')) return null;

  let flipped = false;
  if (custom) {
    const first = custom.conversation.find((t: any) => t.agent === 'A')?.name;
    flipped = custom.personAId ? custom.personAId === String(b.id) : first === b.name && first !== a.name;
  } else if (!direct) {
    flipped = true;
  }
  return {
    ...raw,
    compatibilityScore: weightedTotal(raw.breakdown) ?? raw.compatibilityScore ?? raw.score ?? 0,
    conversation: flipped
      ? raw.conversation.map((t: any) => ({ ...t, agent: t.agent === 'A' ? 'B' : 'A' }))
      : raw.conversation,
  };
}

/* ---------- Match history (this browser only) ---------- */

export interface HistoryEntry { a: string; b: string; at: number; finished?: boolean }

export function readHistory(): HistoryEntry[] {
  const all = readStorage<any>('date_history', []);
  return Array.isArray(all) ? all.filter(h => h && h.a && h.b) : [];
}

export function recordHistory(a: string | number, b: string | number, finished: boolean) {
  const key = pairKey(a, b);
  const all = readHistory();
  const before = all.find(h => pairKey(h.a, h.b) === key);
  const rest = all.filter(h => h !== before);
  const entry = { a: String(a), b: String(b), at: Date.now(), finished: finished || before?.finished };
  writeStorage('date_history', [entry, ...rest].slice(0, 100));
}

export function removeHistory(a: string, b: string) {
  const key = pairKey(a, b);
  writeStorage('date_history', readHistory().filter(h => pairKey(h.a, h.b) !== key));
  const dates = readCustomDates();
  delete dates[key];
  writeStorage('custom_matches', dates);
}

/* ---------- Explicit start and refresh recovery (this tab only) ---------- */

function session<T>(key: string, value?: T | null): T | null {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else if (value !== undefined) sessionStorage.setItem(key, JSON.stringify(value));
    else return JSON.parse(sessionStorage.getItem(key) || 'null');
  } catch { /* storage unavailable: the chamber just opens on its ready screen */ }
  return null;
}

/** Called by "Start date" / "Replay" buttons. The chamber never starts without this or its own button. */
export function requestStart(a: string | number, b: string | number) {
  session('matchroom_start', { key: pairKey(a, b), at: Date.now() });
}

/** True once, right after requestStart for this pair. */
export function consumeStart(a: string | number, b: string | number): boolean {
  const req = session<{ key: string; at: number }>('matchroom_start');
  if (!req || req.key !== pairKey(a, b)) return false;
  session('matchroom_start', null);
  return Date.now() - req.at < 15000;
}

export interface Progress { key: string; turn: number; finished: boolean }
export const readProgress = () => session<Progress>('matchroom_progress');
export const writeProgress = (p: Progress) => { session('matchroom_progress', p); };
