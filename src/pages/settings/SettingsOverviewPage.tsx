import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUnsaved } from '../../components/settings/unsaved';
import { AlertCircle, AlertTriangle, CircleCheck, CircleDashed, Hammer, List, Network, PauseCircle } from 'lucide-react';
import { SCard } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { HQ, scopeName } from '../../settings/branches';
import { SWITCHABLE_TOP } from '../../settings/features';
import { BranchState, branchSummaries, computeSetupIssues } from '../../settings/issues';
import { accessOf } from '../../settings/access';
import { SETTINGS, TO_CONFIRM_EXTRA } from '../../settings/registry';
import { getSetting } from '../../settings/resolver';
import { settingPath } from '../../settings/search';
import { formatValue } from '../../settings/store';
import { BranchId } from '../../settings/types';
import { SettingsPageHeader, useSettingsOutlet } from './SettingsLayout';

const STATUS_STYLE: Record<BranchState, { cls: string; Icon: typeof CircleCheck }> = {
  Ready: { cls: 'bg-[#3BA776]/12 text-[#246E4C]', Icon: CircleCheck },
  'Needs attention': { cls: 'bg-[#F0A23B]/15 text-[#945B12]', Icon: AlertTriangle },
  'Not set up': { cls: 'bg-[#F2F4F8] text-[#5C636B]', Icon: CircleDashed },
  Inactive: { cls: 'bg-[#E8ECF5] text-[#5C636B]', Icon: PauseCircle },
  'Setting up': { cls: 'bg-[#E8ECF5] text-[#2B4373]', Icon: Hammer },
};

export function StatusBadge({ status }: { status: BranchState }) {
  const { cls, Icon } = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {status}
    </span>
  );
}

