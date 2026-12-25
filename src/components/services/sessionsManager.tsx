import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ClipboardList, Clock, ExternalLink, Hash, MapPin, Pencil, Plus, QrCode, Search, Trash2, UserCheck, Users, Video, X } from 'lucide-react';
import { Modal } from '../ui';
import { FinanceDrawer, errorText, ghostButton, inputClass, labelClass, primaryButton } from '../finance/financeForm';
import { Initials } from './orderOfService';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useServices } from '../../context/ServicesContext';
import { useGroups } from '../../context/GroupsContext';
import { usePeople } from '../../context/PeopleContext';
import { UserRoleId } from '../../types';
import { AUDIENCES, AttendanceMethod, Audience, SVC_TODAY, ServiceClass, ServiceOccurrence, Session, SessionType, countsForAbsentee, fmtTime, toMin } from '../../data/servicesData';
import { useSettingValue } from '../../settings/useProcessRules';
import { useSettings } from '../../context/SettingsContext';
import { integrationOf } from '../../settings/system';

const SESSION_TYPES: SessionType[] = ['Main service', 'Bible study', 'Children church', 'Breakout', 'Workshop', 'Prayer', 'Meal', 'Other'];
const METHODS: AttendanceMethod[] = ['Roll call', 'Self check in', 'Usher desk', 'Headcount'];
const METHOD_ICON = { 'Roll call': ClipboardList, 'Self check in': QrCode, 'Usher desk': UserCheck, Headcount: Hash } as const;
/** Teachers and leaders take attendance alongside the admin team. */
const ATTENDANCE_ROLES: UserRoleId[] = ['admin', 'head-admin', 'pastor', 'leader', 'leadership', 'hod'];
const SESSION_ROLES: UserRoleId[] = ['admin', 'head-admin'];

