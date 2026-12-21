import cast from '../../../../public/data/people.json';
import ProfileClient from './ProfileClient';

export function generateStaticParams() {
  return cast.map(p => ({ id: String(p.id) }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const resolved = await params;
  return <ProfileClient id={resolved?.id || '1'} />;
}
