import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { ROLES } from '../../config/roles';
import { UserRoleId } from '../../types';

/** The prototype's preview role switcher, kept in the member app so testers can leave it. */
export function PreviewRolePicker() {
  const { role, roleId, setRoleId } = useAuthRole();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const pick = (id: UserRoleId) => {
    setRoleId(id);
    setOpen(false);
    navigate(ROLES.find((r) => r.id === id)?.defaultPath ?? '/');
  };
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox" aria-label="Switch preview role" className="flex min-h-[44px] items-center gap-1 rounded-full border border-[#DDE0E6] bg-white px-3 text-[15px] font-semibold text-[#1B2A4E]">
        <span className="max-w-[72px] truncate">{role.shortLabel}</span>
        <ChevronDown className="h-4 w-4 text-[#8A919A]" aria-hidden="true" />
      </button>
      {open && (
        <ul role="listbox" aria-label="Switch preview role" className="absolute right-0 z-50 mt-2 max-h-[340px] w-[260px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-[16px] border border-[#DDE0E6] bg-white p-2 shadow-lg">
          {ROLES.map((r) => (
            <li key={r.id}>
              <button type="button" role="option" aria-selected={r.id === roleId} onClick={() => pick(r.id)} className={`flex min-h-[44px] w-full items-center rounded-[12px] px-3 text-left text-[14px] font-semibold ${r.id === roleId ? 'bg-[#F1F8E0] text-[#1B2A4E]' : 'text-[#363F48] hover:bg-[#F2F4F8]'}`}>
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