export function SessionsManager({ service, onToast }: { service: ServiceOccurrence; onToast: (m: string) => void }) {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { removeSession } = useServices();
  const bibleStudyCounts = useSettingValue<boolean>('services.bibleStudyAbsent', service.branch);
  const [editing, setEditing] = useState<Session | 'new' | null>(null);
  const [classEdit, setClassEdit] = useState<{ session: Session; index: number | null } | null>(null);
  const [roll, setRoll] = useState<{ session: Session; cls: ServiceClass } | null>(null);
  const [count, setCount] = useState<Session | null>(null);
  const [qr, setQr] = useState<Session | null>(null);
  const [removing, setRemoving] = useState<Session | null>(null);

  const status = service.approval.status;
  const canManage = SESSION_ROLES.includes(roleId) && (status === 'Draft' || status === 'Returned' || status === 'Not needed');
  const canTake = ATTENDANCE_ROLES.includes(roleId);
  const open = service.date <= SVC_TODAY;
  const takeAttendance = (x: Session) => {
    if (x.method === 'Self check in') return setQr(x);
    if (x.method === 'Roll call' && !x.classes?.length && service.attendanceId) return navigate(`/attendance/services/${service.attendanceId}`);
    setCount(x);
  };

  return (
    <div className="space-y-4">
      {!canManage && SESSION_ROLES.includes(roleId) && status !== 'Not needed' && (
        <p className="rounded-[12px] bg-[#F2F4F8] px-4 py-3 text-[13px] font-semibold text-[#5C636B]">Sessions are locked while the schedule is {status === 'Approved' ? 'approved' : 'in review'}. Attendance can still be taken.</p>
      )}
      {service.sessions.map((x) => {
        const Icon = METHOD_ICON[x.method];
        const classTotal = x.classes?.reduce((n, c) => n + c.members.length, 0);
        return (
          <article key={x.id} className="rounded-[14px] border border-[#DDE0E6] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-[15px] font-bold text-[#1B2A4E]">{x.name}</h4>
                  <span className="rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11.5px] font-bold text-[#2B4373]">{x.type}</span>
                  <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5C636B]">{x.audience}</span>
                  {countsForAbsentee(x, bibleStudyCounts) && <span className="rounded-full bg-[#FDF1E1] px-2.5 py-0.5 text-[11.5px] font-bold text-[#945B12]">Counts for absentee</span>}
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#5C636B]">
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#2B4373]" />{fmtTime(x.start)} to {fmtTime(x.end)}</span>
                  <span className="inline-flex items-center gap-1">{x.online ? <Video className="h-3.5 w-3.5 text-[#2B4373]" /> : <MapPin className="h-3.5 w-3.5 text-[#2B4373]" />}{x.online ?? x.venue}</span>
                  <span className="inline-flex items-center gap-1"><Icon className="h-3.5 w-3.5 text-[#2B4373]" />{x.method}</span>
                  {x.capacity ? <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-[#2B4373]" />Capacity {x.capacity}</span> : null}
                </p>
                {!x.classes?.length && x.facilitators.length > 0 && <p className="mt-1 text-[12.5px] text-[#363F48]">Led by {x.facilitators.join(', ')}</p>}
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[22px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{x.present !== undefined ? x.present.toLocaleString() : '–'}</p>
                  <p className="text-[11.5px] font-semibold text-[#8A919A]">{x.present !== undefined ? 'present' : open ? 'not taken' : 'opens on the day'}</p>
                </div>
                {canManage && (
                  <>
                    <button type="button" onClick={() => setEditing(x)} aria-label={`Edit ${x.name}`} className="flex h-9 w-9 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F2F4F8]"><Pencil className="h-4 w-4" /></button>
                    {service.sessions.length > 1 && <button type="button" onClick={() => setRemoving(x)} aria-label={`Remove ${x.name}`} className="flex h-9 w-9 items-center justify-center rounded-full text-[#A42E27] hover:bg-[#FBE9E8]"><Trash2 className="h-4 w-4" /></button>}
                  </>
                )}
                {canTake && !x.classes?.length && (
                  <button type="button" disabled={!open} onClick={() => takeAttendance(x)} title={open ? undefined : 'Opens on the day'} className="h-10 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40">
                    Take attendance
                  </button>
                )}
              </div>
            </div>

            {(x.classes?.length || canManage) && (x.type === 'Bible study' || x.classes?.length) ? (
              <div className="mt-4 border-t border-[#EEF1F6] pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[12px] font-bold uppercase tracking-wide text-[#8A919A]">Classes · {x.classes?.length ?? 0}{classTotal ? ` · ${classTotal} on the lists` : ''}</p>
                  {canManage && <button type="button" onClick={() => setClassEdit({ session: x, index: null })} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Add class</button>}
                </div>
                <ul className="divide-y divide-[#EEF1F6]">
                  {x.classes?.map((c, i) => (
                    <li key={c.name} className="flex min-h-[56px] flex-wrap items-center gap-3 py-2">
                      <Initials name={c.teacher} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-[#1B2A4E]">{c.name}</p>
                        <p className="truncate text-[12px] text-[#5C636B]">{c.teacher} · {c.room} · {c.members.length} members{c.group ? ` · from ${c.group}` : ''}</p>
                      </div>
                      <span className="w-24 text-right text-[13px] font-bold tabular-nums text-[#1B2A4E]">{c.present !== undefined ? `${c.present} of ${c.members.length}` : '–'}</span>
                      {c.roll && <CheckCircle2 className="h-4 w-4 text-[#3BA776]" aria-label="Roll taken" />}
                      {canManage && <button type="button" onClick={() => setClassEdit({ session: x, index: i })} aria-label={`Edit ${c.name}`} className="flex h-9 w-9 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F2F4F8]"><Pencil className="h-4 w-4" /></button>}
                      {canTake && (
                        <button type="button" disabled={!open} onClick={() => setRoll({ session: x, cls: c })} title={open ? undefined : 'Opens on the day'} className="h-9 rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB] disabled:opacity-40">
                          {c.roll ? 'Edit roll' : 'Take roll'}
                        </button>
                      )}
                    </li>
                  ))}
                  {!x.classes?.length && <li className="py-3 text-[12.5px] text-[#5C636B]">No classes. Add one to split the session.</li>}
                </ul>
              </div>
            ) : null}
          </article>
        );
      })}
      {canManage && (
        <button type="button" onClick={() => setEditing('new')} className="inline-flex h-11 items-center gap-2 rounded-full border border-dashed border-[#C3CCD9] px-5 text-[13px] font-bold text-[#2B4373] hover:bg-[#F7F8FB]">
          <Plus className="h-4 w-4" />
          Add session
        </button>
      )}

      <SessionDrawer service={service} session={editing} onClose={() => setEditing(null)} onSaved={onToast} />
      <ClassDrawer service={service} target={classEdit} onClose={() => setClassEdit(null)} onSaved={onToast} />
      <RollCallModal service={service} target={roll} onClose={() => setRoll(null)} onSaved={onToast} />
      <CountModal service={service} session={count} onClose={() => setCount(null)} onSaved={onToast} />
      <QrModal service={service} session={qr} onClose={() => setQr(null)} onCount={(x) => { setQr(null); setCount(x); }} />
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name ?? ''}?`}
        description="Its order of service segments move to the main session."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRemoving(null)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={() => { const err = removeSession(service.id, removing!.id, role.personaName); onToast(err || `${removing!.name} removed`); setRemoving(null); }} className={primaryButton}>Remove</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">This cannot be undone from here.</p>
      </Modal>
    </div>
  );
}

/* ---------------- add / edit session ---------------- */

function SessionDrawer({ service, session, onClose, onSaved }: { service: ServiceOccurrence; session: Session | 'new' | null; onClose: () => void; onSaved: (m: string) => void }) {
  const { role } = useAuthRole();
  const { saveSession } = useServices();
  const bibleStudyCounts = useSettingValue<boolean>('services.bibleStudyAbsent', service.branch);
  const [d, setD] = useState<Session | null>(null);
  const [facilitators, setFacilitators] = useState('');
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  const zoomConnected = integrationOf(useSettings().state, 'zoom').connected;
  useEffect(() => {
    if (!session) return;
    const main = service.sessions.find((x) => x.type === 'Main service') ?? service.sessions[0];
    const base: Session =
      session === 'new'
        ? { id: `${service.id}-s${Date.now()}`, name: 'Children Church', type: 'Children church', start: main.start, end: main.end, venue: "Children's block", facilitators: [], method: 'Roll call', audience: 'A class', countsAbsentee: false }
        : session;
    setD(base);
    setFacilitators(base.facilitators.join(', '));
    setOnline(!!base.online);
    setError('');
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!session || !d) return null;
  const set = <K extends keyof Session>(k: K, v: Session[K]) => setD({ ...d, [k]: v });
  const save = () => {
    if (!d.name.trim()) return setError('Give the session a name');
    if (toMin(d.end) <= toMin(d.start)) return setError('The end must be after the start');
    if (online && !d.online?.trim()) return setError('Add the online link');
    const clash = service.sessions.find((x) => x.id !== d.id && x.venue === d.venue && !online && toMin(x.start) < toMin(d.end) && toMin(d.start) < toMin(x.end));
    if (clash && clash.type === d.type) return setError(`${clash.name} uses ${d.venue} at the same time`);
    saveSession(service.id, { ...d, name: d.name.trim(), online: online ? d.online : undefined, venue: online ? 'Online' : d.venue, facilitators: d.classes?.length ? d.classes.map((c) => c.teacher) : facilitators.split(',').map((x) => x.trim()).filter(Boolean) }, role.personaName);
    onSaved(session === 'new' ? `${d.name} added` : `${d.name} saved`);
    onClose();
  };
  return (
    <FinanceDrawer open onClose={onClose} title={session === 'new' ? 'Add session' : `Edit ${session.name}`} subtitle="Each session keeps its own attendance" footer={<><button type="button" onClick={onClose} className={ghostButton}>Cancel</button><button type="button" onClick={save} className={primaryButton}>Save session</button></>}>
      <div>
        <label htmlFor="ss-name" className={labelClass}>Name</label>
        <input id="ss-name" value={d.name} onChange={(e) => set('name', e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="ss-type" className={labelClass}>Type</label>
          <select id="ss-type" value={d.type} onChange={(e) => set('type', e.target.value as SessionType)} className={inputClass}>{SESSION_TYPES.map((x) => <option key={x}>{x}</option>)}</select>
        </div>
        <div>
          <label htmlFor="ss-aud" className={labelClass}>Audience</label>
          <select id="ss-aud" value={d.audience} onChange={(e) => set('audience', e.target.value as Audience)} className={inputClass}>{AUDIENCES.map((x) => <option key={x}>{x}</option>)}</select>
        </div>
        <div>
          <label htmlFor="ss-start" className={labelClass}>Start</label>
          <input id="ss-start" type="time" value={d.start} onChange={(e) => set('start', e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="ss-end" className={labelClass}>End</label>
          <input id="ss-end" type="time" value={d.end} onChange={(e) => set('end', e.target.value)} className={inputClass} />
        </div>
      </div>
      <div>
        <p className={labelClass}>Where</p>
        <div className="mb-2 flex gap-2">
          {[false, true].map((o) => (
            <button key={String(o)} type="button" aria-pressed={online === o} onClick={() => setOnline(o)} className={`h-10 rounded-full px-4 text-[13px] font-bold ${online === o ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#DDE0E6]'}`}>{o ? 'Online' : 'Venue or room'}</button>
          ))}
        </div>
        {online ? (
          <>
            <input aria-label="Online link" value={d.online ?? ''} onChange={(e) => set('online', e.target.value)} placeholder="Zoom link" className={inputClass} />
            <p className="text-[12px] text-[#5C636B]">{zoomConnected ? 'Zoom is connected. Paste the meeting link, or leave the host to create one.' : 'Zoom is not connected, so no meeting can be created here. Paste a link from another account.'}</p>
          </>
        ) : (
          <input aria-label="Venue or room" value={d.venue} onChange={(e) => set('venue', e.target.value)} className={inputClass} />
        )}
      </div>
      {!d.classes?.length && (
        <div>
          <label htmlFor="ss-fac" className={labelClass}>Facilitators <span className="font-medium text-[#8A919A]">(comma separated)</span></label>
          <input id="ss-fac" value={facilitators} onChange={(e) => setFacilitators(e.target.value)} className={inputClass} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="ss-method" className={labelClass}>Attendance</label>
          <select id="ss-method" value={d.method} onChange={(e) => set('method', e.target.value as AttendanceMethod)} className={inputClass}>{METHODS.map((x) => <option key={x}>{x}</option>)}</select>
        </div>
        <div>
          <label htmlFor="ss-cap" className={labelClass}>Capacity</label>
          <input id="ss-cap" type="number" min={0} value={d.capacity ?? ''} onChange={(e) => set('capacity', Number(e.target.value) || undefined)} placeholder="No limit" className={inputClass} />
        </div>
      </div>
      <label className="flex items-center justify-between gap-4 rounded-[14px] border border-[#DDE0E6] p-4">
        <span>
          <span className="block text-[13px] font-bold text-[#1B2A4E]">Counts towards absentee rules</span>
          <span className="block text-[12.5px] text-[#5C636B]">{`Bible study is ${bibleStudyCounts ? 'on' : 'off'} by default (Settings > Services), so missing it alone ${bibleStudyCounts ? 'flags' : 'does not flag'} someone.`}</span>
        </span>
        <input type="checkbox" checked={countsForAbsentee(d, bibleStudyCounts)} onChange={(e) => set('countsAbsentee', e.target.checked)} className="h-5 w-5 accent-[#A6CE39]" />
      </label>
      {errorText(error)}
    </FinanceDrawer>
  );
}

/* ---------------- classes ---------------- */

function ClassDrawer({ service, target, onClose, onSaved }: { service: ServiceOccurrence; target: { session: Session; index: number | null } | null; onClose: () => void; onSaved: (m: string) => void }) {
  const { role } = useAuthRole();
  const { saveClass, removeClass } = useServices();
  const { groups } = useGroups();
  const { people } = usePeople();
  const [c, setC] = useState<ServiceClass | null>(null);
  const [source, setSource] = useState<'group' | 'manual'>('manual');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!target) return;
    const existing = target.index !== null ? target.session.classes?.[target.index] : undefined;
    setC(existing ? { ...existing, members: [...existing.members] } : { name: '', teacher: '', room: '', members: [] });
    setSource(existing?.group ? 'group' : 'manual');
    setQuery('');
    setError('');
  }, [target]);
  if (!target || !c) return null;
  const q = query.trim().toLowerCase();
  const matches = q.length < 2 ? [] : people.filter((p) => p.fullName.toLowerCase().includes(q) && !c.members.includes(p.fullName)).slice(0, 6);
  const pickGroup = (name: string) => {
    const g = groups.find((x) => x.name === name);
    setC({ ...c, group: name || undefined, members: g ? g.members.map((m) => m.name) : [] });
  };
  const save = () => {
    if (!c.name.trim() || !c.teacher.trim()) return setError('Add the class name and teacher');
    if (target.session.classes?.some((x, i) => i !== target.index && x.name.toLowerCase() === c.name.trim().toLowerCase())) return setError('Another class has this name');
    saveClass(service.id, target.session.id, { ...c, name: c.name.trim() }, target.index, role.personaName);
    onSaved(`${c.name} saved · ${c.members.length} members`);
    onClose();
  };
  return (
    <FinanceDrawer
      open
      onClose={onClose}
      title={target.index === null ? 'Add class' : `Edit ${c.name}`}
      subtitle={target.session.name}
      footer={
        <>
          {target.index !== null && !c.roll && (
            <button type="button" onClick={() => { removeClass(service.id, target.session.id, target.index!, role.personaName); onSaved(`${c.name} removed`); onClose(); }} className="mr-auto h-11 rounded-full px-4 text-[13px] font-bold text-[#A42E27] hover:bg-[#FBE9E8]">Remove</button>
          )}
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="button" onClick={save} className={primaryButton}>Save class</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label htmlFor="cl-name" className={labelClass}>Class</label>
          <input id="cl-name" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="e.g. Teens 13 to 17" className={inputClass} />
        </div>
        <div>
          <label htmlFor="cl-teacher" className={labelClass}>Teacher</label>
          <input id="cl-teacher" value={c.teacher} onChange={(e) => setC({ ...c, teacher: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label htmlFor="cl-room" className={labelClass}>Room</label>
          <input id="cl-room" value={c.room} onChange={(e) => setC({ ...c, room: e.target.value })} className={inputClass} />
        </div>
      </div>
      <div>
        <p className={labelClass}>Members</p>
        <div className="mb-3 flex gap-2">
          {(['group', 'manual'] as const).map((sx) => (
            <button key={sx} type="button" aria-pressed={source === sx} onClick={() => setSource(sx)} className={`h-10 rounded-full px-4 text-[13px] font-bold ${source === sx ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#DDE0E6]'}`}>{sx === 'group' ? 'From a group' : 'Pick people'}</button>
          ))}
        </div>
        {source === 'group' ? (
          <select aria-label="Group" value={c.group ?? ''} onChange={(e) => pickGroup(e.target.value)} className={inputClass}>
            <option value="">Choose a group</option>
            {groups.map((g) => <option key={g.id} value={g.name}>{g.name} · {g.members.length}</option>)}
            {c.group && !groups.some((g) => g.name === c.group) && <option value={c.group}>{c.group} (current list)</option>}
          </select>
        ) : (
          <>
            <input aria-label="Add a person" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people to add" className={inputClass} autoComplete="off" />
            <ul className="mt-1">
              {matches.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setC({ ...c, members: [...c.members, p.fullName], group: undefined }); setQuery(''); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] hover:bg-[#F7F8FB]">
                    <span className="font-semibold text-[#1B2A4E]">{p.fullName}</span>
                    <Plus className="h-4 w-4 text-[#2B4373]" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-[12.5px] font-semibold text-[#5C636B]">{c.members.length} on the list</p>
        <div className="mt-2 flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
          {c.members.slice(0, 60).map((m) => (
            <span key={m} className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] py-1 pr-1 pl-2.5 text-[12px] font-semibold text-[#363F48]">
              {m}
              <button type="button" aria-label={`Remove ${m}`} onClick={() => setC({ ...c, members: c.members.filter((x) => x !== m) })} className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-white"><X className="h-3 w-3" /></button>
            </span>
          ))}
          {c.members.length > 60 && <span className="px-2 py-1 text-[12px] text-[#8A919A]">+{c.members.length - 60} more</span>}
        </div>
      </div>
      {errorText(error)}
    </FinanceDrawer>
  );
}

/** Teacher's roll: tap names, mark all, save. Built to take under a minute on a phone. */
function RollCallModal({ service, target, onClose, onSaved }: { service: ServiceOccurrence; target: { session: Session; cls: ServiceClass } | null; onClose: () => void; onSaved: (m: string) => void }) {
  const { role } = useAuthRole();
  const { saveRoll } = useServices();
  const [present, setPresent] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  useEffect(() => {
    setPresent(new Set(target?.cls.roll ?? []));
    setQuery('');
  }, [target]);
  const list = useMemo(() => (target ? target.cls.members.filter((m) => m.toLowerCase().includes(query.trim().toLowerCase())) : []), [target, query]);
  if (!target) return null;
  const toggle = (m: string) => setPresent((p) => {
    const n = new Set(p);
    if (n.has(m)) n.delete(m);
    else n.add(m);
    return n;
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={`Roll call · ${target.cls.name}`}
      description={`${target.cls.teacher} · ${target.cls.room} · ${target.session.name}, ${service.date}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-bold tabular-nums text-[#1B2A4E]">{present.size} of {target.cls.members.length} present</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
            <button type="button" onClick={() => { saveRoll(service.id, target.session.id, target.cls.name, [...present], role.personaName); onSaved(`${target.cls.name}: ${present.size} present`); onClose(); }} className={primaryButton}>Save roll</button>
          </div>
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search the class</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="h-10 w-full rounded-full bg-[#F2F4F8] pr-3 pl-9 text-[13px] outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        </label>
        <button type="button" onClick={() => setPresent(new Set(target.cls.members))} className="h-10 rounded-full border border-[#DDE0E6] px-4 text-[12.5px] font-bold text-[#1B2A4E]">Mark all present</button>
        <button type="button" onClick={() => setPresent(new Set())} className="h-10 rounded-full px-3 text-[12.5px] font-bold text-[#5C636B]">Clear</button>
      </div>
      <ul className="mt-3 max-h-[50vh] divide-y divide-[#EEF1F6] overflow-y-auto rounded-[12px] border border-[#DDE0E6]" aria-label="Class list">
        {list.map((m) => {
          const on = present.has(m);
          return (
            <li key={m}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(m)} className={`flex min-h-[48px] w-full items-center gap-3 px-3 text-left text-[13px] ${on ? 'bg-[#A6CE39]/10' : 'hover:bg-[#F7F8FB]'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-[#3BA776] bg-[#3BA776] text-white' : 'border-[#C3CCD9]'}`}>{on && <CheckCircle2 className="h-4 w-4" />}</span>
                <span className="font-semibold text-[#1B2A4E]">{m}</span>
                <span className={`ml-auto text-[12px] font-bold ${on ? 'text-[#246E4C]' : 'text-[#8A919A]'}`}>{on ? 'Present' : 'Absent'}</span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-[#5C636B]">No one on the list matches.</li>}
      </ul>
    </Modal>
  );
}

function CountModal({ service, session, onClose, onSaved }: { service: ServiceOccurrence; session: Session | null; onClose: () => void; onSaved: (m: string) => void }) {
  const { role } = useAuthRole();
  const { recordCount } = useServices();
  const [n, setN] = useState('');
  useEffect(() => setN(session?.present !== undefined ? String(session.present) : ''), [session]);
  if (!session) return null;
  const value = Number(n);
  const over = session.capacity && value > session.capacity;
  return (
    <Modal
      open
      onClose={onClose}
      title={`${session.method === 'Headcount' ? 'Headcount' : 'Usher desk count'} · ${session.name}`}
      description={`${service.name}, ${service.date} · ${service.branch}`}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="button" disabled={!n || value < 0} onClick={() => { recordCount(service.id, session.id, value, role.personaName); onSaved(`${session.name}: ${value.toLocaleString()} recorded`); onClose(); }} className={`${primaryButton} disabled:opacity-40`}>Save count</button>
        </div>
      }
    >
      <label htmlFor="cnt" className={labelClass}>People present</label>
      <input id="cnt" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ''))} className={`${inputClass} text-[20px] font-bold`} autoFocus />
      {over && <p className="mt-2 text-[12.5px] font-semibold text-[#945B12]">Above the capacity of {session.capacity}. Check the count.</p>}
      <p className="mt-2 text-[12px] text-[#5C636B]">Named check ins come from the Attendance module; this records the total for the session.</p>
    </Modal>
  );
}

/** Session QR for self check in. The pattern is drawn from the session id. */
function QrModal({ service, session, onClose, onCount }: { service: ServiceOccurrence; session: Session | null; onClose: () => void; onCount: (s: Session) => void }) {
  const navigate = useNavigate();
  if (!session) return null;
  let h = 0;
  for (const ch of session.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    const finder = (a: number, b: number) => x >= a && x < a + 7 && y >= b && y < b + 7 && (x === a || x === a + 6 || y === b || y === b + 6 || (x >= a + 2 && x <= a + 4 && y >= b + 2 && y <= b + 4));
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) return true;
    if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) return false;
    h = (h * 1103515245 + 12345) >>> 0;
    return (h >>> 16) % 2 === 0;
  });
  return (
    <Modal open onClose={onClose} title={`Self check in · ${session.name}`} description={`Members scan to check in to this session only. ${service.branch}`} size="sm">
      <div className="flex flex-col items-center gap-3">
        <svg viewBox="0 0 21 21" className="h-56 w-56 rounded-xl border border-[#DDE0E6] p-2" role="img" aria-label={`Check in code for ${session.name}`}>
          {cells.map((on, i) => on && <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#1B2A4E" />)}
        </svg>
        <p className="text-[12.5px] text-[#5C636B]">Shown on the screen at the entrance. Check ins go to this session's own attendance.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {service.attendanceId && (
            <button type="button" onClick={() => navigate(`/attendance/services/${service.attendanceId}`)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDE0E6] px-4 text-[12.5px] font-bold text-[#1B2A4E]">
              Live attendance <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}
          <button type="button" onClick={() => onCount(session)} className="h-10 rounded-full border border-[#DDE0E6] px-4 text-[12.5px] font-bold text-[#1B2A4E]">Enter a total instead</button>
        </div>
      </div>
    </Modal>
  );
}
