/**
 * Matching & Compatibility Utilities
 * Provides canonical, strictly enforced eligibility and opposite-gender/preference pairing logic.
 */

export interface Candidate {
  id: number | string;
  name: string;
  gender?: 'male' | 'female' | 'other' | string;
  looking_for?: 'men' | 'women' | 'everyone' | string;
  seeking?: 'men' | 'women' | 'everyone' | 'male' | 'female' | string;
  [key: string]: any;
}

/**
 * Normalizes preference string into 'men' | 'women' | 'everyone'
 */
export function normalizePreference(pref?: string, gender?: string): 'men' | 'women' | 'everyone' {
  if (!pref) {
    return gender === 'female' ? 'men' : 'women';
  }
  const lower = pref.toLowerCase().trim();
  if (lower === 'everyone' || lower === 'all') return 'everyone';
  if (lower === 'women' || lower === 'female' || lower === 'woman') return 'women';
  if (lower === 'men' || lower === 'male' || lower === 'man') return 'men';
  return gender === 'female' ? 'men' : 'women';
}

/**
 * Canonical isEligiblePair function.
 * Missing data strictly means 'not eligible'.
 * Returns true ONLY if both candidates exist, have non-missing gender & looking_for data,
 * and mutually satisfy each other's gender & preference requirements.
 */
export function isEligiblePair(personA?: Candidate | null, personB?: Candidate | null): boolean {
  if (!personA || !personB) return false;
  if (String(personA.id) === String(personB.id)) return false;
  if (!personA.gender || !personB.gender) return false;

  const prefA = personA.looking_for || personA.lookingFor || personA.seeking;
  const prefB = personB.looking_for || personB.lookingFor || personB.seeking;
  if (!prefA || !prefB) return false;

  const genderA = personA.gender.toLowerCase().trim();
  const genderB = personB.gender.toLowerCase().trim();

  const normPrefA = normalizePreference(prefA, genderA);
  const normPrefB = normalizePreference(prefB, genderB);

  // A accepts B
  const aAcceptsB = normPrefA === 'everyone' ||
    (normPrefA === 'women' && genderB === 'female') ||
    (normPrefA === 'men' && genderB === 'male');

  // B accepts A
  const bAcceptsA = normPrefB === 'everyone' ||
    (normPrefB === 'women' && genderA === 'female') ||
    (normPrefB === 'men' && genderA === 'male');

  return aAcceptsB && bAcceptsA;
}

/**
 * Returns all candidates in `pool` that are eligible matches for `person`.
 */
export function getEligiblePartners(person: Candidate, pool: Candidate[]): Candidate[] {
  if (!person || !pool) return [];
  return pool.filter(p => isEligiblePair(person, p));
}

type Gendered = { gender?: string } | null | undefined;

export function genderLabel(p: Gendered): string {
  const g = p?.gender?.toLowerCase();
  return g === 'female' ? 'Woman' : g === 'male' ? 'Man' : 'Other';
}

export function seekingLabel(p: { gender?: string; looking_for?: string; seeking?: string }): string {
  return normalizePreference(p.looking_for || p.seeking, p.gender);
}

/**
 * Who to rank for a person. Mutual matches first; if there are none, everyone who
 * fits this person's own preference (so nobody gets an empty page), flagged as one-sided.
 */
export function getCandidates<T extends Candidate>(person: T, pool: T[]): { list: T[]; mutual: boolean } {
  const mutual = getEligiblePartners(person, pool) as T[];
  if (mutual.length) return { list: mutual, mutual: true };
  const pref = seekingLabel(person);
  const list = pool.filter(p => String(p.id) !== String(person.id) &&
    (pref === 'everyone' || (pref === 'women' ? p.gender === 'female' : p.gender === 'male')));
  return { list, mutual: false };
}