const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function SettingsOverviewPage() {
  const { state, user } = useSettings();
  const { scopeOptions } = useSettingsOutlet();
  const { go } = useUnsaved();
  const [view, setView] = useState<'map' | 'list'>('map');
  const issues = useMemo(() => computeSetupIssues(state, accessOf(state).users), [state]);

  // Branch admins see only their own branch.
  const visible = scopeOptions('overview');
  const churchWide = visible.includes('church');
  const shownIssues = churchWide ? issues : issues.filter((i) => i.branchId && visible.includes(i.branchId));

  const cards = useMemo(() => branchSummaries(state, accessOf(state).users).filter(({ b }) => visible.includes(b.id)), [state, visible]);

  // Part 7: grouped by decision so two settings for one rule show once.
  const toConfirm = useMemo(() => {
    const byNote = new Map<string, { label: string; inUse: string[]; owner: string; path: string }>();
    SETTINGS.filter((d) => d.toConfirm).forEach((d) => {
      const k = d.toConfirm!.note;
      const v = `${d.label}: ${formatValue(getSetting(state, d.key).value, d)}`;
      const hit = byNote.get(k);
      if (hit) hit.inUse.push(v);
      else byNote.set(k, { label: k, inUse: [v], owner: d.toConfirm!.owner, path: settingPath(d.key, d.page) });
    });
    const extra = TO_CONFIRM_EXTRA.map((t) => ({ label: t.label, inUse: [t.inUse], owner: t.owner, path: t.target.key ? settingPath(t.target.key, t.target.page) : `/settings/${t.target.page}` }));
    return [...byNote.values(), ...extra];
  }, [state]);

  const recent = state.audit.filter((a) => churchWide || a.scope === 'church' || visible.includes(a.scope)).slice(0, 6);

  return (
    <div className="space-y-6">
      <SettingsPageHeader title="Overview" intro={churchWide ? 'Decide, for each branch, which features it has, who does what and how work is approved.' : `Settings for ${scopeName(visible[0])}. Values set by HQ are locked.`} />

      <SCard
        title={churchWide ? 'Church map' : 'Your branch'}
        action={
          churchWide && (
            <div className="hidden rounded-[12px] border border-[#D3D8E0] p-1 md:inline-flex" role="group" aria-label="Map or list">
              {(['map', 'list'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-bold ${view === v ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E] hover:bg-[#F4F6FA]'}`}
                >
                  {v === 'map' ? <Network className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
                  {v === 'map' ? 'Map' : 'List'}
                </button>
              ))}
            </div>
          )
        }
      >
        {churchWide && view === 'map' ? (
          <div className="hidden md:block" aria-hidden={false}>
            <div className="flex justify-center">
              <div className="rounded-[14px] bg-[#1B2A4E] px-6 py-3 text-center text-white">
                <p className="text-[15px] font-bold">{HQ.name}</p>
                <p className="text-[12px] text-white/75">Church defaults · {SETTINGS.filter((d) => d.page !== 'features').length} settings</p>
              </div>
            </div>
            {/* Connectors: one trunk, one rail, a stub into each branch */}
            <div className="mx-auto h-6 w-px bg-[#C3CCD9]" />
            <div className="mx-[16.66%] h-px bg-[#C3CCD9]" />
            <ul className="grid grid-cols-3 gap-x-4 gap-y-6">
              {cards.map(({ b, on, customised, pastor, status }) => (
                <li key={b.id} className="relative pt-5">
                  <span className="absolute top-0 left-1/2 h-5 w-px bg-[#C3CCD9]" aria-hidden="true" />
                  <BranchCard id={b.id} name={b.name} code={b.code} pastor={pastor} on={on} customised={customised} status={status} onOpen={() => go(`/settings/branches/${b.id}`)} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {/* The list is always the view on phones and for screen readers it is the accessible alternative. */}
        <div className={churchWide && view === 'map' ? 'md:hidden' : ''}>
          <table className="gf-table w-full text-left text-[13px]">
            <caption className="sr-only">Branches with setup status</caption>
            <thead className="text-[11.5px] font-bold text-[#8A919A]">
              <tr>
                <th scope="col" className="py-2 pr-3">Branch</th>
                <th scope="col" className="hidden py-2 pr-3 sm:table-cell">Resident Pastor</th>
                <th scope="col" className="py-2 pr-3">Features</th>
                <th scope="col" className="hidden py-2 pr-3 sm:table-cell">Customised</th>
                <th scope="col" className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DDE5]">
              {cards.map(({ b, on, customised, pastor, status }) => (
                <tr key={b.id}>
                  <td className="py-3 pr-3">
                    <Link to={`/settings/branches/${b.id}`} className="font-bold text-[#1B2A4E] hover:underline">{b.name}</Link>
                    <span className="ml-1.5 text-[11.5px] font-semibold text-[#8A919A]">{b.code}</span>
                  </td>
                  <td className="hidden py-3 pr-3 text-[#363F48] sm:table-cell">{pastor ?? 'Vacant'}</td>
                  <td className="py-3 pr-3 tabular-nums">{on} of {SWITCHABLE_TOP.length}</td>
                  <td className="hidden py-3 pr-3 tabular-nums sm:table-cell">{customised}</td>
                  <td className="py-3"><StatusBadge status={status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SCard>

        <SCard title={`Setup issues (${shownIssues.length})`}>
          {shownIssues.length === 0 ? (
            <p className="flex items-center gap-2 text-[14px] text-[#246E4C]"><CircleCheck className="h-4 w-4" />Nothing needs fixing.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {shownIssues.map((i) => (
                <li key={i.id} className={`flex items-start justify-between gap-3 rounded-[14px] border border-l-4 p-4 ${i.severity === 'danger' ? 'border-[#D8DDE5] border-l-[#C2413A]' : 'border-[#D8DDE5] border-l-[#E0A23B]'}`}>
                  <div className="flex min-w-0 gap-2.5">
                    {i.severity === 'danger' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C2413A]" aria-label="Problem" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B5761A]" aria-label="Warning" />}
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#1B2A4E]">{i.title}</p>
                      <p className="text-[12.5px] text-[#5C636B]">{i.detail}</p>
                    </div>
                  </div>
                  <Link to={i.fix.path} className="inline-flex h-9 shrink-0 items-center rounded-[10px] border border-[#D3D8E0] px-3 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]" aria-label={`${i.fix.label}: ${i.title}`}>
                    {i.fix.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SCard>

        <SCard title={`To confirm (${toConfirm.length})`}>
          <p className="mb-3 text-[12.5px] text-[#5C636B]">Decisions the church has not made. The value shown is in use until someone confirms it.</p>
          <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {toConfirm.map((t) => (
              <li key={t.label} className="flex flex-col rounded-[14px] border border-[#D8DDE5] p-4">
                <p className="text-[14px] font-semibold text-[#1B2A4E]">{t.label}</p>
                <p className="mt-1 flex-1 text-[12.5px] text-[#5C636B]">In use: {t.inUse.join('; ')}</p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E6E9EF] pt-3">
                  <span className="inline-flex h-6 min-w-0 items-center truncate rounded-full bg-[#F2F4F8] px-2.5 text-[11px] font-semibold text-[#5C636B] ring-1 ring-[#D8DDE5]">{t.owner}</span>
                  <Link to={t.path} className="shrink-0 text-[12.5px] font-bold text-[#2B4373] hover:underline" aria-label={`Open ${t.label}`}>Open</Link>
                </div>
              </li>
            ))}
          </ul>
        </SCard>

      <SCard title="Recent changes" action={<Link to="/settings/history" className="text-[12.5px] font-bold text-[#2B4373] hover:underline">All changes</Link>}>
        <ul className="gf-list divide-y divide-[#D8DDE5]">
          {recent.map((a) => (
            <li key={a.id} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:gap-4">
              <div className="min-w-0">
                <p className="text-[14px] text-[#1B2A4E]">
                  <span className="font-semibold">{a.by}</span> changed <span className="font-semibold">{a.what}</span>
                  {a.from !== undefined && a.to !== undefined && <span className="text-[#5C636B]"> from {a.from} to {a.to}</span>}
                </p>
                {a.reason && <p className="text-[12.5px] text-[#5C636B]">“{a.reason}”</p>}
              </div>
              <p className="text-[12.5px] text-[#5C636B] sm:text-right">
                {scopeName(a.scope)} · {when(a.at)}
              </p>
            </li>
          ))}
        </ul>
      </SCard>
      <p className="sr-only">Signed in as {user.name}</p>
    </div>
  );
}

function BranchCard({ id, name, code, pastor, on, customised, status, onOpen }: { id: BranchId; name: string; code: string; pastor: string | null; on: number; customised: number; status: BranchState; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} data-branch={id} className="block w-full rounded-[14px] border border-[#D3D8E0] bg-white p-4 text-left transition-colors hover:border-[#93A3BC] hover:bg-[#F7F8FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
      <span className="flex items-center justify-between gap-2">
        <span className="truncate text-[14.5px] font-bold text-[#1B2A4E]">{name}</span>
        <span className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[11px] font-bold text-[#2B4373]">{code}</span>
      </span>
      <span className="mt-1 block truncate text-[12.5px] text-[#5C636B]">{pastor ?? 'No Resident Pastor'}</span>
      <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#363F48]">
        <span className="tabular-nums">Features {on} of {SWITCHABLE_TOP.length}</span>
        <span className="tabular-nums">{customised} customised</span>
      </span>
      <span className="mt-2 block"><StatusBadge status={status} /></span>
    </button>
  );
}
