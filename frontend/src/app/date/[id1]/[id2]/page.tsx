import { redirect } from 'next/navigation';

/** Old links keep working: /date/1/14 -> /dates/1-14 */
export default async function Page({ params }: { params: Promise<{ id1: string; id2: string }> }) {
  const { id1, id2 } = await params;
  redirect(`/dates/${encodeURIComponent(id1)}-${encodeURIComponent(id2)}/`);
}
