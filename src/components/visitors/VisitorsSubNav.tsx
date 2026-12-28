import { useLocation, useNavigate } from 'react-router-dom';
import { SectionTabs } from '../ui/SectionTabs';
import {
  ClipboardList,
  Home,
  Kanban,
  ListChecks,
  QrCode,
  UserPlus,
  Users,
} from 'lucide-react';
import { useVisitors } from '../../context/VisitorsContext';
import { useFeatureHere } from '../../context/SettingsContext';

interface VisitorsSubNavProps {
  /** Renders as the pill tab bar used inside the navy hero band. */
  variant?: 'default' | 'hero';
}

export function VisitorsSubNav({ variant = 'default' }: VisitorsSubNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tasks, metaByTaskId } = useVisitors();
  const qrOn = useFeatureHere('visitors.qr');
  const paperOn = useFeatureHere('visitors.paper');
  const handOffOn = useFeatureHere('visitors.handoff');

  const overdueCount = tasks.filter((t) => t.isOverdue && t.column !== 'closed').length;
  const readyForHandOffCount = tasks.filter(
    (t) => t.stage === 'regular' && (metaByTaskId[t.id]?.homecellStatus ?? 'Pending') === 'Pending',
  ).length;

  const items = [
    { label: 'Visitors', path: '/visitors', icon: Users, count: 0 },
    { label: 'Quick register', path: '/visitors/register', icon: UserPlus, count: 0 },
    ...(qrOn ? [{ label: 'QR codes', path: '/visitors/qr', icon: QrCode, count: 0 }] : []),
    ...(paperOn ? [{ label: 'Paper entry', path: '/visitors/paper', icon: ClipboardList, count: 0 }] : []),
    { label: 'Follow ups', path: '/visitors/tasks', icon: ListChecks, count: overdueCount },
    { label: 'Lead board', path: '/visitors/board', icon: Kanban, count: 0 },
    ...(handOffOn ? [{ label: 'Homecell hand off', path: '/visitors/hand-off', icon: Home, count: readyForHandOffCount }] : []),
  ];

  const active =
    items.find((item) => (item.path === '/visitors' ? location.pathname === '/visitors' : location.pathname.startsWith(item.path)))?.path ?? '/visitors';

  return (
    <SectionTabs
      label="Visitors sections"
      variant={variant === 'hero' ? 'hero' : 'light'}
      tabs={items.map((item) => ({ id: item.path, label: item.label, icon: item.icon, count: item.count }))}
      active={active}
      onSelect={navigate}
    />
  );
}
