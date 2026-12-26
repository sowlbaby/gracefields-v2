import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, EyeOff, Lock, LucideIcon, UserCheck, Users } from 'lucide-react';
import { usePeople } from '../../context/PeopleContext';
import { useSettings } from '../../context/SettingsContext';
import { useSettingValue } from '../../settings/useProcessRules';
import { DEMO_USERS } from '../../settings/people';
import { canViewCare } from '../../care/access';
import { branchPastors, createRequest, homeBranch, levelFromSetting, MAX_TEXT } from '../../care/requests';
import { careCtx, readCare, writeCare } from '../../care/store';
import { PRAYER_CATEGORIES, PRIVACY_LABEL, PRIVACY_LINE, PrayerCategory, PrayerRequest, PrivacyLevel, RequestSource } from '../../care/types';
import { CCard } from './careUi';
import { useCompact } from '../communication/compact';

const LEVEL_ICON: Record<PrivacyLevel, LucideIcon> = { team: Users, pastors: UserCheck, private: Lock, anonymous: EyeOff };

const chip = (on: boolean) =>
  `inline-flex min-h-[44px] items-center rounded-full px-4 text-[13.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${on ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#363F48] hover:bg-[#F4F6FA]'}`;

/**
 * PC4: who, what, who may see it, contact me, send. Under a minute.
 * "member" is the member portal: the request is for them, or anonymous.
 */
