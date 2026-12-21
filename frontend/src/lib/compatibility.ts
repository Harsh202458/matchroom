/**
 * Deterministic, profile-grounded compatibility scoring.
 * Used when no LLM is available, so the score reflects real overlap between
 * the two profiles instead of a fixed or arbitrary number.
 */

const STOPWORDS = new Set([
  'and', 'the', 'for', 'with', 'from', 'into', 'that', 'this', 'over', 'about',
  'their', 'your', 'have', 'being', 'life', 'work', 'deep', 'high', 'very',
]);

export interface Profile {
  id?: string | number;
  name?: string;
  gender?: string;
  interests?: string[];
  values?: string[];
  hobbies?: string[];
  needs?: string[];
  dealbreakers?: string[];
  [key: string]: unknown;
}

/** The one scoring formula: four factors, used by the site, the API and the saved dates. */
export const FACTORS = [
  { key: 'values', label: 'Values', weight: 30 },
  { key: 'interests', label: 'Interests', weight: 25 },
  { key: 'lifestyle', label: 'Lifestyle', weight: 25 },
  { key: 'needs', label: 'Needs', weight: 20 },
] as const;
export type FactorKey = (typeof FACTORS)[number]['key'];

/** Weighted total (0-100) of the four factor scores, or null if any is missing. */
export function weightedTotal(breakdown: any): number | null {
  let sum = 0;
  for (const f of FACTORS) {
    const raw = breakdown?.[f.key]?.score ?? breakdown?.[f.key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
    sum += Math.max(0, Math.min(100, raw)) * f.weight;
  }
  return Math.round(sum / 100);
}

export function verdictFor(score: number): { tier: 'high' | 'moderate' | 'low'; title: string } {
  if (score >= 75) return { tier: 'high', title: 'Strong match' };
  if (score >= 60) return { tier: 'moderate', title: 'Worth a second date' };
  return { tier: 'low', title: 'Not a natural fit' };
}

/** "Hannah" -> "Hannah's", "Mateo Rivas" -> "Mateo Rivas'" */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}\u2019` : `${name}\u2019s`;
}

function tokens(list: unknown): Set<string> {
  const out = new Set<string>();
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    for (const raw of String(item).toLowerCase().split(/[^a-z0-9]+/)) {
      if (raw.length < 4 || STOPWORDS.has(raw)) continue;
      // crude stemming so "building"/"builder"/"builds" meet
      out.add(raw.replace(/(ing|ers|er|es|s)$/, ''));
    }
  }
  return out;
}

/** Broad themes, so "kite surfing" and "ocean sports" or "family" and "kids" still meet. */
const THEMES: Record<string, string[]> = {
  family: ['famil', 'kid', 'child', 'parent', 'mother', 'father', 'marriag', 'home'],
  health: ['health', 'fit', 'gym', 'yoga', 'run', 'sleep', 'nutrition', 'wellness', 'workout', 'longevit', 'diet', 'meditat'],
  outdoors: ['surf', 'hik', 'ocean', 'nature', 'cycl', 'ski', 'climb', 'outdoor', 'beach', 'mountain', 'sail'],
  travel: ['travel', 'nomad', 'explor', 'adventur', 'abroad', 'cultur', 'citi'],
  tech: ['tech', 'softwar', 'code', 'coding', 'engineer', 'scienc', 'robot', 'comput', 'data', 'product'],
  business: ['startup', 'founder', 'business', 'entrepreneur', 'invest', 'compan', 'build', 'scal', 'market', 'brand'],
  creative: ['art', 'music', 'film', 'design', 'writ', 'creativ', 'paint', 'photo', 'fashion', 'danc', 'cinema', 'act'],
  learning: ['read', 'book', 'learn', 'curios', 'philosoph', 'intellect', 'knowledg', 'histor', 'podcast', 'research'],
  spirit: ['spiritu', 'mindful', 'faith', 'meditat', 'stoic', 'grat', 'presenc', 'calm'],
  freedom: ['freedom', 'independ', 'autonom', 'flexib', 'location'],
  honesty: ['honest', 'transparen', 'candor', 'direct', 'authentic', 'truth', 'integrit', 'trust'],
  kindness: ['kind', 'empath', 'compassion', 'generos', 'warm', 'support', 'care', 'loyal'],
  ambition: ['ambiti', 'driv', 'excellen', 'mastery', 'craft', 'discipl', 'hustl', 'impact', 'mission', 'growth'],
  food: ['food', 'cook', 'coffee', 'cafe', 'dinner', 'restaurant', 'wine', 'chef'],
  humor: ['humor', 'funny', 'laugh', 'playful', 'wit'],
};

function themes(list: unknown): Set<string> {
  const out = new Set<string>();
  for (const t of tokens(list)) {
    for (const [theme, stems] of Object.entries(THEMES)) {
      if (stems.some(st => t.startsWith(st))) out.add(theme);
    }
  }
  return out;
}

/**
 * Similarity in [0,1]: word overlap plus theme overlap (shared over the smaller set).
 * `shared` holds shared words, so phrases can be quoted back.
 */
function overlap(a: unknown, b: unknown): { score: number; shared: string[]; sharedThemes: string[] } {
  const ta = tokens(a);
  const tb = tokens(b);
  const tha = themes(a);
  const thb = themes(b);
  const shared = [...ta].filter(t => tb.has(t));
  const sharedThemes = [...tha].filter(t => thb.has(t));
  const word = ta.size && tb.size ? shared.length / Math.min(ta.size, tb.size) : 0;
  const theme = tha.size && thb.size ? sharedThemes.length / Math.min(tha.size, thb.size) : 0;
  return { score: Math.min(1, 0.4 * word + 0.6 * theme + (shared.length ? 0.15 : 0)), shared, sharedThemes };
}

const THEME_LABELS: Record<string, string> = {
  family: 'family', health: 'health and fitness', outdoors: 'the outdoors', travel: 'travel',
  tech: 'technology', business: 'building companies', creative: 'creative work', learning: 'learning and ideas',
  spirit: 'mindfulness', freedom: 'independence', honesty: 'honesty', kindness: 'kindness',
  ambition: 'ambition', food: 'food', humor: 'humor',
};

/**
 * Something both people genuinely share: A's exact phrase only when B uses the same
 * word, otherwise the broad theme (so we never claim B enjoys A's specific hobby).
 */
function phraseFor(list: unknown, o: { shared: string[]; sharedThemes: string[] }): string | null {
  if (Array.isArray(list)) {
    for (const item of list) {
      const t = tokens([item]);
      if (o.shared.some(s => t.has(s))) return String(item);
    }
  }
  const theme = o.sharedThemes[0];
  return theme ? THEME_LABELS[theme] ?? theme : null;
}

const toPct = (x: number) => Math.round(35 + Math.min(1, x) * 60); // 35..95

export function scoreProfiles(a: Profile, b: Profile) {
  const values = overlap(a.values, b.values);
  const interests = overlap(a.interests, b.interests);
  const lifestyle = overlap(a.hobbies, b.hobbies);
  // needs: what A needs vs. who B is, and vice versa
  const needsAB = overlap(a.needs, [...(b.values ?? []), ...(b.interests ?? [])]);
  const needsBA = overlap(b.needs, [...(a.values ?? []), ...(a.interests ?? [])]);
  // Needs are optional: only count the people who gave some, so a blank is never a low score.
  const givenNeeds = [...(a.needs?.length ? [needsAB.score] : []), ...(b.needs?.length ? [needsBA.score] : [])];
  const needs = {
    score: givenNeeds.length
      ? givenNeeds.reduce((sum, x) => sum + x, 0) / givenNeeds.length
      : (30 * values.score + 25 * interests.score + 25 * lifestyle.score) / 80, // neutral: follows the other three
    shared: [...needsAB.shared, ...needsBA.shared],
    sharedThemes: [...needsAB.sharedThemes, ...needsBA.sharedThemes],
  };
  const breakdown = {
    values: toPct(values.score),
    interests: toPct(interests.score),
    lifestyle: toPct(lifestyle.score),
    needs: toPct(needs.score),
  };
  return { total: weightedTotal(breakdown)!, breakdown, values, interests, lifestyle, needs };
}

function sentence(s: string): string {
  const t = s.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** Full encounter object (same shape as the LLM output) built from profile data. */
export function generateProfileEncounter(a: Profile, b: Profile) {
  const s = scoreProfiles(a, b);
  const nameA = String(a.name ?? 'Person A');
  const nameB = String(b.name ?? 'Person B');

  const intA = a.interests?.[0] ?? 'their projects';
  const intB = b.interests?.[0] ?? 'their projects';
  const valA = a.values?.[0] ?? 'honesty';
  const valB = b.values?.[0] ?? 'authenticity';
  const dealA = a.dealbreakers?.[0];
  const dealB = b.dealbreakers?.[0];

  const sharedInterest = phraseFor(a.interests, s.interests);
  const sharedValue = phraseFor(a.values, s.values);
  const sharedHobby = phraseFor(a.hobbies, s.lifestyle);

  const gaveNeeds = [a.needs?.length && nameA, b.needs?.length && nameB].filter(Boolean);
  const met = s.needs.score > 0.3;
  const needsLabel = gaveNeeds.length === 2 ? (met ? 'Needs are met on both sides' : 'Needs only partly met')
    : gaveNeeds.length === 1 ? (met ? `Fits what ${gaveNeeds[0]} needs` : `Only partly fits what ${gaveNeeds[0]} needs`)
    : 'No needs given, so this follows the other scores';

  const verdict =
    s.total >= 75
      ? `Honestly, there is real common ground here${sharedValue ? `, especially around ${sharedValue.toLowerCase()}` : ''}. ${nameB} would happily meet${sharedHobby ? ` — maybe over ${sharedHobby.toLowerCase()}` : ' for a long coffee'}.`
      : s.total >= 60
        ? `There is some overlap, but also real differences in how ${nameA} and ${nameB} live day to day. A low-key coffee would be the right way to find out more.`
        : `I appreciate the honesty, but ${nameB} and ${nameA} want quite different things right now. Better to say that clearly than force it.`;

  const conversation = [
    { agent: 'A', name: nameA, thought: `Opening with ${possessive(nameA)} main focus, ${intA}.`,
      message: sentence(`Hi! I'm here for ${nameA}. Most of their days revolve around ${intA}. What does a good week look like for ${nameB}?`) },
    { agent: 'B', name: nameB, thought: `Sharing ${possessive(nameB)} world${sharedInterest ? ` and noting the overlap on ${sharedInterest}` : ''}.`,
      message: sentence(`For ${nameB} it's mostly ${intB}${sharedInterest ? ` — and they\u2019d love to hear more about ${sharedInterest.toLowerCase()}, since that\u2019s a shared thread` : ''}. What does ${nameA} do to switch off?`) },
    { agent: 'A', name: nameA, thought: `Testing whether ${nameB} shares ${valA}.`,
      message: sentence(`${nameA} cares most about ${valA.toLowerCase()}. What would ${nameB} call non-negotiable in a partner?`) },
    { agent: 'B', name: nameB, thought: `Answering with ${valB} and daily rhythm.`,
      message: sentence(`${valB} comes first for ${nameB}${sharedValue ? `, and ${sharedValue.toLowerCase()} matters on both sides` : ''}. How does ${nameA} make time for people when things get busy?`) },
    { agent: 'A', name: nameA, thought: dealA ? `Raising ${possessive(nameA)} dealbreaker: ${dealA}.` : 'No dealbreakers given, so asking about conflict.',
      message: sentence(dealA
        ? `To be upfront, ${dealA.toLowerCase()} is a dealbreaker for ${nameA}. How does ${nameB} handle disagreement?`
        : `${nameA} has not named any dealbreakers. How does ${nameB} handle disagreement?`) },
    { agent: 'B', name: nameB, thought: `Giving an honest verdict at ${s.total}/100.`,
      message: sentence(`${dealB ? `For ${nameB}, a firm no is ${dealB.toLowerCase()}. ` : ''}${verdict}`) },
  ];

  const sparks = [
    sharedValue && `Shared value: ${sharedValue}`,
    sharedInterest && `Shared interest: ${sharedInterest}`,
    sharedHobby && `Both spend free time on ${sharedHobby.toLowerCase()}`,
  ].filter(Boolean).map(x => sentence(x as string));

  const tensions = [
    s.lifestyle.score < 0.25 && 'Little overlap in how they spend free time',
    s.interests.score < 0.25 && 'Different interests to bridge',
    s.values.score < 0.25 && 'Different core values',
  ].filter(Boolean).map(x => sentence(x as string));

  return {
    compatibilityScore: s.total,
    matchReason: sentence(
      sparks.length
        ? `${nameA} and ${nameB} connect on ${[sharedValue, sharedInterest, sharedHobby].filter(Boolean).join(', ').toLowerCase()}`
        : `${nameA} and ${nameB} have little direct overlap in their profiles`,
    ),
    breakdown: {
      values: { score: s.breakdown.values, label: sharedValue ? `Both value ${sharedValue.toLowerCase()}` : 'Different priorities' },
      interests: { score: s.breakdown.interests, label: sharedInterest ? `Shared interest in ${sharedInterest.toLowerCase()}` : 'Separate interests' },
      lifestyle: { score: s.breakdown.lifestyle, label: sharedHobby ? `Both into ${sharedHobby.toLowerCase()}` : 'Different free time' },
      needs: { score: s.breakdown.needs, label: needsLabel },
    },
    sparks: sparks.length ? sparks : ['Room to discover common ground in person.'],
    tensions: tensions.length ? tensions : ['No major conflicts found in the profiles.'],
    conversation,
    isOppositeGender: a.gender !== b.gender,
    source: 'profile-engine' as const,
  };
}
