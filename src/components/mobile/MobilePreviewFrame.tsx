import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

const MOBILE_TABS = [
  { label: 'Akwaaba', path: '/mobile/akwaaba' },
  { label: 'Outreach', path: '/mobile/outreach' },
  { label: 'Roll call', path: '/mobile/rollcall' },
  { label: 'Member', path: '/mobile/member' },
];

export function MobilePreviewFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-6 py-2">
      {/* Quick switcher between the 4 mobile views */}
      <nav
        aria-label="Mobile screen switcher"
        className="gf-soft-shadow inline-flex flex-wrap items-center justify-center gap-1 rounded-full bg-white p-1.5"
      >
        {MOBILE_TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            className={({ isActive }) =>
              `min-h-[38px] rounded-full px-4 py-2 text-[13px] font-bold transition-colors ${
                isActive
                  ? 'bg-[#1B2A4E] text-white'
                  : 'text-[#8A919A] hover:text-[#1B2A4E]'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      {/* 390px phone-first viewport container */}
      <div
        className="w-full max-w-[390px] overflow-hidden rounded-[32px] bg-[#F4F6FA] ring-8 ring-[#1B2A4E]/10"
        style={{ boxShadow: '0 20px 50px rgba(27, 42, 78, 0.14)' }}
      >
        {children}
      </div>
    </div>
  );
}
