import { ApifyClient } from 'apify-client';
import fs from 'fs';
import path from 'path';
import { SCRAPER_CONFIG } from './config';
import { fetchPhoto } from './photo';
import { readInstagramItem, readLinkedInItem, type ReadResult } from './read';

export function normalizeLinkedInUrl(url: string): { url: string; slug: string } {
  const trimmed = url.trim();
  const match = trimmed.match(/linkedin\.com\/in\/([^/?#]+)/i);
  const slug = match ? match[1] : trimmed.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/^linkedin\.com\/in\//, '').replace(/\/$/, '');
  return {
    url: `https://www.linkedin.com/in/${slug}/`,
    slug
  };
}

export function normalizeInstagramUrl(url: string): { url: string; username: string } {
  const trimmed = url.trim().replace(/^@/, '');
  const match = trimmed.match(/instagram\.com\/([^/?#]+)/i);
  const username = match ? match[1] : trimmed.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/^instagram\.com\//, '').replace(/\/$/, '');
  return {
    url: `https://www.instagram.com/${username}/`,
    username
  };
}

function getCacheDir(platform: 'linkedin' | 'instagram'): string {
  // Check if root data/raw exists or frontend/data/raw
  const candidate1 = path.join(process.cwd(), 'data', 'raw', platform);
  const candidate2 = path.join(process.cwd(), '..', 'data', 'raw', platform);
  const dir = fs.existsSync(path.join(process.cwd(), '..', 'data')) ? candidate2 : candidate1;
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {}
  }
  return dir;
}

/**
 * Read one public page. `source` is "apify" or "cache" when something was really read;
 * otherwise success is false and `reason` says why. There is no placeholder data.
 */
async function readPage<T extends { photoUrl?: string }>(
  platform: 'linkedin' | 'instagram', id: string, url: string, input: Record<string, unknown>, read: (item: any) => ReadResult<T>,
) {
  /** What the browser gets: the picture itself instead of its short-lived link. */
  const withPhoto = async ({ photoUrl, ...data }: T) => ({ ...data, photo: await fetchPhoto(photoUrl) });
  const unread = (reason: string) => ({ success: false as const, source: 'unavailable' as const, reason, url });
  if (!id) return unread('not_found');

  const cacheFile = path.join(getCacheDir(platform), `${id}.json`);
  if (fs.existsSync(cacheFile)) {
    try {
      const cached = read(JSON.parse(fs.readFileSync(cacheFile, 'utf8')));
      if (cached.ok) return { success: true as const, source: 'cache' as const, data: await withPhoto(cached.data), url };
    } catch {}
  }

  const token = process.env.APIFY_TOKEN;
  if (!token) return unread('not_configured');

  try {
    const client = new ApifyClient({ token });
    const { actorId, timeoutSecs } = SCRAPER_CONFIG[platform];
    const run = await client.actor(actorId).call(input, { waitSecs: timeoutSecs });
    if (run.status !== 'SUCCEEDED') return unread('failed');
    const { items } = await client.dataset(run.defaultDatasetId).listItems();
    const result = read(items[0]);
    if (result.ok === false) return unread(result.reason);
    try {
      fs.writeFileSync(cacheFile, JSON.stringify(result.data, null, 2), 'utf8');
    } catch {}
    return { success: true as const, source: 'apify' as const, data: await withPhoto(result.data), url };
  } catch (err: any) {
    console.error(`Reading ${platform} failed:`, err?.message || err);
    return unread('failed');
  }
}

export function scrapeLinkedIn(inputUrl: string) {
  const { url, slug } = normalizeLinkedInUrl(inputUrl);
  return readPage('linkedin', slug, url, { profileScraperMode: 'Profile details no email ($4 per 1k)', urls: [url] }, readLinkedInItem);
}

export function scrapeInstagram(inputUrl: string) {
  const { url, username } = normalizeInstagramUrl(inputUrl);
  return readPage('instagram', username, url, { usernames: [username] }, readInstagramItem);
}
