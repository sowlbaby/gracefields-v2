import { useState } from 'react';
import { Building2, Church, Copy, LucideIcon, Smartphone } from 'lucide-react';
import { useSettingValue } from '../../settings/useProcessRules';
import { scopeName } from '../../settings/branches';
import { useMemberAccount } from '../../member/useMemberApp';
import { Illustration } from '../../components/pwa';
import { Note, card } from '../../components/member/memberUi';

const iconFor = (line: string): LucideIcon => (/^momo/i.test(line) ? Smartphone : /^bank/i.test(line) ? Building2 : Church);

/**
 * M8: until online giving is approved and live, members see the church's approved ways to give, set by Treasury.
 * The app never asks for a MoMo PIN and never stores card details.
 */
export function WaysToGiveTab() {
  const a = useMemberAccount();
  const ways = useSettingValue<string[]>('portal.waysToGive', scopeName(a.branchId)) ?? [];
  const [note, setNote] = useState('');
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote('Copied.');
    } catch {
      setNote(text);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-give>
      <div className="flex items-end justify-between gap-3 overflow-hidden rounded-p-hero bg-p-soft-lemon px-5 pt-5">
        <div className="pb-5">
          <p className="text-p-title font-bold text-p-navy">Ways to give</p>
          <p className="text-p-label font-medium text-p-navy">Approved by the church Treasury</p>
        </div>
        <Illustration name="offering" large className="h-[96px] w-auto max-w-[40%]" />
      </div>
      {note && <Note>{note}</Note>}
      <ul className="space-y-3">
        {ways.map((w) => {
          const [kind, ...rest] = w.split(':');
          const raw = rest.join(':').trim();
          const detail = raw.charAt(0).toUpperCase() + raw.slice(1);
          const Icon = iconFor(w);
          return (
            <li key={w} className={`${card} flex items-center gap-3 p-4`} data-way={kind.trim().toLowerCase()}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-lemon text-p-navy"><Icon className="h-6 w-6" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-p-lead font-semibold text-p-navy">{detail ? kind.trim() : w}</p>
                {detail && <p className="text-p-body text-p-text [overflow-wrap:anywhere]">{detail}</p>}
              </div>
              {detail && /\d{4}/.test(detail) && (
                <button type="button" onClick={() => void copy(detail)} aria-label={`Copy ${kind.trim()} details`} className="p-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-p-line text-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy">
                  <Copy className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-p-label font-medium text-p-quiet">The church never asks for your MoMo PIN. Put your name and membership number in the reference so your gift is recorded.</p>
    </div>
  );
}
