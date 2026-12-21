import { extractInstagramHandle, extractLinkedInSlug } from '../components/SocialBadges';

export interface AgentForm {
  name: string;
  gender: string;
  looking_for: string;
  linkedin: string;
  instagram: string;
  /** A small data URL, or empty for initials. */
  photo: string;
  headline: string;
  summary: string;
  interests: string;
  hobbies: string;
  values: string;
  needs: string;
  dealbreakers: string;
}

export type FormErrors = Partial<Record<keyof AgentForm, string>>;

export const EMPTY_FORM: AgentForm = {
  name: '',
  gender: '',
  looking_for: '',
  linkedin: '',
  instagram: '',
  photo: '',
  headline: '',
  summary: '',
  interests: '',
  hobbies: '',
  values: '',
  needs: '',
  dealbreakers: '',
};

/** "a, b\nc" -> ["a", "b", "c"], without repeats, capped for the AI prompt. */
export function toList(text: string): string[] {
  const seen = new Set<string>();
  return text.split(/[,\n]/).map(t => t.trim().slice(0, 80)).filter(t => {
    const key = t.toLowerCase();
    if (!t || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 8);
}

/** Same rules as the scrape API, so the form never accepts a link the server rejects. */
export function profileUrl(raw: string, host: 'linkedin.com' | 'instagram.com'): string | null {
  const text = raw.trim();
  if (!text || text.length > 300) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (u.hostname !== host && !u.hostname.endsWith(`.${host}`)) return null;
    const path = host === 'linkedin.com' ? /^\/in\/[^/]+\/?$/ : /^\/[A-Za-z0-9._]+\/?$/;
    return path.test(u.pathname) ? `https://www.${host}${u.pathname.replace(/\/?$/, '/')}` : null;
  } catch {
    return null;
  }
}

export function personErrors(f: AgentForm): FormErrors {
  const e: FormErrors = {};
  if (!f.name.trim()) e.name = 'Enter a name.';
  if (!f.gender) e.gender = 'Choose one.';
  if (!f.looking_for) e.looking_for = 'Choose one.';
  return e;
}

/** At least one link is needed; any link that is given must be a real profile link. */
export function linkErrors(f: AgentForm): FormErrors {
  if (!f.linkedin.trim() && !f.instagram.trim()) return { linkedin: 'Add a LinkedIn or an Instagram link. One is enough.' };
  const e: FormErrors = {};
  if (f.linkedin.trim() && !profileUrl(f.linkedin, 'linkedin.com')) e.linkedin = 'Use a profile link like linkedin.com/in/yourname.';
  if (f.instagram.trim() && !profileUrl(f.instagram, 'instagram.com')) e.instagram = 'Use a profile link like instagram.com/yourname.';
  return e;
}

export function traitErrors(f: AgentForm): FormErrors {
  const e: FormErrors = {};
  for (const key of ['interests', 'hobbies', 'values'] as const) {
    if (!toList(f[key]).length) e[key] = 'Add at least one.';
  }
  return e;
}

/** An agent that already uses one of these links. */
export function findDuplicate(f: AgentForm, people: any[]): any | null {
  const li = extractLinkedInSlug(profileUrl(f.linkedin, 'linkedin.com') ?? '').toLowerCase();
  const ig = extractInstagramHandle(profileUrl(f.instagram, 'instagram.com') ?? '').toLowerCase();
  return people.find(p =>
    (li && extractLinkedInSlug(p.linkedin_url).toLowerCase() === li) ||
    (ig && extractInstagramHandle(p.instagram_url).toLowerCase() === ig)) ?? null;
}
