import { useState } from 'react';
import { Layers, Users } from 'lucide-react';
import { Modal, ProgressRing, StatusPill } from '../components/ui';

interface GroupRecord {
  id: string;
  name: string;
  type: 'Homecell' | 'Department' | 'Ministry';
  branch: string;
  leader: string;
  membersCount: number;
  schedule: string;
  attendanceRate: number;
  members: string[];
}

const GROUPS: GroupRecord[] = [
  {
    id: 'g1',
    name: 'Nhyiaeso Cell 3',
    type: 'Homecell',
    branch: 'Ahodwo (Main)',
    leader: 'Yaw Adjei',
    membersCount: 16,
    schedule: 'Wed · 6:30 PM',
    attendanceRate: 88,
    members: ['Ama Owusu', 'Yaw Boakye', 'Beatrice Amponsah', 'Comfort Osei'],
  },
  {
    id: 'g2',
    name: 'Praise & Worship',
    type: 'Department',
    branch: 'Ahodwo (Main)',
    leader: 'Ama Owusu',
    membersCount: 34,
    schedule: 'Sat · 4:00 PM',
    attendanceRate: 94,
    members: ['Ama Owusu', 'Grace Addo', 'Samuel Ofori', 'Lydia Mensah'],
  },
  {
    id: 'g3',
    name: 'Akwaaba Team',
    type: 'Ministry',
    branch: 'All 9 locations',
    leader: 'Efua Mensah',
    membersCount: 28,
    schedule: 'Sun · 7:45 AM',
    attendanceRate: 91,
    members: ['Efua Mensah', 'Kwabena Boateng', 'Mercy Frimpong'],
  },
  {
    id: 'g4',
    name: 'Sherfields',
    type: 'Ministry',
    branch: 'Ahodwo (Main)',
    leader: 'Abena Serwaa',
    membersCount: 14,
    schedule: 'Sun · 1:00 PM',
    attendanceRate: 95,
    members: ['Abena Serwaa', 'Daniel Mensah', 'Osei Tutu'],
  },
  {
    id: 'g5',
    name: 'Media Team',
    type: 'Department',
    branch: 'All 9 locations',
    leader: 'Yaw Boakye',
    membersCount: 22,
    schedule: 'Sat · 2:00 PM',
    attendanceRate: 86,
    members: ['Yaw Boakye', 'Kofi Agyemang', 'Emmanuel Sarpong'],
  },
  {
    id: 'g6',
    name: 'Ayeduase Campus',
    type: 'Homecell',
    branch: 'Branch 2',
    leader: 'Kofi Agyemang',
    membersCount: 19,
    schedule: 'Fri · 7:00 PM',
    attendanceRate: 82,
    members: ['Kofi Agyemang', 'Kwame Mensah', 'Priscilla Amoah'],
  },
];

export function GroupsPage() {
  const [filterType, setFilterType] = useState<'All' | GroupRecord['type']>('All');
  const [selected, setSelected] = useState<GroupRecord | null>(null);

  const visible =
    filterType === 'All' ? GROUPS : GROUPS.filter((g) => g.type === filterType);

  return (
    <div className="space-y-6">
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <Layers className="h-5 w-5" />
            </span>
            <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
              Groups &amp; Departments
            </h2>
            <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
              Sample data
            </span>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-full bg-white/12 p-1">
            {(['All', 'Homecell', 'Department', 'Ministry'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-bold transition-colors ${
                  filterType === t
                    ? 'bg-[#A6CE39] text-[#1B2A4E]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelected(g)}
            className="gf-card gf-card-hover flex flex-col gap-4 p-6 text-left"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <StatusPill label={g.type} variant="info" />
                <h3 className="mt-3 text-[17px] font-bold text-[#1B2A4E]">
                  {g.name}
                </h3>
                <p className="text-[13px] text-[#8A919A]">{g.branch}</p>
              </div>
              <ProgressRing
                value={g.attendanceRate}
                size={56}
                strokeWidth={5}
                progressColor="#A6CE39"
              />
            </div>

            <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3 text-[13px]">
              <span className="font-semibold text-[#1B2A4E]">{g.leader}</span>
              <span className="inline-flex items-center gap-1.5 font-bold tabular-nums text-[#363F48]">
                <Users className="h-4 w-4 text-[#8A919A]" />
                {g.membersCount}
              </span>
            </div>

            <p className="text-xs font-medium text-[#8A919A]">{g.schedule}</p>
          </button>
        ))}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        eyebrow="Groups & Departments"
        icon={<Users className="h-5 w-5" />}
        title={selected?.name ?? 'Group'}
        description={
          selected ? `${selected.type} · ${selected.branch} · ${selected.schedule}` : undefined
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] p-4">
              <div>
                <p className="text-xs text-[#8A919A]">Leader</p>
                <p className="text-[15px] font-bold text-[#1B2A4E]">
                  {selected.leader}
                </p>
              </div>
              <ProgressRing
                value={selected.attendanceRate}
                size={56}
                strokeWidth={5}
                progressColor="#A6CE39"
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-[#8A919A]">
                Sample roster ({selected.membersCount} total)
              </p>
              <div className="flex flex-wrap gap-2">
                {selected.members.map((m) => (
                  <StatusPill key={m} label={m} variant="neutral" />
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
