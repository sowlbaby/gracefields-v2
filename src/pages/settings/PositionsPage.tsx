import { Link } from 'react-router-dom';
import { UserX } from 'lucide-react';
import { SCard } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { approvalsOf, APPROVER_POSITIONS, holdersOf, PositionRef } from '../../settings/approvals';
import { branchesOf, positionsOf, TEAM_POSITIONS } from '../../settings/org';
import { SettingsPageHeader } from './SettingsLayout';

/** Offices that approvals point to. People change; positions and the chains that use them stay. */
export default function PositionsPage() {
  const { state } = useSettings();
  const branches = branchesOf(state).filter((b) => b.status === 'Active');
  const positions = positionsOf(state);
  const chains = approvalsOf(state).chains;
  const usedBy = (p: PositionRef) => chains.filter((c) => c.submitter === p || c.steps.some((x) => x.position === p || x.backup === p));
  const branchRef = (title: string) => APPROVER_POSITIONS.find((p) => p.level === 'Branch' && p.title === title && p.id !== 'receiving-pastor')?.id;

  return (
    <>
      <SettingsPageHeader title="Positions" intro="Offices that approvals and reports point to. When the holder changes, their chains follow the new person." />

      <SCard title="Church positions">
        <div className="relative overflow-x-auto">
          <table className="gf-table w-full min-w-[620px] text-left text-[13px]">
            <thead className="text-[11.5px] font-bold text-[#8A919A]">
              <tr>
                <th scope="col" className="py-2 pr-3">Position</th>
                <th scope="col" className="py-2 pr-3">Held by</th>
                <th scope="col" className="py-2">Approval chains</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DDE5]">
              {APPROVER_POSITIONS.filter((p) => p.level === 'Church').map((p) => {
                const holders = holdersOf(state, p.id);
                const chainsHere = usedBy(p.id);
                return (
                  <tr key={p.id}>
                    <th scope="row" className="py-3 pr-3 font-semibold text-[#1B2A4E]">{p.label}</th>
                    <td className="py-3 pr-3">{holders.length ? holders.join(', ') : <span className="inline-flex items-center gap-1 font-bold text-[#A42E27]"><UserX className="h-4 w-4" />Vacant</span>}</td>
                    <td className="py-3 text-[#363F48]">{chainsHere.length ? chainsHere.map((c) => c.name).join(', ') : <span className="text-[#8A919A]">None</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-[#5C636B]">Church positions follow the church wide role. Change who holds them in <Link to="/settings/users" className="font-bold text-[#2B4373] hover:underline">Users</Link>.</p>
      </SCard>

      <SCard title="Branch positions">
        <div className="relative overflow-x-auto">
          <table className="gf-table w-full min-w-[980px] text-left text-[13px]">
            <thead className="text-[11.5px] font-bold text-[#8A919A]">
              <tr>
                <th scope="col" className="sticky left-0 bg-[#F7F8FB] py-2 pr-3">Position</th>
                {branches.map((b) => <th key={b.id} scope="col" className="py-2 pr-3 whitespace-nowrap">{b.name}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DDE5]">
              {TEAM_POSITIONS.map((tp) => {
                const ref = branchRef(tp.title);
                const chainsHere = ref ? usedBy(ref) : [];
                return (
                  <tr key={tp.title}>
                    <th scope="row" className="sticky left-0 bg-white py-3 pr-3 align-top font-semibold text-[#1B2A4E]">
                      {tp.title}
                      <span className="block text-[11.5px] font-normal text-[#5C636B]">{tp.required ? 'Required' : 'Optional'}{chainsHere.length ? ` · ${chainsHere.length} ${chainsHere.length === 1 ? 'chain' : 'chains'}` : ''}</span>
                    </th>
                    {branches.map((b) => {
                      const p = positions.find((x) => x.branchId === b.id && x.title === tp.title);
                      return (
                        <td key={b.id} className="py-3 pr-3 align-top">
                          <Link to={`/settings/branches/${b.id}?tab=team`} className="hover:underline">
                            {p?.holder ? <span className="text-[#363F48]">{p.holder}</span> : tp.required ? <span className="inline-flex items-center gap-1 font-bold text-[#A42E27]"><UserX className="h-3.5 w-3.5" />Vacant</span> : <span className="text-[#8A919A]">Not filled</span>}
                            <span className="sr-only">, {tp.title} in {b.name}</span>
                          </Link>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SCard>
    </>
  );
}