export function RequestForm({ mode, source, serviceId, onSent }: { mode: 'staff' | 'member'; source?: RequestSource; serviceId?: string; onSent?: (r: PrayerRequest) => void }) {
  const { user } = useSettings();
  const { people } = usePeople();
  // Inside the member portal's phone frame the cards stack, whatever the window width.
  const compact = useCompact();
  const defaultLevel = levelFromSetting(useSettingValue<string>('prayer.defaultVisibility'));
  const branch = homeBranch(user);
  const [who, setWho] = useState<'me' | 'person' | 'anonymous'>(mode === 'member' ? 'me' : 'person');
  const [search, setSearch] = useState('');
  const [person, setPerson] = useState<{ id?: string; name: string } | null>(null);
  const [category, setCategory] = useState<PrayerCategory | null>(null);
  const [text, setText] = useState('');
  const [level, setLevel] = useState<PrivacyLevel>(defaultLevel === 'anonymous' ? 'pastors' : defaultLevel);
  const [sentTo, setSentTo] = useState('');
  const [contact, setContact] = useState<boolean | null>(null);
  const [contactBy, setContactBy] = useState<'Call' | 'SMS' | 'WhatsApp' | 'Visit'>('Call');
  const [error, setError] = useState('');
  const [sent, setSent] = useState<PrayerRequest | null>(null);

  const anonymous = who === 'anonymous';
  const pastors = useMemo(() => branchPastors(DEMO_USERS, branch), [branch]);
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return people.filter((p) => p.fullName.toLowerCase().includes(q)).slice(0, 5);
  }, [people, search]);

  const reset = () => {
    setSent(null);
    setPerson(null);
    setSearch('');
    setCategory(null);
    setText('');
    setContact(null);
    setError('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!category) return setError('Choose what the request is about.');
    if (!anonymous && contact === null) return setError(mode === 'member' ? 'Say whether you would like a pastor to contact you.' : 'Say whether they would like contact.');
    const me = who === 'me';
    const res = createRequest(
      user,
      {
        anonymous,
        personId: me ? user.personId : person?.id,
        personName: me ? user.name : person?.name ?? (search.trim() || undefined),
        category,
        text,
        privacy: anonymous ? 'anonymous' : level,
        sentTo: level === 'private' ? sentTo : undefined,
        wantsContact: !anonymous && !!contact,
        contactBy,
        source: source ?? (mode === 'member' ? 'Member portal' : user.assignments.some((a) => ['hod', 'assistant-hod'].includes(a.roleId)) ? 'Ministry head' : user.assignments.some((a) => a.roleId === 'homecell-leader') ? 'Homecell leader' : serviceId ? 'Service' : 'Pastor'),
        serviceId,
        branchId: branch,
      },
      readCare(),
      new Date().toISOString(),
    );
    if (!res.ok) return setError(res.why);
    writeCare(res.store);
    setSent(res.value);
    onSent?.(res.value);
  };

  if (sent) {
    const canOpen = canViewCare(user, sent, careCtx()) && mode === 'staff';
    return (
      <CCard data-request-sent>
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F8E0] text-[#3F5D0A]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[18px] font-bold text-[#1B2A4E]">Request sent</h2>
        <p className="mt-1 text-[14px] text-[#5C636B]">{sent.privacy === 'anonymous' ? 'A pastor will pray for this. Nobody knows who sent it.' : sent.wantsContact ? 'A pastor will be in touch.' : 'A pastor will pray for this.'}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {canOpen && (
            <Link to={`/care/prayer/request/${sent.ref}`} className="inline-flex h-11 items-center rounded-[12px] bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373]">
              Open request
            </Link>
          )}
          <button type="button" onClick={reset} className="inline-flex h-11 items-center rounded-[12px] border border-[#DDE0E6] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]">
            Send another
          </button>
        </div>
      </CCard>
    );
  }

  const step = (n: number, title: string) => (
    <h2 className="mb-4 flex items-center gap-2.5 text-[15px] font-bold text-[#1B2A4E]">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8ECF5] text-[12.5px]">{n}</span>
      {title}
    </h2>
  );

  return (
    <form onSubmit={submit} className="space-y-6" data-request-form noValidate>
      <CCard>
        {step(1, 'Who is it for?')}
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Who is it for">
          {(mode === 'member' ? (['me', 'anonymous'] as const) : (['person', 'anonymous'] as const)).map((w) => (
            <button key={w} type="button" role="radio" aria-checked={who === w} onClick={() => setWho(w)} className={chip(who === w)} data-who={w}>
              {w === 'me' ? 'Me' : w === 'person' ? 'Someone by name' : 'Anonymous'}
            </button>
          ))}
        </div>
        {who === 'person' && (
          <div className="mt-4">
            <label htmlFor="pr-who" className="text-[13px] font-bold text-[#1B2A4E]">Name</label>
            <input
              id="pr-who"
              value={person ? person.name : search}
              onChange={(e) => {
                setPerson(null);
                setSearch(e.target.value);
              }}
              placeholder="Search people, or type a new name"
              autoComplete="off"
              className="mt-1.5 h-11 w-full rounded-[12px] border border-[#DDE0E6] px-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
            />
            {!person && matches.length > 0 && (
              <ul className="mt-2 divide-y divide-[#EEF0F4] rounded-[12px] border border-[#DDE0E6]" aria-label="Matching people">
                {matches.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setPerson({ id: p.id, name: p.fullName })} className="flex min-h-[44px] w-full items-center px-3 text-left text-[14px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">
                      {p.fullName}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <p className="mt-4 text-[13px] text-[#5C636B]" data-who-note>
          {anonymous ? 'We cannot follow up because we will not know who you are.' : 'Your name helps us follow up with you.'}
        </p>
      </CCard>

      <CCard>
        {step(2, 'What is it about?')}
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
          {PRAYER_CATEGORIES.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={category === c} onClick={() => setCategory(c)} className={chip(category === c)} data-category={c}>
              {c}
            </button>
          ))}
        </div>
        <label htmlFor="pr-text" className="mt-4 block text-[13px] font-bold text-[#1B2A4E]">Request</label>
        <textarea id="pr-text" rows={3} maxLength={MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} placeholder="A few words are enough." className="mt-1.5 w-full rounded-[12px] border border-[#DDE0E6] px-3 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        <p className="mt-1 text-right text-[12px] text-[#8A919A]">{text.length}/{MAX_TEXT}</p>
      </CCard>

      <CCard>
          {step(3, 'Who may see it?')}
          <div className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-2 xl:grid-cols-4'}`} role="radiogroup" aria-label="Who may see it">
            {(['team', 'pastors', 'private', 'anonymous'] as const).map((l) => {
              const Icon = LEVEL_ICON[l];
              const on = anonymous ? l === 'anonymous' : level === l;
              const choose = () => {
                if (l === 'anonymous') return setWho('anonymous');
                setLevel(l);
                if (anonymous) setWho(mode === 'member' ? 'me' : 'person');
              };
              return (
                <button key={l} type="button" role="radio" aria-checked={on} onClick={choose} data-level={l} className={`flex min-h-[88px] flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${on ? 'border-[#A6CE39] bg-[#F1F8E0]' : 'border-[#DDE0E6] bg-white hover:bg-[#F7F8FB]'}`}>
                  <span className="flex items-center gap-2 text-[14px] font-bold text-[#1B2A4E]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {PRIVACY_LABEL[l]}
                  </span>
                  <span className="text-[12.5px] text-[#5C636B]">{PRIVACY_LINE[l]}</span>
                </button>
              );
            })}
          </div>
          {!anonymous && level === 'private' && (
            <div className="mt-4">
              <label htmlFor="pr-pastor" className="text-[13px] font-bold text-[#1B2A4E]">Which pastor?</label>
              <select id="pr-pastor" value={sentTo} onChange={(e) => setSentTo(e.target.value)} className="mt-1.5 h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]">
                <option value="">Choose a pastor</option>
                {pastors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
      </CCard>

      {!anonymous && (
        <CCard>
          {step(4, mode === 'member' ? 'Would you like a pastor to contact you?' : 'Would they like contact?')}
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Contact">
            {([true, false] as const).map((v) => (
              <button key={String(v)} type="button" role="radio" aria-checked={contact === v} onClick={() => setContact(v)} className={chip(contact === v)} data-contact={v ? 'yes' : 'no'}>
                {v ? 'Yes' : 'No'}
              </button>
            ))}
          </div>
          {contact && (
            <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="How">
              {(['Call', 'SMS', 'WhatsApp', 'Visit'] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={contactBy === c} onClick={() => setContactBy(c)} className={chip(contactBy === c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
        </CCard>
      )}

      {error && (
        <p role="alert" className="text-[13.5px] font-bold text-[#1B2A4E]">
          {error}
        </p>
      )}
      <button type="submit" className="inline-flex h-12 w-full items-center justify-center rounded-[14px] bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] sm:w-auto sm:px-10" data-send-request>
        Send request
      </button>
    </form>
  );
}
