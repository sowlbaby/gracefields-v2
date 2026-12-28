import { useLocation, useNavigate } from 'react-router-dom';
import { SectionTabs } from '../ui/SectionTabs';
import { ArrowRightLeft, Baby, GitMerge, Home, Upload, Users } from 'lucide-react';
import { usePeople } from '../../context/PeopleContext';
import { useAuthRole } from '../../context/AuthRoleContext';
import { getPersonPermissions } from '../../config/personPermissions';
import { detectDuplicatePairs } from './duplicateUtils';

interface PeopleSubNavProps {
  /** Renders as the pill tab bar used inside the navy hero band. */
  variant?: 'default' | 'hero';
}

export function PeopleSubNav({ variant = 'default' }: PeopleSubNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { people, transfers } = usePeople();
  const { roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const dupCount = detectDuplicatePairs(people).length;
  const openTransferCount = transfers.filter((t) => t.status === 'Requested').length;

  const items = [
    { label: 'Directory', path: '/people', icon: Users, count: 0 },
    ...(perms.canViewChildren
      ? [{ label: 'Children', path: '/people/children', icon: Baby, count: 0 }]
      : []),
    { label: 'Duplicates', path: '/people/duplicates', icon: GitMerge, count: dupCount },
    { label: 'Households', path: '/people/households', icon: Home, count: 0 },
    { label: 'Transfers', path: '/people/transfers', icon: ArrowRightLeft, count: openTransferCount },
    ...(perms.canImport
      ? [{ label: 'Import', path: '/people/import', icon: Upload, count: 0 }]
      : []),
  ];

  const active =
    items.find((item) => (item.path === '/people' ? location.pathname === '/people' : location.pathname.startsWith(item.path)))?.path ?? '/people';

  return (
    <SectionTabs
      label="People sections"
      variant={variant === 'hero' ? 'hero' : 'light'}
      tabs={items.map((item) => ({ id: item.path, label: item.label, icon: item.icon, count: item.count }))}
      active={active}
      onSelect={navigate}
    />
  );
}
