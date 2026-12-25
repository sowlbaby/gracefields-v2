import { AlertTriangle, ChevronRight, Home, Layers } from 'lucide-react';
import { BRANCH_PERFORMANCE } from '../../data/leadershipData';
import {
  HOMECELLS_SUMMARY,
  SUNDAY_VOLUNTEERS,
  TOP_GROUPS,
} from '../../data/operationsData';
import { CardHeader, CardSkeleton } from './ZonePrimitives';
import { useSettings } from '../../context/SettingsContext';
import { isFeatureOn } from '../../settings/resolver';
import { isBranchId } from '../../settings/branches';

interface MinistryZoneProps {
  selectedBranchId: string;
  loading: boolean;
  onNavigate: (path: string) => void;
}

const AVATAR_TONES = [
  'bg-[#1B2A4E] text-white',
  'bg-[#2B4373] text-white',
  'bg-[#A6CE39] text-[#1B2A4E]',
  'bg-[#E8ECF5] text-[#1B2A4E]',
];

export function MinistryZone({
  selectedBranchId,
  loading,
  onNavigate,
}: MinistryZoneProps) {
  const groups =
    selectedBranchId === 'all'
      ? TOP_GROUPS
      : TOP_GROUPS.filter(
          (g) => g.branchId === 'all' || g.branchId === selectedBranchId,
        );

  const totalMembers = BRANCH_PERFORMANCE.reduce((s, b) => s + b.members, 0);
  const branchMembers =
    selectedBranchId === 'all'
      ? totalMembers
      : BRANCH_PERFORMANCE.find((b) => b.id === selectedBranchId)?.members ??
        totalMembers;
  const ratio = selectedBranchId === 'all' ? 1 : branchMembers / totalMembers;

  const totalCells =
    selectedBranchId === 'all'
      ? HOMECELLS_SUMMARY.totalCells
      : Math.max(2, Math.round(HOMECELLS_SUMMARY.totalCells * ratio));
  const meetingsHeld =
    selectedBranchId === 'all'
      ? HOMECELLS_SUMMARY.meetingsHeld
      : Math.max(1, Math.min(totalCells, Math.round(totalCells * 0.82)));
  const cellPct = Math.round((meetingsHeld / Math.max(1, totalCells)) * 100);
  const { state } = useSettings();
  // The Homecells card leaves a branch's dashboard when Homecells is off there.
  const homecellsOn = isFeatureOn(state, 'groups.homecells', isBranchId(selectedBranchId) ? selectedBranchId : 'church');

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Groups & departments */}
      {loading ? (
        <CardSkeleton className="h-[320px] lg:col-span-5" />
      ) : (
        <section className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <CardHeader
              title="Groups & depts"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('/groups')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#F0A23B]/30 bg-[#F0A23B]/12 px-2.5 py-1 text-[11px] font-bold text-[#945B12]"
                >
                  <AlertTriangle className="h-3 w-3" />
                  3 not reported
                </button>
              }
            />

            <ul className="divide-y divide-[#D6DCE8]">
              {(groups.length ? groups : TOP_GROUPS.slice(0, 3)).map((g) => {
                const pct = Math.min(
                  100,
                  Math.round((g.attendance / g.capacity) * 100),
                );
                return (
                  <li key={g.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate('/groups')}
                      className="flex min-h-[56px] w-full flex-col justify-center gap-1.5 py-2 text-left transition-colors hover:bg-[#F7F8FB]"
                    >
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="flex items-center gap-2 font-semibold text-[#1B2A4E]">
                          <Layers className="h-3.5 w-3.5 text-[#2B4373]" />
                          {g.name}
                        </span>
                        <span className="font-bold tabular-nums text-[#363F48]">
                          {g.attendance}/{g.capacity}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF1F6]">
                        <div
                          className="h-full rounded-full bg-[#1B2A4E] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/groups')}
            className="mt-4 inline-flex items-center gap-1 border-t border-[#D6DCE8] pt-3 text-[12.5px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
          >
            See all groups
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </section>
      )}

      {/* Homecells */}
      {!homecellsOn ? null : loading ? (
        <CardSkeleton className="h-[320px] lg:col-span-3" />
      ) : (
        <section className="gf-dash-card flex flex-col justify-between p-6 lg:col-span-3">
          <div>
            <CardHeader title="Homecells" />

            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#F1F8E0] text-[#3F5D0A]">
                <Home className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                  {totalCells}
                </p>
                <p className="mt-1 text-[12px] font-semibold text-[#8A919A]">
                  Active cells
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div className="gf-dash-tile p-3.5">
                <div className="flex items-center justify-between text-[12px] font-semibold">
                  <span className="text-[#5C636B]">Meetings held</span>
                  <span className="tabular-nums text-[#1B2A4E]">
                    {meetingsHeld}/{totalCells}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#A6CE39]"
                    style={{ width: `${cellPct}%` }}
                  />
                </div>
              </div>

              <div className="gf-dash-tile flex items-center justify-between p-3.5">
                <span className="text-[12px] font-semibold text-[#5C636B]">
                  Avg attendance
                </span>
                <span className="text-[18px] font-extrabold tabular-nums text-[#1B2A4E]">
                  {HOMECELLS_SUMMARY.avgAttendance}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/mobile/rollcall')}
            className="mt-5 w-full rounded-full border border-[#C3CCD9] bg-[#F7F8FB] py-2 text-[12.5px] font-semibold text-[#1B2A4E] transition-colors hover:bg-[#E8ECF5]"
          >
            Take roll call
          </button>
        </section>
      )}

      {/* Sunday volunteers */}
      {loading ? (
        <CardSkeleton className={`h-[320px] ${homecellsOn ? 'lg:col-span-4' : 'lg:col-span-7'}`} />
      ) : (
        <section className={`gf-dash-card flex flex-col justify-between p-6 ${homecellsOn ? 'lg:col-span-4' : 'lg:col-span-7'}`}>
          <div>
            <CardHeader
              title="Sunday volunteers"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="text-[12px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
                >
                  Roster
                </button>
              }
            />

            <ul className="divide-y divide-[#D6DCE8]">
              {SUNDAY_VOLUNTEERS.map((vt) => (
                <li key={vt.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('/services')}
                    className={`flex min-h-[56px] w-full items-center justify-between gap-2 px-2 py-2 text-left transition-colors ${
                      vt.gap
                        ? 'bg-[#F0A23B]/[0.08] hover:bg-[#F0A23B]/[0.14]'
                        : 'hover:bg-[#F7F8FB]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[#1B2A4E]">
                        {vt.team}
                      </p>
                      <p
                        className={`text-[11px] font-semibold tabular-nums ${
                          vt.gap ? 'text-[#945B12]' : 'text-[#8A919A]'
                        }`}
                      >
                        {vt.assigned}/{vt.needed} filled
                        {vt.gap ? ' · Gap' : ''}
                      </p>
                    </div>

                    <div className="flex -space-x-2" aria-hidden="true">
                      {vt.members.slice(0, 3).map((init, idx) => (
                        <span
                          key={`${vt.id}-${init}`}
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ring-2 ring-white ${AVATAR_TONES[idx % AVATAR_TONES.length]}`}
                        >
                          {init}
                        </span>
                      ))}
                      {vt.assigned > 3 && (
                        <span className="flex h-7 items-center justify-center rounded-full border border-[#C3CCD9] bg-[#F7F8FB] px-1.5 text-[10px] font-bold tabular-nums text-[#1B2A4E] ring-2 ring-white">
                          +{vt.assigned - 3}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
