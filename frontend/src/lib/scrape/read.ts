/** Turns a raw scraper result into the few fields we use, or says why there is nothing to use. Never invents text. */

export type UnreadReason = 'not_configured' | 'private' | 'not_found' | 'empty' | 'failed';

export type ReadResult<T> = { ok: true; data: T } | { ok: false; reason: UnreadReason };

export interface LinkedInData { headline: string; summary: string; skills: string[]; photoUrl?: string }
export interface InstagramData { biography: string; photoUrl?: string }

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const photo = (...urls: unknown[]) => {
  const url = urls.find(u => typeof u === 'string' && u.startsWith('https://')) as string | undefined;
  return url ? { photoUrl: url } : {};
};

const notFound = (item: any) => /not.?found|does.?n.t exist|no.?such/i.test(`${item?.error ?? ''} ${item?.errorDescription ?? ''}`);

export function readLinkedInItem(item: any): ReadResult<LinkedInData> {
  if (!item) return { ok: false, reason: 'not_found' };
  if (item.error) return { ok: false, reason: notFound(item) ? 'not_found' : 'failed' };
  const data = {
    headline: text(item.headline, 200),
    summary: text(item.summary ?? item.about, 1500),
    // Some scrapers return skills as objects
    skills: (Array.isArray(item.skills) ? item.skills : [])
      .map((s: any) => text(typeof s === 'string' ? s : s?.name ?? s?.title, 80)).filter(Boolean).slice(0, 8),
    ...photo(item.photo, item.profilePicture?.url, item.photoUrl),
  };
  return data.headline || data.summary || data.skills.length || data.photoUrl ? { ok: true, data } : { ok: false, reason: 'empty' };
}

export function readInstagramItem(item: any): ReadResult<InstagramData> {
  if (!item) return { ok: false, reason: 'not_found' };
  if (item.error) return { ok: false, reason: notFound(item) ? 'not_found' : 'failed' };
  if (item.private === true || item.isPrivate === true) return { ok: false, reason: 'private' };
  const biography = text(item.biography, 600);
  const data = { biography, ...photo(item.profilePicUrlHD, item.profilePicUrl, item.photoUrl) };
  return biography || data.photoUrl ? { ok: true, data } : { ok: false, reason: 'empty' };
}
