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
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox" aria-label="Switch preview role" className="flex min-h-11 items-center gap-1 rounded-full border border-p-line bg-white px-3 text-p-body font-semibold text-p-navy">
        <span className="max-w-[72px] truncate">{role.shortLabel}</span>
        <ChevronDown className="h-4 w-4 text-p-quiet" aria-hidden="true" />
      </button>
      {open && (
        <ul role="listbox" aria-label="Switch preview role" className="absolute right-0 z-50 mt-2 max-h-[340px] w-[260px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-p-card border border-p-line bg-white p-2 shadow-lg">
          {ROLES.map((r) => (
            <li key={r.id}>
              <button type="button" role="option" aria-selected={r.id === roleId} onClick={() => pick(r.id)} className={`flex min-h-11 w-full items-center rounded-p-ctl px-3 text-left text-p-label font-semibold ${r.id === roleId ? 'bg-p-soft-lemon text-p-navy' : 'text-p-text hover:bg-p-page'}`}>
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
