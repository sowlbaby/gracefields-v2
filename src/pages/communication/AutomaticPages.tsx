import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { SCard } from '../../components/settings/settingsUi';
import { isLive } from '../../settings/access';
import { getDirectory } from '../../comms/directory';
import { approveWording, Automation, AUTOMATIONS, birthdaySenders, birthdaysOn, isOn, proposeWording, setOn, TEMPLATES, wordingOf } from '../../comms/automations';
import { messageFor, record, send } from '../../comms/service';
import { readComms, useComms } from '../../comms/store';
import { CHANNEL_LABEL } from '../../comms/types';
import { useSettingValue } from '../../settings/useProcessRules';

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : 'Not run yet');
const ghost = 'inline-flex h-11 items-center justify-center rounded-full border border-[#D3D8E0] bg-white px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]';
const primary = 'inline-flex h-11 items-center justify-center rounded-full bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] disabled:opacity-50';
const CHURCH_WIDE = ['general-overseer', 'head-admin'];

function useCanManage() {
  const { user } = useComms();
  return user.assignments.some((a) => isLive(a) && CHURCH_WIDE.includes(a.roleId));
}

export function AutomationsPage({ on }: { on: boolean }) {
  const { store, write, user, env, settings } = useComms();
  const manage = useCanManage();
  const dir = getDirectory();
  const [msg, setMsg] = useState<string | null>(null);
  const fallbackHours = useSettingValue<number>('comm.fallbackHours');
  const s = store.automations;
  const list = AUTOMATIONS.filter((a) => isOn(a, s) === on);

  const toggle = (a: Automation) => {
    const cur = readComms();
    write({ ...cur, automations: setOn(cur.automations, a.id, !isOn(a, cur.automations)) });
    setMsg(a.id === 'birthday' && !isOn(a, s) && s.legacyBirthday ? 'Birthday greetings now come from Gracefields CMS. The old Mnotify job is off, so nobody gets two.' : `${a.name} is ${isOn(a, s) ? 'paused' : 'on'}.`);
  };

  const test = (a: Automation) => {
    const me = dir.all.find((r) => r.userId === user.id);
    const t = TEMPLATES.find((x) => x.id === a.templateId)!;
    if (!me) return;
    const body = messageFor({ body: wordingOf(t, s).body, kind: 'task', fields: { service: 'Sunday service', date: 'Sun 27 Dec', name: 'Ama Owusu', ref: 'GFC-R-0001' } }, me, a.channels[0]);
    const res = send({ id: `test-${a.id}-${Date.now()}`, senderId: 'system', kind: 'essential', essential: 'requested', purpose: t.purpose, channels: [a.channels[0]], audience: { kind: 'people', keys: [me.key] }, body }, env());
    if (res.ok) write({ ...readComms(), log: record(readComms().log, res) });
    setMsg(res.ok ? `Test sent to you by ${CHANNEL_LABEL[a.channels[0]]}${settings.testMode ? ' (test mode: recorded only)' : ''}.` : res.error ?? 'Test not sent.');
  };

  return (
    <div className="space-y-6" data-automations>
      {msg && (
        <p role="status" className="text-[13.5px] font-semibold text-[#2B4373]">
          {msg}
        </p>
      )}
      {!list.length && (
        <SCard title={on ? 'Active' : 'Paused'}>
          <p className="text-[14px] text-[#5C636B]">{on ? 'No automatic messages are on.' : 'Nothing is paused.'}</p>
        </SCard>
      )}
      {list.map((a) => {
        const t = TEMPLATES.find((x) => x.id === a.templateId)!;
        const w = wordingOf(t, s);
        return (
          <SCard key={a.id}>
            <div data-automation={a.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-bold text-[#1B2A4E]">{a.name}</h2>
                  <p className="text-[12.5px] text-[#5C636B]">Last run: {when(s.lastRun[a.id])}</p>
                </div>
                {manage && (
                  <button type="button" role="switch" aria-checked={isOn(a, s)} aria-label={`${a.name} on`} onClick={() => toggle(a)} className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${isOn(a, s) ? 'bg-[#A6CE39]' : 'bg-[#D3D8E0]'}`}>
                    <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${isOn(a, s) ? 'left-7' : 'left-1'}`} />
                  </button>
                )}
              </div>
              <dl className="mt-4 grid gap-3 text-[13.5px] sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-[12px] font-bold text-[#5C636B]">When</dt>
                  <dd className="text-[#1B2A4E]">{a.trigger}</dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[#5C636B]">To</dt>
                  <dd className="text-[#1B2A4E]">{a.audience}</dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[#5C636B]">Channel</dt>
                  <dd className="text-[#1B2A4E]">
                    {a.channels.map((c) => CHANNEL_LABEL[c]).join(' and ')}
                    {a.fallbackSms ? `, then SMS if not opened in ${fallbackHours} hours` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[#5C636B]">Time</dt>
                  <dd className="text-[#1B2A4E]">{a.time}</dd>
                </div>
              </dl>
              <p className="mt-3 rounded-[12px] bg-[#F4F6FA] p-3 text-[13.5px] text-[#363F48]">
                {w.body} <span className="text-[12px] text-[#8A919A]">· version {w.version}</span>
              </p>
              {a.id === 'birthday' && (
                <p className="mt-3 flex items-start gap-2 rounded-[12px] bg-[#FFF6E5] px-3 py-2 text-[13px] font-semibold text-[#8A5A00]" data-birthday-note>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {birthdaySenders(s).includes('Mnotify job')
                    ? 'The old birthday job set up in Mnotify is still sending greetings. Turning this on switches it off, so nobody gets two.'
                    : `The old Mnotify job is off. ${birthdaysOn(dir, dir.today).length} birthdays today.`}
                </p>
              )}
              {a.leaderApproves && <p className="mt-3 text-[12.5px] text-[#5C636B]">Sends only after a leader approves the list. Never to bereaved or excused members.</p>}
              <div className="mt-4">
                <button type="button" onClick={() => test(a)} className={ghost}>
                  Test
                </button>
              </div>
            </div>
          </SCard>
        );
      })}
    </div>
  );
}

export function TemplatesPage() {
  const { store, write, user } = useComms();
  const manage = useCanManage();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const s = store.automations;
  return (
    <div className="space-y-6" data-templates>
      {msg && (
        <p role="status" className="text-[13.5px] font-semibold text-[#2B4373]">
          {msg}
        </p>
      )}
      <p className="text-[13.5px] text-[#5C636B]">Changing church-wide wording needs someone else to approve it, and makes a new version.</p>
      {TEMPLATES.map((t) => {
        const w = wordingOf(t, s);
        return (
          <SCard key={t.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#1B2A4E]">{t.name}</h2>
                <p className="text-[12.5px] text-[#5C636B]">
                  {CHANNEL_LABEL[t.channel]} · version {w.version}
                </p>
              </div>
              {manage && editing !== t.id && !w.pending && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(t.id);
                    setDraft(w.body);
                  }}
                  className={ghost}
                >
                  Change wording
                </button>
              )}
            </div>
            {editing === t.id ? (
              <div className="mt-3">
                <label htmlFor={`tpl-${t.id}`} className="sr-only">
                  Wording
                </label>
                <textarea id={`tpl-${t.id}`} rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} className="w-full rounded-[12px] border border-[#D3D8E0] p-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setEditing(null)} className={ghost}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!draft.trim() || draft === w.body}
                    onClick={() => {
                      const cur = readComms();
                      write({ ...cur, automations: proposeWording(cur.automations, t, draft.trim(), user.name, new Date().toISOString()) });
                      setEditing(null);
                      setMsg('Sent for approval. The current wording stays until it is approved.');
                    }}
                    className={primary}
                  >
                    Send for approval
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-[12px] bg-[#F4F6FA] p-3 text-[13.5px] text-[#363F48]">{w.body}</p>
            )}
            {w.pending && (
              <div className="mt-3 rounded-[12px] border border-[#F2D9A6] bg-[#FFF6E5] p-3" data-pending-wording>
                <p className="text-[12.5px] font-bold text-[#8A5A00]">
                  New wording from {w.pending.by}, waiting for approval
                </p>
                <p className="mt-1 text-[13.5px] text-[#363F48]">{w.pending.body}</p>
                {manage && w.pending.by !== user.name && (
                  <button
                    type="button"
                    onClick={() => {
                      const cur = readComms();
                      const out = approveWording(cur.automations, t, user.name);
                      if (out.ok) write({ ...cur, automations: out.state });
                      setMsg(out.ok ? `Approved. ${t.name} is now version ${w.version + 1}.` : out.error);
                    }}
                    className={`${primary} mt-2`}
                  >
                    Approve
                  </button>
                )}
              </div>
            )}
          </SCard>
        );
      })}
    </div>
  );
}
