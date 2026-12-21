import cast from '../../../../public/data/people.json';
import RankingsClient from './RankingsClient';

export function generateStaticParams() {
  return cast.map(p => ({ id: String(p.id) }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const resolved = await params;
  return <RankingsClient id={resolved?.id || '1'} />;
}
