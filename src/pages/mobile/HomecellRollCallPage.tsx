import { useState } from 'react';
import { Check, CloudOff, Wifi } from 'lucide-react';
import { MobilePreviewFrame } from '../../components/mobile/MobilePreviewFrame';

type MarkStatus = 'Present' | 'Absent' | 'Excused';

interface CellMember {
  id: string;
  name: string;
  initials: string;
  status: MarkStatus;
}

const INITIAL_CELL: CellMember[] = [
  { id: 'c1', name: 'Ama Owusu', initials: 'AO', status: 'Present' },
  { id: 'c2', name: 'Yaw Boakye', initials: 'YB', status: 'Present' },
  { id: 'c3', name: 'Beatrice Amponsah', initials: 'BA', status: 'Absent' },
  { id: 'c4', name: 'Comfort Osei', initials: 'CO', status: 'Excused' },
  { id: 'c5', name: 'Kwame Boateng', initials: 'KB', status: 'Present' },
  { id: 'c6', name: 'Lydia Mensah', initials: 'LM', status: 'Present' },
];

export function HomecellRollCallPage() {
  const [members, setMembers] = useState<CellMember[]>(INITIAL_CELL);
  const [offlineMode, setOfflineMode] = useState(true);
  const [synced, setSynced] = useState(false);

  const presentCount = members.filter((m) => m.status === 'Present').length;
  const absentCount = members.filter((m) => m.status === 'Absent').length;
  const excusedCount = members.filter((m) => m.status === 'Excused').length;

  const setStatus = (id: string, status: MarkStatus) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status } : m)),
    );
    setSynced(false);
  };

  return (
    <MobilePreviewFrame>
      <div className="min-h-[720px] flex flex-col">
        <header className="gf-hero-gradient px-6 pt-8 pb-6 text-white">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[18px] font-bold text-white">
                Nhyiaeso Cell 3
              </h2>
              <p className="text-xs text-white/75">
                Wed, 23 Dec · Sample data
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOfflineMode((prev) => !prev)}
              className="rounded-full bg-white/14 px-3 py-1.5 text-xs font-bold text-white"
            >
              {offlineMode ? 'Offline' : 'Online'}
            </button>
          </div>
        </header>

        {/* Works offline banner */}
        <div
          className={`flex items-center gap-2.5 px-5 py-2.5 text-xs font-bold ${
            offlineMode
              ? 'bg-[#F0A23B]/[0.18] text-[#78350F]'
              : 'bg-[#3BA776]/[0.14] text-[#246E4C]'
          }`}
        >
          {offlineMode ? (
            <>
              <CloudOff className="h-4 w-4 shrink-0" />
              Works offline · Saved locally until sync
            </>
          ) : (
            <>
              <Wifi className="h-4 w-4 shrink-0" />
              Connected · Ready to sync
            </>
          )}
        </div>

        {/* Summary pills */}
        <div className="grid grid-cols-3 gap-2.5 px-4 pt-4">
          <div className="gf-card py-3 text-center">
            <p className="tabular-nums text-[20px] font-bold text-[#246E4C]">
              {presentCount}
            </p>
            <p className="text-xs font-medium text-[#8A919A]">Present</p>
          </div>
          <div className="gf-card py-3 text-center">
            <p className="tabular-nums text-[20px] font-bold text-[#A42E27]">
              {absentCount}
            </p>
            <p className="text-xs font-medium text-[#8A919A]">Absent</p>
          </div>
          <div className="gf-card py-3 text-center">
            <p className="tabular-nums text-[20px] font-bold text-[#945B12]">
              {excusedCount}
            </p>
            <p className="text-xs font-medium text-[#8A919A]">Excused</p>
          </div>
        </div>

        {/* Roll call list */}
        <ul className="flex-1 space-y-3 p-4">
          {members.map((m) => (
            <li key={m.id} className="gf-card p-3.5">
              <div className="flex items-center gap-3 pb-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8ECF5] text-xs font-bold text-[#1B2A4E]">
                  {m.initials}
                </span>
                <p className="truncate text-[14px] font-bold text-[#1B2A4E]">
                  {m.name}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['Present', 'Absent', 'Excused'] as MarkStatus[]).map((st) => {
                  const active = m.status === st;
                  const activeClass =
                    st === 'Present'
                      ? 'bg-[#3BA776] text-white'
                      : st === 'Absent'
                        ? 'bg-[#E5534B] text-white'
                        : 'bg-[#F0A23B] text-white';
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(m.id, st)}
                      className={`min-h-[44px] rounded-full text-xs font-bold transition-colors ${
                        active ? activeClass : 'bg-[#F2F4F8] text-[#363F48]'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>

        <div className="p-4 pt-1">
          <button
            type="button"
            onClick={() => setSynced(true)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"
          >
            {synced ? (
              <>
                <Check className="h-4 w-4" strokeWidth={3} />
                {offlineMode ? 'Saved offline' : 'Synced to church'}
              </>
            ) : offlineMode ? (
              'Save roll call offline'
            ) : (
              'Submit roll call'
            )}
          </button>
        </div>
      </div>
    </MobilePreviewFrame>
  );
}
