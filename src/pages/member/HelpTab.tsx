import { EmptyState } from '../../components/pwa';
import { FormEvent, useState } from 'react';
import { Bell, CalendarCheck, ChevronDown, Download, HeartHandshake, KeyRound, MapPin, Phone, ScanLine, Search, Smartphone, UserCheck } from 'lucide-react';
import { getBranch } from '../../settings/branches';
import { useMemberAccount } from '../../member/useMemberApp';
import { getMember, setMember } from '../../member/session';
import { ErrorText, Note, Primary, card, field, label } from '../../components/member/memberUi';

type Guide = { id: string; title: string; words: string; steps: [typeof Bell, string][] };

/** Short guides with picture steps. Plain words, three or four steps each. */
const GUIDES: Guide[] = [
  { id: 'checkin', title: 'Check in at church', words: 'check in attendance qr scan service', steps: [[Smartphone, 'Open the app.'], [ScanLine, 'Tap Check in at the bottom.'], [UserCheck, 'Choose the service and tap Check in.']] },
  { id: 'duty', title: 'Confirm a duty', words: 'duty serve roster confirm decline swap', steps: [[CalendarCheck, 'Tap Services, then My duties.'], [UserCheck, 'Tap Confirm, or Decline if you cannot come.'], [CalendarCheck, 'Away? Add your days away so you are not put on.']] },
  { id: 'prayer', title: 'Ask for prayer', words: 'prayer request pastor anonymous', steps: [[HeartHandshake, 'On Home, tap Prayer.'], [UserCheck, 'Write your request and choose who may see it.'], [HeartHandshake, 'Tap Send.']] },
  { id: 'install', title: 'Put the app on your home screen', words: 'install home screen app icon iphone android', steps: [[Smartphone, 'Tap Me, then Install app.'], [Download, 'Follow the steps for your phone.'], [Smartphone, 'Open Gracefields from your home screen.']] },
  { id: 'notifications', title: 'Choose your messages', words: 'notifications sms whatsapp email quiet hours messages', steps: [[Bell, 'Tap Me, then Notifications.'], [Bell, 'Turn each kind of message on or off.'], [Bell, 'Set quiet hours if you like.']] },
  { id: 'pin', title: 'Forgot your PIN', words: 'pin forgot sign in code phone new', steps: [[KeyRound, 'On the PIN screen, tap Forgot PIN.'], [Smartphone, 'Enter the code we send by SMS.'], [KeyRound, 'Answer one check, then make a new PIN.']] },
];

/** Help: search, short guides, contact my branch, report a problem. */
export function HelpTab() {
  const a = useMemberAccount();
  const branch = getBranch(a.branchId);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = GUIDES.filter((g) => words.every((w) => `${g.title} ${g.words}`.toLowerCase().includes(w)));

  const report = (e: FormEvent) => {
    e.preventDefault();
    if (problem.trim().length < 5) return setError('Tell us a little about what went wrong.');
    // SERVER: goes to the church office with the app version and phone type, never the person's private data.
    setMember({ officeQueue: [...getMember().officeQueue, { kind: 'problem', name: a.fullName, phone: a.phone, at: new Date().toISOString(), note: problem.trim().slice(0, 300) }] });
    setProblem('');
    setError('');
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-help>
      <div className="relative">
        <label htmlFor="help-q" className="sr-only">Search help</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
        <input id="help-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help" className={`${field} pl-12`} />
      </div>

      {/* One grouped card, not a stack of matching boxes (Part 10). */}
      {shown.length > 0 && <ul className={`${card} divide-y divide-p-line`} aria-label="Guides">
        {shown.map((g) => (
          <li key={g.id}>
            <button type="button" onClick={() => setOpen(open === g.id ? null : g.id)} aria-expanded={open === g.id} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left text-p-lead font-bold text-p-navy" data-help-guide={g.id}>
              {g.title}
              <ChevronDown className={`h-5 w-5 shrink-0 text-p-quiet transition-transform ${open === g.id ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {open === g.id && (
              <ol className="space-y-3 px-4 pb-4">
                {g.steps.map(([Icon, text], i) => (
                  <li key={i} className="flex items-center gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-blue"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                    <span className="text-p-body text-p-navy">{i + 1}. {text}</span>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ul>}
      {!shown.length && <div data-empty><EmptyState art="chat" title="Nothing found" detail="Try other words, or contact your branch below." /></div>}

      <section className={`${card} space-y-2 p-4`} aria-label="Contact my branch" data-help-contact>
        <h2 className="text-p-lead font-bold text-p-navy">Contact {branch.name}</h2>
        <a href={`tel:${branch.phone.replace(/\s/g, '')}`} className="flex min-h-12 items-center gap-3 text-p-body font-bold text-p-blue"><Phone className="h-5 w-5" aria-hidden="true" />{branch.phone}</a>
        <p className="flex items-start gap-3 text-p-body text-p-text"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-p-blue" aria-hidden="true" />{branch.address}</p>
      </section>

      <section className={`${card} p-4`} aria-label="Report a problem">
        <h2 className="text-p-lead font-bold text-p-navy">Report a problem</h2>
        {sent ? (
          <div className="mt-2"><Note>Thank you. The church office will look at it.</Note></div>
        ) : (
          <form onSubmit={report} className="mt-2 space-y-3" noValidate>
            <div>
              <label htmlFor="help-problem" className={label}>What went wrong?</label>
              <textarea id="help-problem" rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} className={`${field} py-3`} />
            </div>
            <ErrorText>{error}</ErrorText>
            <Primary type="submit" data-help-report>Send</Primary>
          </form>
        )}
      </section>
    </div>
  );
}
