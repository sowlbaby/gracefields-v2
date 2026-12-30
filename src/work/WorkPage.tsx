import { ReactNode, useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, Monitor } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { BottomBar, BottomSheet, ChoiceCard, EmptyState, Button } from '../components/pwa';
import { NotificationBell } from '../components/layout/NotificationBell';
import { PreviewRolePicker } from '../components/member/PreviewRolePicker';
import { WORK, WorkRole, chooseFullSystem, lastRole, rememberRole, workRolesOf, workVerified } from './roles';
import { AkwaabaHome, RegisterVisitor, ShowQr, VisitorsList } from './AkwaabaScreens';
import { UsherDesk } from './UsherDesk';
import { AkwaabaApp } from '../akwaaba/AkwaabaApp';
import { OutreachBoard, OutreachHome } from './OutreachScreens';
import { GroupHome, GroupMembers, RollCall } from './LeaderScreens';
import { ClassHome, ClassRollCall } from './TeacherScreens';
import { ChildrenDesk } from './ChildrenDesk';
import { EventDesk, EventRegistrations } from './EventDesk';
import { CountHome, CollectionSheet } from './CounterScreens';
import { PastorHome } from './PastorHome';
import { TimekeeperHome, TimekeeperReports } from './TimekeeperScreens';
import { Approvals, LeadershipHome } from './LeadershipScreens';
import { RosterGaps, ServicesWeek } from './ServicesScreens';
import { ServicesApp } from './ServicesApp';

/** Which screen each role's bar item opens. */
const SCREENS: Record<WorkRole, Record<string, () => ReactNode>> = {
  akwaaba: { home: () => <AkwaabaHome />, register: () => <RegisterVisitor />, visitors: () => <VisitorsList />, qr: () => <ShowQr />, desk: () => <UsherDesk /> },
  outreach: { home: () => <OutreachHome />, visitors: () => <VisitorsList outreach />, board: () => <OutreachBoard /> },
  leader: { home: () => <GroupHome />, rollcall: () => <RollCall />, members: () => <GroupMembers /> },
  teacher: { home: () => <ClassHome />, rollcall: () => <ClassRollCall /> },
  children: { home: () => <ChildrenDesk view="checkin" />, pickup: () => <ChildrenDesk view="pickup" /> },
  events: { home: () => <EventDesk />, list: () => <EventRegistrations /> },
  counter: { home: () => <CountHome />, sheet: () => <CollectionSheet /> },
  timekeeper: { home: () => <TimekeeperHome />, reports: () => <TimekeeperReports /> },
  pastor: { home: () => <PastorHome /> },
  leadership: { home: () => <LeadershipHome />, approvals: () => <Approvals />, services: () => <ServicesWeek /> },
  // Not shown: Services has its own phone shell (ServicesApp), as Akwaaba does.
  services: { home: () => <ServicesWeek />, gaps: () => <RosterGaps />, approvals: () => <Approvals /> },
};

/** Links inside work screens: `?role=…&tab=…` keeps Back working. */
export const workLink = (role: WorkRole, tab: string, extra = '') => `/work?role=${role}&tab=${tab}${extra}`;

/**
 * Work view on a phone: the member app's design, a header with the role name (tap to switch roles),
 * and the role's own bottom bar. Sign in, two factor and access rules stay as they are.
 */
export function WorkPage() {
  const navigate = useNavigate();
  const { user } = useSettings();
  const { roleId } = useAuthRole();
  const [params, setParams] = useSearchParams();
  const [switching, setSwitching] = useState(false);
  const mine = workRolesOf(user);
  const asked = params.get('role') as WorkRole | null;
  const role = asked && mine.includes(asked) ? asked : lastRole(mine);
  const tabs = role ? WORK[role].tabs : [];
  const tab = tabs.some((x) => x.id === params.get('tab')) ? params.get('tab')! : 'home';
  useEffect(() => {
    if (role) rememberRole(role);
  }, [role]);

  if (roleId === 'member') return <Navigate to="/mobile/member" replace />;
  // Staff sign in with the two factor step, once per session.
  if (!workVerified()) return <Navigate to={`/login?work=${roleId}`} replace />;
  const go = (r: WorkRole, t = 'home') => setParams({ role: r, tab: t });
  const fullSystem = () => {
    chooseFullSystem(roleId);
    navigate('/');
  };
  // Akwaaba has its own phone shell (AK1 to AK5): its header, sheet and bar.
  if (role === 'akwaaba') return <AkwaabaApp tab={params.get('tab') ?? 'home'} go={(t) => go('akwaaba', t)} mine={mine} onRole={(r) => go(r)} />;
  // Services too: the member app's home, header and sheet, with the timer in the centre of the bar.
  if (role === 'services') return <ServicesApp tab={params.get('tab') ?? 'home'} go={(t) => go('services', t)} mine={mine} onRole={(r) => go(r)} onFullSystem={fullSystem} />;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-p-page text-p-body text-p-text" data-work-shell={role ?? 'none'}>
      <header className="shrink-0 bg-p-navy text-p-on-navy" style={{ paddingTop: 'var(--p-safe-top)' }}>
        <div className="mx-auto flex min-h-14 w-full max-w-xl items-center gap-2 px-4 py-1.5">
          {mine.length > 1 ? (
            <button type="button" onClick={() => setSwitching(true)} className="p-press flex min-h-11 min-w-0 flex-1 items-center gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-lemon" aria-haspopup="dialog" data-work-switch>
              <h1 className="truncate text-p-lead font-semibold text-p-on-navy" data-work-title>{role ? WORK[role].label : 'Work'}</h1>
              <ChevronDown className="h-5 w-5 shrink-0 text-p-lemon" aria-hidden="true" />
            </button>
          ) : (
            <h1 className="min-w-0 flex-1 truncate text-p-lead font-semibold text-p-on-navy" data-work-title>{role ? WORK[role].label : 'Work'}</h1>
          )}
          <PreviewRolePicker />
          <NotificationBell phone />
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain" id="work-main">
        <div key={`${role}-${tab}-${params.get('id') ?? ''}`} className="mx-auto w-full max-w-xl px-4 py-4" data-work-screen={`${role}:${tab}`}>
          {role ? (
            SCREENS[role][tab]?.()
          ) : (
            <EmptyState art="church" title="No phone screens for your role" detail="Your work is in the full system. Open it on a computer." action={<Button tone="white" icon={Monitor} onClick={fullSystem}>Open the full system</Button>} />
          )}
        </div>
      </main>

      {role && tabs.length > 1 && <BottomBar fixed={false} items={tabs} active={tab} onPick={(t) => go(role, t)} />}

      {switching && (
        <BottomSheet open title="Switch role" onClose={() => setSwitching(false)}>
          <div className="space-y-3" data-work-roles>
            {mine.map((r) => {
              const Icon = WORK[r].icon;
              return <ChoiceCard key={r} name="work-role" value={r} icon={Icon} title={WORK[r].label} checked={r === role} onChange={() => { go(r); setSwitching(false); }} data-work-role={r} />;
            })}
            <Button tone="ghost" icon={Monitor} onClick={fullSystem}>Full system</Button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
