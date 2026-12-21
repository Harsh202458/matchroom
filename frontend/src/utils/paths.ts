/**
 * Prefix for every asset, data file and API call.
 * Empty on Vercel / localhost. Set NEXT_PUBLIC_BASE_PATH (e.g. "/matchroom") only
 * when serving the app under a sub-path; next.config.mjs reads the same variable.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

export function getDataUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_PATH}${cleanPath}`;
}

const HUES = [262, 292, 322, 222, 196, 166];

/** Initials on a colour, for agents without a photo of their own. */
function initialsAvatar(name: string): string {
  const words = name.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : ''].map(w => [...w][0] ?? '').join('').toUpperCase();
  const hue = HUES[[...name].reduce((n, c) => n + c.codePointAt(0)!, 0) % HUES.length];
  const safe = initials.replace(/[<>&"']/g, '') || '?';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="hsl(${hue},70%,42%)"/><stop offset="1" stop-color="hsl(${hue + 30},60%,22%)"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><text x="100" y="105" text-anchor="middle" dominant-baseline="middle" font-family="system-ui,sans-serif" font-weight="600" font-size="76" fill="#fff">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Local avatar for a seeded person, initials for created agents (older ones stored a stock photo of a stranger). */
export function avatarUrl(person: { id?: string | number; name?: string; photo?: string } | null | undefined): string {
  if (!person) return getDataUrl('/favicon.svg');
  if (person.photo && !person.photo.includes('images.unsplash.com')) {
    return /^(https?:|data:)/.test(person.photo) ? person.photo : getDataUrl(person.photo);
  }
  return initialsAvatar(person.name || '?');
}
