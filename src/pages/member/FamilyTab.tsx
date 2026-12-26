import { EmptyState, Illustration } from '../../components/pwa';
import { FormEvent, useState } from 'react';
import { Baby, Phone, UserMinus, UserPlus } from 'lucide-react';
import { useMemberAccount } from '../../member/useMemberApp';
import { RELATIONS, householdOf, visibleAbout } from '../../member/family';
import { answerFamily, askFamily, useRecords } from '../../member/records';
import { accountOf } from '../../member/accounts';
import { showPhone } from '../../member/signin';
import { ErrorText, Note, Primary, Secondary, card, field, label } from '../../components/member/memberUi';

/** M3. Household names, relationship and basic contact. Parents also see their children's details. */
export function FamilyTab() {
  const a = useMemberAccount();
  const rec = useRecords();
  const h = householdOf(a.userId);
  const [mode, setMode] = useState<'add' | 'remove' | null>(null);
  const [person, setPerson] = useState('');
  const [relation, setRelation] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const mine = rec.family.filter((f) => f.userId === a.userId);
  const toAnswer = rec.family.filter((f) => f.needsAgreeFrom === a.userId && f.status === 'Waiting for agreement');
  const otherAdult = h?.otherAdults.find((p) => p.userId)?.userId;
  const canAsk = a.kind === 'member';

  const send = (e: FormEvent) => {
    e.preventDefault();
    const why = askFamily(a.userId, mode!, person, mode === 'add' ? relation : h?.others.find((p) => p.name === person)?.relation ?? '', otherAdult);
    if (why) return setError(why);
    setNote(otherAdult ? `Sent to ${accountOf(otherAdult)?.firstName} to agree first. Then the church office will check it.` : 'Sent to the church office.');
    setMode(null);
    setPerson('');
    setRelation('');
    setError('');
  };

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-family>
      {note && <Note>{note}</Note>}
      {toAnswer.map((f) => (
        <section key={f.id} className={`${card} space-y-3 border-p-blue p-4`} data-family-agree={f.id}>
          <p className="text-p-body text-p-navy">
            <strong>{accountOf(f.userId)?.firstName}</strong> asked to {f.kind === 'add' ? 'add' : 'remove'} <strong>{f.person}</strong>{f.relation ? ` (${f.relation.toLowerCase()})` : ''} {f.kind === 'add' ? 'to' : 'from'} your household. Do you agree?
          </p>
          <Primary onClick={() => { answerFamily(f.id, a.userId, true); setNote('Thank you. The church office will check it.'); }} data-family-yes>I agree</Primary>
          <Secondary onClick={() => { answerFamily(f.id, a.userId, false); setNote('You said no. Nothing changes.'); }} data-family-no>I do not agree</Secondary>
        </section>
      ))}

      {!h ? (
        <div data-empty><EmptyState art="family" title="No household on your record yet" detail="Ask to add someone below." /></div>
      ) : (
        <section className={`${card} overflow-hidden`} aria-label={h.name}>
          <div className="flex items-end justify-between gap-3 bg-p-soft-purple px-4 pt-4">
            <h2 className="pb-4 text-p-title font-bold text-p-navy">{h.name}</h2>
            <Illustration name="family" large className="h-[84px] w-auto max-w-[40%]" />
          </div>
          <ul className="divide-y divide-p-line px-4">
            {h.others.map((p) => {
              const see = visibleAbout(h.me, p, h.isParent);
              return (
                <li key={p.name} className="py-3" data-family-person={p.name}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-p-soft-blue text-p-body font-bold text-p-navy" aria-hidden="true">{p.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                    <div className="min-w-0">
                      <p className="text-p-lead font-semibold text-p-navy">{p.name}</p>
                      <p className="text-p-label font-medium text-p-quiet">{p.relation}{p.age !== undefined ? ` · ${p.age} years` : ''}</p>
                    </div>
                  </div>
                  {see.includes('contact') && p.phone && !p.child && (
                    <a href={`tel:${p.phone}`} className="mt-1 inline-flex min-h-11 items-center gap-2 text-p-body font-bold text-p-blue"><Phone className="h-4 w-4" aria-hidden="true" />{showPhone(p.phone)}</a>
                  )}
                  {see.includes('child') && p.child && (
                    <dl className="mt-3 space-y-1 rounded-p-ctl bg-p-soft-lemon p-3 text-p-body" data-child-details>
                      <div><dt className="inline text-p-quiet">Class: </dt><dd className="inline font-semibold text-p-navy">{p.child.className}</dd></div>
                      <div><dt className="inline text-p-quiet">Last check in: </dt><dd className="inline font-semibold text-p-navy">{p.child.lastCheckIn}</dd></div>
                      <div><dt className="inline text-p-quiet">Pickup people: </dt><dd className="inline font-semibold text-p-navy">{p.child.pickup.join(', ')}</dd></div>
                      {p.child.allergies && <div><dt className="inline text-p-quiet">Allergies: </dt><dd className="inline font-semibold text-p-navy">{p.child.allergies}</dd></div>}
                    </dl>
                  )}
                </li>
              );
            })}
            {!h.others.length && <li className="py-3 text-p-body text-p-quiet">Only you are on this household.</li>}
          </ul>
          {h.isParent && <p className="flex items-center gap-2 border-t border-p-line px-4 py-3 text-p-label text-p-quiet"><Baby className="h-4 w-4" aria-hidden="true" />To change pickup people, speak to the children’s church desk.</p>}
        </section>
      )}

      {canAsk && !mode && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Secondary onClick={() => setMode('add')} data-family-add><UserPlus className="h-5 w-5" aria-hidden="true" />Ask to add someone</Secondary>
          {!!h?.others.length && <Secondary onClick={() => setMode('remove')} data-family-remove><UserMinus className="h-5 w-5" aria-hidden="true" />Ask to remove someone</Secondary>}
        </div>
      )}
      {mode && (
        <form onSubmit={send} className={`${card} space-y-3 p-4`} noValidate data-family-form>
          {mode === 'add' ? (
            <>
              <div>
                <label htmlFor="fam-name" className={label}>Full name</label>
                <input id="fam-name" value={person} onChange={(e) => setPerson(e.target.value)} className={field} />
              </div>
              <div>
                <label htmlFor="fam-rel" className={label}>How are they related to you?</label>
                <select id="fam-rel" value={relation} onChange={(e) => setRelation(e.target.value)} className={field}>
                  <option value="">Choose</option>
                  {RELATIONS.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="fam-who" className={label}>Who should be removed?</label>
              <select id="fam-who" value={person} onChange={(e) => setPerson(e.target.value)} className={field}>
                <option value="">Choose</option>
                {h?.others.map((p) => <option key={p.name}>{p.name}</option>)}
              </select>
            </div>
          )}
          {otherAdult && <p className="text-p-body text-p-quiet">{accountOf(otherAdult)?.firstName} will be asked to agree first.</p>}
          <ErrorText>{error}</ErrorText>
          <Primary type="submit" data-family-send>Send</Primary>
          <Secondary onClick={() => setMode(null)}>Cancel</Secondary>
        </form>
      )}

      {mine.length > 0 && (
        <section className={`${card} p-4`} aria-label="My requests">
          <h2 className="text-p-lead font-bold text-p-navy">My requests</h2>
          <ul className="mt-1 divide-y divide-p-line">
            {mine.map((f) => (
              <li key={f.id} className="py-2.5" data-family-request={f.status}>
                <p className="text-p-body font-semibold text-p-navy">{f.kind === 'add' ? 'Add' : 'Remove'} {f.person}</p>
                <p className="text-p-body text-p-quiet">{f.status}{f.reason ? `. ${f.reason}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
