import { getDataUrl } from './paths';
import { shrinkPhoto } from './photo';

export const PAGES = [['linkedin', 'LinkedIn'], ['instagram', 'Instagram']] as const;

export interface FoundPhoto { from: string; src: string }

/** Ask the server to read public pages. Throws with a message for the visitor. Photos come back small and ready to keep. */
export async function readPages(linkedinUrl: string | null, instagramUrl: string | null, signal?: AbortSignal) {
  const res = await fetch(getDataUrl('api/scrape/'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ linkedinUrl: linkedinUrl ?? undefined, instagramUrl: instagramUrl ?? undefined }),
    signal,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error || 'The pages could not be read.');
  const data = json?.data ?? {};
  const photos: FoundPhoto[] = [];
  for (const [key, from] of PAGES) {
    const raw = data[key]?.success ? data[key].data?.photo : null;
    if (typeof raw !== 'string' || !raw.startsWith('data:image/')) continue;
    try {
      photos.push({ from, src: await shrinkPhoto(raw) });
    } catch { /* not a picture this browser can open */ }
  }
  return { data, photos };
}
