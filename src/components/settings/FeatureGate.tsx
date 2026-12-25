import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PowerOff } from 'lucide-react';
import { useFeatureHere, useMenuScope } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { FEATURE_MAP } from '../../settings/features';

/**
 * Shows a screen only when its feature is on for the person's branch. Typing the address of a
 * switched off feature lands here instead; the records are kept and return when it is turned on.
 * The server must refuse the same requests.
 */
export function FeatureGate({ feature, children }: { feature: string; children: ReactNode }) {
  const on = useFeatureHere(feature);
  const scope = useMenuScope();
  if (on) return <>{children}</>;
  const f = FEATURE_MAP[feature];
  return (
    <div className="mx-auto max-w-[640px] py-10">
      <section className="rounded-2xl border border-[#D3D8E0] bg-white p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E8ECF5] text-[#2B4373]">
          <PowerOff className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-[20px] font-bold text-[#1B2A4E]">{f?.name ?? 'This feature'} is switched off for {scopeName(scope)}</h1>
        <p className="mt-2 text-[14px] text-[#5C636B]">
          Nothing has been deleted. Records come back as they were when an administrator turns it on again in Settings.
        </p>
        <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-[12px] bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373]">
          Back to the dashboard
        </Link>
      </section>
    </div>
  );
}
