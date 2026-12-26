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
    <div className="space-y-4" data-member-family>
      {note && <Note>{note}</Note>}
      {toAnswer.map((f) => (
        <section key={f.id} className={`${card} space-y-3 border-[#2B4373] p-4`} data-family-agree={f.id}>
          <p className="text-[16px] text-[#1B2A4E]">
            <strong>{accountOf(f.userId)?.firstName}</strong> asked to {f.kind === 'add' ? 'add' : 'remove'} <strong>{f.person}</strong>{f.relation ? ` (${f.relation.toLowerCase()})` : ''} {f.kind === 'add' ? 'to' : 'from'} your household. Do you agree?
          </p>
          <Primary onClick={() => { answerFamily(f.id, a.userId, true); setNote('Thank you. The church office will check it.'); }} data-family-yes>I agree</Primary>
          <Secondary onClick={() => { answerFamily(f.id, a.userId, false); setNote('You said no. Nothing changes.'); }} data-family-no>I do not agree</Secondary>
        </section>
      ))}

      {!h ? (
        <p className={`${card} p-5 text-[16px] text-[#5C636B]`} data-empty>No household on your record yet. Ask to add someone below.</p>
      ) : (
        <section className={`${card} p-4`} aria-label={h.name}>
          <h2 className="text-[18px] font-bold text-[#1B2A4E]">{h.name}</h2>
          <ul className="mt-1 divide-y divide-[#E3E7EE]">
            {h.others.map((p) => {
              const see = visibleAbout(h.me, p, h.isParent);
              return (
                <li key={p.name} className="py-3" data-family-person={p.name}>
                  <p className="text-[17px] font-bold text-[#1B2A4E]">{p.name}</p>
                  <p className="text-[15px] text-[#5C636B]">{p.relation}{p.age !== undefined ? ` · ${p.age} years` : ''}</p>
                  {see.includes('contact') && p.phone && !p.child && (
                    <a href={`tel:${p.phone}`} className="mt-1 inline-flex min-h-[44px] items-center gap-2 text-[16px] font-bold text-[#2B4373]"><Phone className="h-4 w-4" aria-hidden="true" />{showPhone(p.phone)}</a>
                  )}
                  {see.includes('child') && p.child && (
                    <dl className="mt-2 space-y-1 rounded-[12px] bg-[#F4F6FA] p-3 text-[15px]" data-child-details>
                      <div><dt className="inline text-[#5C636B]">Class: </dt><dd className="inline font-semibold text-[#1B2A4E]">{p.child.className}</dd></div>
                      <div><dt className="inline text-[#5C636B]">Last check in: </dt><dd className="inline font-semibold text-[#1B2A4E]">{p.child.lastCheckIn}</dd></div>
                      <div><dt className="inline text-[#5C636B]">Pickup people: </dt><dd className="inline font-semibold text-[#1B2A4E]">{p.child.pickup.join(', ')}</dd></div>
                      {p.child.allergies && <div><dt className="inline text-[#5C636B]">Allergies: </dt><dd className="inline font-semibold text-[#1B2A4E]">{p.child.allergies}</dd></div>}
                    </dl>
                  )}
                </li>
              );
            })}
            {!h.others.length && <li className="py-3 text-[16px] text-[#5C636B]">Only you are on this household.</li>}
          </ul>
          {h.isParent && <p className="mt-2 flex items-center gap-2 text-[15px] text-[#5C636B]"><Baby className="h-4 w-4" aria-hidden="true" />To change pickup people, speak to the children’s church desk.</p>}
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
          {otherAdult && <p className="text-[15px] text-[#5C636B]">{accountOf(otherAdult)?.firstName} will be asked to agree first.</p>}
          <ErrorText>{error}</ErrorText>
          <Primary type="submit" data-family-send>Send</Primary>
          <Secondary onClick={() => setMode(null)}>Cancel</Secondary>
        </form>
      )}

      {mine.length > 0 && (
        <section className={`${card} p-4`} aria-label="My requests">
          <h2 className="text-[18px] font-bold text-[#1B2A4E]">My requests</h2>
          <ul className="mt-1 divide-y divide-[#E3E7EE]">
            {mine.map((f) => (
              <li key={f.id} className="py-2.5" data-family-request={f.status}>
                <p className="text-[16px] font-semibold text-[#1B2A4E]">{f.kind === 'add' ? 'Add' : 'Remove'} {f.person}</p>
                <p className="text-[15px] text-[#5C636B]">{f.status}{f.reason ? `. ${f.reason}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
