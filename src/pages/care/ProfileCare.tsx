import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { HeartHandshake } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { careAbout } from '../../care/profile';
import { careCtx, useCare } from '../../care/store';

/** Shown only to people with access to a record about this person. Nothing at all otherwise. */
export function ProfileCare({ personId, personName }: { personId: string; personName: string }) {
  const { user } = useSettings();
  const { store } = useCare();
  const rows = useMemo(() => careAbout(user, store, { ...careCtx(), grants: store.grants }, { id: personId, fullName: personName }), [user, store, personId, personName]);
  if (!rows.length) return null;
  return (
    <div className="gf-card space-y-3 p-6" data-profile-care>
      <h3 className="flex items-center gap-2 text-[15.5px] font-bold text-[#1B2A4E]">
        <HeartHandshake className="h-4 w-4" aria-hidden="true" /> Care
      </h3>
      <p className="text-[12.5px] text-[#5C636B]">Only what you care for. Notes stay inside Prayer and care.</p>
      <ul className="divide-y divide-[#EEF0F4]">
        {rows.map((r) => (
          <li key={r.ref}>
            <Link to={r.path} className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-[13.5px]" data-profile-care-row={r.ref}>
              <span className="font-bold text-[#1B2A4E]">{r.label}</span>
              <span className="text-[12.5px] text-[#5C636B]">{r.status}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
