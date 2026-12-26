import { useComms, creditLeft } from '../../comms/store';
import { isCurrent, sortForFeed, visibleTo } from '../../comms/announcements';
import { getDirectory } from '../../comms/directory';
import { useSettingValue } from '../../settings/useProcessRules';
import {
  AlertCircle,
  Plus,
  Send,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { careCtx, useCare } from '../../care/store';
import { myCareCounts } from '../../care/counts';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

interface CareZoneProps {
  loading: boolean;
  onActionToast: (message: string) => void;
  onNavigate: (path: string) => void;
}

export function CareZone({ loading, onActionToast, onNavigate }: CareZoneProps) {
  const { store, user } = useComms();
  const { user: me } = useSettings();
  const { store: careStore } = useCare();
  const care = myCareCounts(me, careStore, careCtx());
  const nowIso = new Date().toISOString();
  const notices = sortForFeed(visibleTo(store.announcements, user, getDirectory()).filter((a) => isCurrent(a, nowIso))).slice(0, 3);
  const lowAt = useSettingValue<number>('comm.lowCredit');
  const credit = creditLeft(store);
  const isLowSms = credit < lowAt;
  const month = new Date().toISOString().slice(0, 7);
  const sentThisMonth = store.log.deliveries.filter((d) => d.channel === 'sms' && d.status === 'Sent' && d.at.startsWith(month)).length;
  const next = store.log.campaigns.filter((c) => c.status === 'Scheduled' && c.sendAt).sort((a, b) => a.sendAt!.localeCompare(b.sendAt!))[0];

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
      {/* My care: personal counts only. Names and requests stay inside Prayer and care. */}
      {loading ? (
        <CardSkeleton className="h-[320px]" />
      ) : (
        <section id="card-prayer-requests" className="gf-dash-card flex flex-col justify-between p-6" data-my-care-counts>
          <div>
            <CardHeader title="My care" />
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ['Prayer requests', care.requests],
                  ['Cases', care.cases],
                ] as const
              ).map(([label, n]) => (
                <div key={label} className="rounded-[14px] bg-[#F4F6FA] p-3.5">
                  <p className="text-[24px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{n}</p>
                  <p className="mt-1 text-[11.5px] font-semibold text-[#5C636B]">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[13px] text-[#5C636B]">{care.due ? `${care.due} need${care.due === 1 ? 's' : ''} a next step today.` : 'No one is waiting on you today.'}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/care')}
            className="mt-4 w-full rounded-full border border-[#C3CCD9] bg-[#F7F8FB] py-2 text-[12.5px] font-semibold text-[#1B2A4E] transition-colors hover:bg-[#E8ECF5]"
          >
            Open my care
          </button>
        </section>
      )}

      {/* Messages (Mnotify SMS) */}
      {loading ? (
        <CardSkeleton className="h-[320px]" />
      ) : (
        <section id="card-sms-credit" className="gf-dash-card flex flex-col justify-between p-6">
          <div>
            <CardHeader
              title="Messages"
              action={
                isLowSms ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E5534B] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                    <AlertCircle className="h-3 w-3" />
                    Low
                  </span>
                ) : undefined
              }
            />

            <div
              className={`rounded-[12px] border p-4 ${
                isLowSms
                  ? 'border-[#E5534B]/30 bg-[#E5534B]/[0.08]'
                  : 'border-[#C9D2E0] bg-[#F7F8FB]'
              }`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8A919A]">
                SMS credits
              </span>
              <p className="mt-1 text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                {credit.toLocaleString()}
              </p>
            </div>

            <div className="mt-3 space-y-2.5 text-[12px]">
              <div className="gf-dash-tile flex items-center justify-between px-3.5 py-2.5">
                <span className="font-medium text-[#5C636B]">SMS sent this month</span>
                <span className="font-bold tabular-nums text-[#1B2A4E]">
                  {sentThisMonth.toLocaleString()}
                </span>
              </div>
              <div className="gf-dash-tile px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[#8A919A]">
                  Next scheduled
                </p>
                <p className="mt-0.5 font-semibold text-[#1B2A4E]">
                  {next ? `${next.audienceLabel} · ${new Date(next.sendAt!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Nothing scheduled'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/communication/messages/new')}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] py-2 text-[12.5px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
          >
            <Send className="h-3.5 w-3.5" />
            Compose
          </button>
        </section>
      )}

      {/* Announcements */}
      {loading ? (
        <CardSkeleton className="h-[320px]" />
      ) : (
        <section className="gf-dash-card flex flex-col justify-between p-6">
          <div>
            <CardHeader title="Announcements" />

            <ul className="divide-y divide-[#D6DCE8]">
              {notices.length === 0 && <li className="py-3 text-[12.5px] text-[#5C636B]">No announcements right now.</li>}
              {notices.map((notice) => (
                <li key={notice.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('/communication/announcements')}
                    className="flex min-h-[56px] w-full flex-col justify-center py-2.5 text-left transition-colors hover:bg-[#F7F8FB]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#1B2A4E] px-2 py-0.5 text-[10px] font-bold text-[#A6CE39]">
                        {new Date(notice.publishAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      </span>
                      <span className="truncate text-[10.5px] font-medium text-[#8A919A]">
                        {notice.pinned ? 'Pinned · ' : ''}
                        {notice.audienceLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12.5px] font-semibold text-[#1B2A4E]">
                      {notice.title}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/communication/announcements/new')}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#1B2A4E] py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#2B4373]"
          >
            <Plus className="h-3.5 w-3.5" />
            Post notice
          </button>
        </section>
      )}
    </div>
  );
}
