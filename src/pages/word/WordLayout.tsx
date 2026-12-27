import { NavLink, Outlet } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { FeatureGate } from '../../components/settings/FeatureGate';

const TABS = [
  { to: '/word', label: 'Calendar', end: true },
  { to: '/word/devotionals', label: 'Devotionals' },
  { to: '/word/verses', label: 'Memory verses' },
  { to: '/word/plans', label: 'Reading plans' },
  { to: '/word/library', label: 'Library' },
  { to: '/word/questions', label: 'Questions' },
  { to: '/word/insights', label: 'Insights' },
];

/**
 * Desktop shell for Daily Word management.
 * Follows the approved Gracefields CMS layout: white top tab bar, 1px solid #DDE0E6,
 * 24px gaps, soft teal (#E1F3F1) accent, only content scrolls.
 */
export function WordLayout() {
  return (
    <FeatureGate feature="dailyWord">
      <div className="flex min-h-0 flex-1 flex-col bg-[#F5F6F8]">
        <header className="shrink-0 border-b border-[#DDE0E6] bg-white px-6 pt-5">
          <div className="flex flex-wrap items-center gap-3 pb-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E1F3F1] text-[#1B2A4E]">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[20px] font-bold text-[#1B2A4E]">Daily Word</h1>
              <p className="text-[13px] text-[#5C636B]">
                Prepare devotionals, memory verses, and Bible readings. Private reading is never visible by name.
              </p>
            </div>
          </div>

          <nav aria-label="Daily Word sections" className="-mb-px flex gap-6 overflow-x-auto">
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `shrink-0 border-b-2 pb-3 text-[14px] font-semibold transition-colors ${
                    isActive
                      ? 'border-[#1B2A4E] text-[#1B2A4E]'
                      : 'border-transparent text-[#5C636B] hover:text-[#1B2A4E]'
                  }`
                }
              >
                {tab.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-[1280px] space-y-6">
            <Outlet />
          </div>
        </div>
      </div>
    </FeatureGate>
  );
}
