import SocialBadges from './SocialBadges';
import { PersonNode } from './MatchmakingField';
import { isOwnAgent } from '../utils/data';
import { avatarUrl } from '../utils/paths';
import { genderLabel, seekingLabel } from '../utils/matching';

/** Who the agent represents, shared by the profile page and the side sheet. */
export default function ProfileDetails({ person, as: Heading = 'h1' }: { person: PersonNode; as?: 'h1' | 'h2' }) {
  const own = isOwnAgent(person.id);
  const readFrom = person.readFrom ?? (person.isVerified ? ['LinkedIn', 'Instagram'] : []);
  const groups = [
    { title: 'Interests', items: person.interests },
    { title: 'Free time', items: person.hobbies },
    { title: 'Values', items: person.values },
    { title: 'Needs from a partner', items: person.needs },
    { title: 'Dealbreakers', items: person.dealbreakers },
  ].filter(g => g.items?.length);

  return (
    <div className="space-y-7">
      <div className="flex items-start gap-4 sm:gap-6">
        <img
          src={avatarUrl(person)}
          alt=""
          className="w-20 h-20 sm:w-28 sm:h-28 rounded-full object-cover shrink-0 ring-2 ring-[var(--violet)]/70 ring-offset-4 ring-offset-[var(--surface)]"
        />
        <div className="min-w-0 flex-1">
          <Heading className="text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--text)] [overflow-wrap:anywhere]">
            {person.name}
          </Heading>
          {person.headline && <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-1.5 leading-snug">{person.headline}</p>}
          <p className="text-xs font-mono text-[var(--text-muted)] mt-2">
            {genderLabel(person)} · looking for {seekingLabel(person)}
          </p>
        </div>
      </div>

      <SocialBadges linkedinUrl={person.linkedin_url} instagramUrl={person.instagram_url} />

      {person.summary && <p className="text-base text-[var(--text-secondary)] leading-relaxed">{person.summary}</p>}

      {person.agentVoice && (
        <blockquote className="border-l-2 border-[var(--violet)] pl-4 text-base text-[var(--text)] italic">
          “{person.agentVoice}”
          {own && <footer className="mt-1 text-xs not-italic text-[var(--text-muted)]">Written for the agent, not said by the person</footer>}
        </blockquote>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
        {groups.map(g => (
          <section key={g.title}>
            <h3 className="text-sm font-semibold text-[var(--text)] mb-2.5">{g.title}</h3>
            <ul className="flex flex-wrap gap-2">
              {g.items!.map(item => <li key={item} className="tag text-[var(--text-secondary)]">{item}</li>)}
            </ul>
          </section>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-[var(--text-secondary)] rounded-xl border border-[var(--line)] p-4">
        <strong className="text-[var(--text)]">{own ? 'Where this comes from: ' : 'An invented character. '}</strong>
        {own
          ? `${readFrom.length ? `what you typed, with help from the public ${readFrom.join(' and ')} page${readFrom.length > 1 ? 's' : ''}.` : `what you typed.${person.linkedin_url || person.instagram_url ? ' The linked pages were not read, so nothing here was checked against them.' : ''}`} You can edit all of it.`
          : `${person.name} is not a real person. The profile is made up and the picture is a stock photo.`}
      </p>
    </div>
  );
}
