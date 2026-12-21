import Chamber from '../../../components/chamber/Chamber';

export default async function Page({ params }: { params: Promise<{ pair: string }> }) {
  const { pair } = await params;
  const [id1 = '', id2 = ''] = pair.split(/[-_]/);
  // Keyed by pair, so every date starts from a clean state
  return <Chamber key={`${id1}-${id2}`} id1={id1} id2={id2} />;
}
