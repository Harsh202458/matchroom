/** Profile photos live only on these hosts; nothing else is ever fetched. */
const PHOTO_HOSTS = ['licdn.com', 'cdninstagram.com', 'fbcdn.net'];
const MAX_BYTES = 1_500_000; // two photos plus text must fit in one response

export function isPhotoUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.port && PHOTO_HOSTS.some(h => u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

/**
 * The picture itself, as a data URL. The links expire and other sites may not show them,
 * so the browser gets its own copy. Null when there is no usable photo; never a stand-in.
 */
export async function fetchPhoto(url: string | undefined): Promise<string | null> {
  if (!isPhotoUrl(url)) return null;
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(6000) });
    const type = res.headers.get('content-type')?.split(';')[0] ?? '';
    if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(type) || Number(res.headers.get('content-length')) > MAX_BYTES) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    return bytes.length && bytes.length <= MAX_BYTES ? `data:${type};base64,${bytes.toString('base64')}` : null;
  } catch (err: any) {
    console.warn('Profile photo not fetched:', err?.message || err);
    return null;
  }
}
