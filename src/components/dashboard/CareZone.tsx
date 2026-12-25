import { useComms, creditLeft } from '../../comms/store';
import { isCurrent, sortForFeed, visibleTo } from '../../comms/announcements';
import { getDirectory } from '../../comms/directory';
import { useSettingValue } from '../../settings/useProcessRules';
import {
  AlertCircle,
  HeartHandshake,
  Lock,
  Plus,
  Send,
} from 'lucide-react';
import {
  PASTORAL_CARE_CASES,
  PRAYER_SUMMARY,
} from '../../data/operationsData';
import { CardHeader, CardSkeleton } from './ZonePrimitives';

interface CareZoneProps {
  loading: boolean;
  onActionToast: (message: string) => void;
  onNavigate: (path: string) => void;
}

export function CareZone({ loading, onActionToast, onNavigate }: CareZoneProps) {
  const { store, user } = useComms();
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
      {/* Prayer requests */}
      {loading ? (
        <CardSkeleton className="h-[320px]" />
      ) : (
        <section id="card-prayer-requests" className="gf-dash-card flex flex-col justify-between p-6">
          <div>
            <CardHeader
              title="Prayer requests"
              action={
                <span className="rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#3F5D0A]">
                  +{PRAYER_SUMMARY.newThisWeek}
                </span>
              }
            />

            <div className="mb-3 flex flex-wrap gap-1.5">
              {PRAYER_SUMMARY.categories.map((cat) => (
                <span
                  key={cat.label}
                  className="rounded-full border border-[#C9D2E0] bg-[#F7F8FB] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#2B4373]"
                >
                  {cat.label} {cat.count}
                </span>
              ))}
            </div>

            <ul className="divide-y divide-[#D6DCE8]">
              {PRAYER_SUMMARY.latestPublic.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('/prayer')}
                    className="flex min-h-[56px] w-full flex-col justify-center py-2 text-left transition-colors hover:bg-[#F7F8FB]"
                  >
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#1B2A4E]">
                        {item.requester}
                      </span>
                      <span className="text-[10.5px] font-medium text-[#8A919A]">
                        {item.date}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11.5px] text-[#5C636B]">
                      {item.excerpt}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#D6DCE8] pt-3 text-[12px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#2B4373]">
              <Lock className="h-3.5 w-3.5" />
              {PRAYER_SUMMARY.privateCount} private
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/prayer')}
              className="font-semibold text-[#1B2A4E] hover:underline"
            >
              Open queue
            </button>
          </div>
        </section>
      )}

      {/* Pastoral care */}
      {loading ? (
        <CardSkeleton className="h-[320px]" />
      ) : (
        <section className="gf-dash-card flex flex-col justify-between p-6">
          <div>
            <CardHeader title="Pastoral care" />

            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
                <HeartHandshake className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                  {PASTORAL_CARE_CASES.reduce((s, c) => s + c.count, 0)}
                </p>
                <p className="mt-1 text-[11.5px] font-semibold text-[#8A919A]">
                  Open cases
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {PASTORAL_CARE_CASES.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => onNavigate('/prayer')}
                  className={`flex items-center justify-between rounded-[12px] border border-[#C9D2E0] px-3.5 py-2.5 text-[12px] font-semibold transition-opacity hover:opacity-85 ${c.bg} ${c.text}`}
                >
                  <span>{c.label}</span>
                  <span className="font-bold tabular-nums">{c.count}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/prayer')}
            className="mt-4 w-full rounded-full border border-[#C3CCD9] bg-[#F7F8FB] py-2 text-[12.5px] font-semibold text-[#1B2A4E] transition-colors hover:bg-[#E8ECF5]"
          >
            See all cases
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
