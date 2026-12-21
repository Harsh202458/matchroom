import { NextRequest, NextResponse } from 'next/server';
import { scrapeLinkedIn, scrapeInstagram } from '@/lib/scrape';
import { clientIp, rateLimit } from '@/lib/rateLimit';

export const maxDuration = 60;

/** Accept only real https LinkedIn /in/ and Instagram profile URLs. */
function validUrl(raw: unknown, host: 'linkedin.com' | 'instagram.com'): string | null {
  if (typeof raw !== 'string' || raw.length > 300) return null;
  try {
    const u = new URL(raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`);
    const okHost = u.hostname === host || u.hostname.endsWith(`.${host}`);
    if (!okHost) return null;
    if (host === 'linkedin.com' && !/^\/in\/[^/]+\/?$/.test(u.pathname)) return null;
    if (host === 'instagram.com' && !/^\/[A-Za-z0-9._]+\/?$/.test(u.pathname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  // Each scrape spends Apify credits: keep it to a few per IP.
  const limited = rateLimit(`scrape:${clientIp(req)}`, 3, 10 * 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Scrape limit reached. Try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const linkedinUrl = body?.linkedinUrl ? validUrl(body.linkedinUrl, 'linkedin.com') : null;
    const instagramUrl = body?.instagramUrl ? validUrl(body.instagramUrl, 'instagram.com') : null;

    if ((body?.linkedinUrl && !linkedinUrl) || (body?.instagramUrl && !instagramUrl)) {
      return NextResponse.json(
        { error: 'Use a full profile URL like https://www.linkedin.com/in/name and https://www.instagram.com/name.' },
        { status: 400 }
      );
    }

    if (!linkedinUrl && !instagramUrl) {
      return NextResponse.json(
        { error: 'At least one social profile URL (LinkedIn or Instagram) is required.' },
        { status: 400 }
      );
    }

    const [linkedin, instagram] = await Promise.all([
      linkedinUrl ? scrapeLinkedIn(linkedinUrl) : undefined,
      instagramUrl ? scrapeInstagram(instagramUrl) : undefined,
    ]);
    const results = { ...(linkedin && { linkedin }), ...(instagram && { instagram }) };

    return NextResponse.json({
      success: true,
      data: results
    });
  } catch (err: any) {
    console.error('Scrape API error:', err);
    return NextResponse.json(
      { error: err?.message || 'Scrape service encountered an error' },
      { status: 500 }
    );
  }
}
