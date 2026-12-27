import { ChangeEvent, FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, ChevronRight, Clock, Phone } from 'lucide-react';
import { useMemberAccount } from '../../member/useMemberApp';
import { APPROVAL_FIELDS, ApprovalField, DirectPatch, askChange, finishList, profileOf, saveDirect, useRecords } from '../../member/records';
import { showPhone } from '../../member/signin';
import { BRANCH_REGISTRY } from '../../settings/branches';
import { useSettingValue } from '../../settings/useProcessRules';
import { ErrorText, Note, Primary, Secondary, TextButton, card, field, label } from '../../components/member/memberUi';

const MARITAL = ['Single', 'Married', 'Widowed', 'Divorced', 'Separated'];
const BAPTISM = ['Not yet', 'Baptised', 'Baptised in another church'];

/** Shrinks a photo on the phone before it is sent, so it costs little data. */
export function compressPhoto(file: File, size = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, size / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => reject(new Error('not an image'));
    img.src = URL.createObjectURL(file);
  });
}

export const fmtDob = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : iso);

/** M2. Some details change at once; name, date of birth, marital status, baptism and branch need approval. */
export function ProfileTab() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const rec = useRecords();
  const p = profileOf(a.userId);
  // Settings > Member portal > Edit own contact details. Off: details show, and the office makes changes.
  const canEdit = useSettingValue<boolean>('portal.editContact', a.branchId);
  const mine = rec.changes.filter((c) => c.userId === a.userId);
  const todo = finishList(p);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DirectPatch>({});
  const [asking, setAsking] = useState<ApprovalField | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const startEdit = () => {
    setDraft({ whatsapp: p.whatsapp, email: p.email, occupation: p.occupation, emergencyName: p.emergencyName, emergencyPhone: p.emergencyPhone });
    setError('');
    setEditing(true);
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const why = saveDirect(a.userId, draft);
    if (why) return setError(why);
    setEditing(false);
    setError('');
    setNote('Saved.');
  };
  const pickPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      saveDirect(a.userId, { photo: await compressPhoto(f) });
      setNote('Photo saved.');
    } catch {
      setError('That file is not a photo. Choose a picture.');
    }
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    const why = askChange(a.userId, asking!, value);
    if (why) return setError(why);
    setAsking(null);
    setValue('');
    setError('');
    setNote('Sent to the church office. Your details stay as they are until it is approved.');
  };
  const startAsk = (f: ApprovalField) => {
    setAsking(f);
    setValue('');
    setError('');
  };

  const row = (k: string, v: string) => (
    <div key={k} className="py-2.5">
      <dt className="text-p-body text-p-quiet">{k}</dt>
      <dd className="break-words text-p-body font-semibold text-p-navy">{v || 'Not given'}</dd>
    </div>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-profile>
      {note && <Note>{note}</Note>}

      {todo.length > 0 && (
        <section className="rounded-p-card border border-p-line bg-p-soft-lemon p-4" aria-label="Finish your profile" data-finish-profile>
          <h2 className="text-p-lead font-bold text-p-navy">Finish your profile</h2>
          <ul className="mt-1">
            {todo.map((x) => (
              <li key={x.id}>
                {x.id === 'photo' ? (
                  <label htmlFor="profile-photo" className="flex min-h-12 cursor-pointer items-center justify-between text-p-body font-semibold text-p-navy underline underline-offset-4">{x.label}<ChevronRight className="h-5 w-5" aria-hidden="true" /></label>
                ) : (
                  <button type="button" onClick={startEdit} className="flex min-h-12 w-full items-center justify-between text-left text-p-body font-semibold text-p-navy underline underline-offset-4" data-finish-item={x.id}>{x.label}<ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`${card} p-4`} aria-label="Photo">
        <div className="flex items-center gap-4">
          {p.photo ? <img src={p.photo} alt="Your photo" className="h-20 w-20 rounded-full object-cover" data-profile-photo /> : <span className="flex h-20 w-20 items-center justify-center rounded-full bg-p-navy text-p-hero font-bold text-p-lemon">{a.initials}</span>}
          <label htmlFor="profile-photo" className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-p-line px-5 text-p-body font-bold text-p-navy">
            <Camera className="h-5 w-5" aria-hidden="true" />
            {p.photo ? 'Change photo' : 'Add photo'}
          </label>
          <input id="profile-photo" type="file" accept="image/*" onChange={(e) => void pickPhoto(e)} className="sr-only" />
        </div>
      </section>

      <section className={`${card} p-4`} aria-label="Contact and other details">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-p-lead font-bold text-p-navy">{canEdit ? 'You can change these' : 'Your details'}</h2>
          {canEdit && !editing && <TextButton onClick={startEdit} data-profile-edit>Edit</TextButton>}
        </div>
        {!canEdit && <p className="mt-1 text-p-body text-p-quiet" data-profile-locked>To change these, speak to your branch office.</p>}
        {canEdit && editing ? (
          <form onSubmit={save} className="mt-2 space-y-3" noValidate data-profile-form>
            {(
              [
                ['whatsapp', 'WhatsApp number', 'tel'],
                ['email', 'Email', 'email'],
                ['occupation', 'Occupation', 'text'],
                ['emergencyName', 'Emergency contact name', 'text'],
                ['emergencyPhone', 'Emergency contact phone', 'tel'],
              ] as const
            ).map(([k, l, type]) => (
              <div key={k}>
                <label htmlFor={`pf-${k}`} className={label}>{l}</label>
                <input id={`pf-${k}`} type={type} inputMode={type === 'tel' ? 'tel' : undefined} value={draft[k] ?? ''} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} className={field} />
              </div>
            ))}
            <ErrorText>{error}</ErrorText>
            <Primary type="submit" data-profile-save>Save</Primary>
            <Secondary onClick={() => setEditing(false)}>Cancel</Secondary>
          </form>
        ) : (
          <dl className="divide-y divide-p-line">
            {row('WhatsApp', p.whatsapp ? showPhone(p.whatsapp) : '')}
            {row('Email', p.email)}
            {row('Occupation', p.occupation)}
            {row('Emergency contact', p.emergencyName ? `${p.emergencyName}${p.emergencyPhone ? ` · ${showPhone(p.emergencyPhone)}` : ''}` : '')}
          </dl>
        )}
        <button type="button" onClick={() => navigate('/mobile/member?tab=preferences')} className="mt-1 flex min-h-12 w-full items-center justify-between text-left text-p-body font-bold text-p-blue">
          Message choices <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </section>

      <section className={`${card} p-4`} aria-label="Phone number">
        <h2 className="text-p-lead font-bold text-p-navy">Phone number</h2>
        <p className="mt-1 flex items-center gap-2 text-p-body font-semibold text-p-navy"><Phone className="h-4 w-4 text-p-blue" aria-hidden="true" />{showPhone(a.phone)}</p>
        <TextButton className="-ml-3" onClick={() => navigate('/mobile/member?tab=security&do=phone')} data-profile-phone>Change phone number</TextButton>
      </section>

      <section className={`${card} p-4`} aria-label="Needs approval" data-approval-fields>
        <h2 className="text-p-lead font-bold text-p-navy">The church office checks these</h2>
        <p className="text-p-body text-p-quiet">Ask for a change. Your details stay the same until it is approved.</p>
        <dl className="mt-1 divide-y divide-p-line">
          {APPROVAL_FIELDS.map((f) => {
            const waiting = mine.find((c) => c.field === f.id && c.status === 'Sent');
            return (
              <div key={f.id} className="py-2.5" data-approval-field={f.id}>
                <dt className="text-p-body text-p-quiet">{f.label}</dt>
                <dd className="flex flex-wrap items-center justify-between gap-2">
                  <span className="break-words text-p-body font-semibold text-p-navy">{f.id === 'dob' ? fmtDob(p.dob) : p[f.id]}</span>
                  {waiting ? (
                    <span className="inline-flex items-center gap-1 text-p-body font-semibold text-p-wait"><Clock className="h-4 w-4" aria-hidden="true" />Change sent</span>
                  ) : asking !== f.id && (
                    <TextButton onClick={() => startAsk(f.id)} data-ask-change={f.id}>Ask to change</TextButton>
                  )}
                </dd>
                {asking === f.id && (
                  <form onSubmit={send} className="mt-2 space-y-3" noValidate data-change-form>
                    <label htmlFor="chg-value" className={label}>New {f.label.toLowerCase()}</label>
                    {f.id === 'dob' ? (
                      <input id="chg-value" type="date" value={value} onChange={(e) => setValue(e.target.value)} className={field} />
                    ) : f.id === 'fullName' ? (
                      <input id="chg-value" value={value} onChange={(e) => setValue(e.target.value)} className={field} autoComplete="name" />
                    ) : (
                      <select id="chg-value" value={value} onChange={(e) => setValue(e.target.value)} className={field}>
                        <option value="">Choose</option>
                        {(f.id === 'marital' ? MARITAL : f.id === 'baptised' ? BAPTISM : BRANCH_REGISTRY.filter((b) => b.status === 'Active').map((b) => b.name)).map((o) => <option key={o}>{o}</option>)}
                      </select>
                    )}
                    <ErrorText>{error}</ErrorText>
                    <Primary type="submit" data-change-send>Send</Primary>
                    <Secondary onClick={() => setAsking(null)}>Cancel</Secondary>
                  </form>
                )}
              </div>
            );
          })}
        </dl>
      </section>

      {mine.length > 0 && (
        <section className={`${card} p-4`} aria-label="My requests" data-change-requests>
          <h2 className="text-p-lead font-bold text-p-navy">My requests</h2>
          <ul className="mt-1 divide-y divide-p-line">
            {mine.map((c) => (
              <li key={c.id} className="py-2.5" data-change-request={c.status}>
                <p className="flex flex-wrap items-center justify-between gap-2 text-p-body font-semibold text-p-navy">
                  {APPROVAL_FIELDS.find((f) => f.id === c.field)!.label}: {c.field === 'dob' ? fmtDob(c.to) : c.to}
                  <span className={`rounded-full px-3 py-0.5 text-p-label font-bold ${c.status === 'Approved' ? 'bg-p-soft-lemon text-p-ok' : c.status === 'Sent' ? 'bg-p-wait-soft text-p-wait' : 'bg-p-page text-p-quiet'}`}>{c.status}</span>
                </p>
                {c.reason && <p className="text-p-body text-p-quiet">Reason: {c.reason}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
