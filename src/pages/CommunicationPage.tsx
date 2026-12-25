import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react';
import { BRANCHES } from '../data/mockData';
import { FormField, StatusPill, inputBaseClasses } from '../components/ui';
import { useSettingValue } from '../settings/useProcessRules';
import { useSettings } from '../context/SettingsContext';
import { integrationOf } from '../settings/system';
import { inQuietHours } from '../settings/modules';

type CommTab = 'compose' | 'templates' | 'history';

interface AudienceOption {
  id: string;
  label: string;
  count: number;
}

interface SmsTemplate {
  id: string;
  title: string;
  category: string;
  body: string;
}

interface SentSmsRecord {
  id: string;
  date: string;
  audience: string;
  preview: string;
  recipients: number;
  costGhs: number;
  status: 'Delivered' | 'Scheduled' | 'Sending' | 'Awaiting approval';
}

const SMS_RATE_GHS = 0.4;

const AUDIENCES: AudienceOption[] = [
  { id: 'all', label: 'All members', count: 2840 },
  { id: 'branch', label: 'Selected branch', count: 920 },
  { id: 'absentees', label: 'Absentees (2+ wks)', count: 146 },
  { id: 'visitors', label: 'First-time visitors', count: 38 },
  { id: 'nmc', label: 'New Members Class', count: 64 },
];

const TEMPLATES: SmsTemplate[] = [
  {
    id: 'tpl-1',
    title: 'Welcome visitor',
    category: 'Akwaaba',
    body: 'Akwaaba {{first_name}}! Thank you for worshipping with Gracefields Chapel at {{service}}. We pray you felt at home. See you next Sunday!',
  },
  {
    id: 'tpl-2',
    title: 'Follow up reminder',
    category: 'Outreach',
    body: 'Hi {{first_name}}, we missed seeing you at {{service}} this week. Our pastoral team is praying with you. Reach us anytime.',
  },
  {
    id: 'tpl-3',
    title: 'Duty roster',
    category: 'Services',
    body: 'Dear {{first_name}}, friendly reminder that you are on duty for {{service}}. Please arrive 30 minutes early for briefing.',
  },
  {
    id: 'tpl-4',
    title: 'Birthday greeting',
    category: 'Care',
    body: 'Happy Birthday {{first_name}}! Gracefields Chapel celebrates you today. May God bless your new year with grace and peace.',
  },
];

const INITIAL_HISTORY: SentSmsRecord[] = [
  {
    id: 'sms-1',
    date: '21 Dec 2026 · 08:15',
    audience: 'Absentees (2+ wks)',
    preview: 'Hi {{first_name}}, we missed seeing you at Multiplied Grace Service...',
    recipients: 146,
    costGhs: 58.4,
    status: 'Delivered',
  },
  {
    id: 'sms-2',
    date: '20 Dec 2026 · 13:40',
    audience: 'First-time visitors',
    preview: 'Akwaaba {{first_name}}! Thank you for worshipping with Gracefields Chapel...',
    recipients: 38,
    costGhs: 15.2,
    status: 'Delivered',
  },
  {
    id: 'sms-3',
    date: '19 Dec 2026 · 17:00',
    audience: 'Ahodwo (Main) · Duty roster',
    preview: 'Dear {{first_name}}, reminder that you are serving on Sunday 20 Dec...',
    recipients: 52,
    costGhs: 20.8,
    status: 'Delivered',
  },
  {
    id: 'sms-4',
    date: '24 Dec 2026 · 07:00',
    audience: 'All members',
    preview: 'Merry Christmas from Gracefields Chapel! Join Charis Watch Night...',
    recipients: 2840,
    costGhs: 1136,
    status: 'Scheduled',
  },
];

export function CommunicationPage() {
  const [activeTab, setActiveTab] = useState<CommTab>('compose');
  const [audienceId, setAudienceId] = useState('visitors');
  const [selectedBranchId, setSelectedBranchId] = useState('ahodwo');
  const [senderId, setSenderId] = useState('Gracefields');
  const [message, setMessage] = useState(TEMPLATES[0].body);
  const [history, setHistory] = useState<SentSmsRecord[]>(INITIAL_HISTORY);
  const [toast, setToast] = useState<string | null>(null);

  const selectedBranch =
    BRANCHES.find((b) => b.id === selectedBranchId) || BRANCHES[1];
  const currentAudience =
    AUDIENCES.find((a) => a.id === audienceId) || AUDIENCES[0];
  const recipientCount =
    audienceId === 'branch' ? selectedBranch.membersCount : currentAudience.count;
  // Settings > Communication: large sends wait for approval; sends in quiet hours wait until they end.
  const settingBranch = audienceId === 'branch' ? selectedBranch.id : undefined;
  const approvalAbove = useSettingValue<number>('comm.bulkApproval', settingBranch);
  const quietStart = useSettingValue<string>('comm.quietStart', settingBranch);
  const quietEnd = useSettingValue<string>('comm.quietEnd', settingBranch);
  const needsApproval = recipientCount > approvalAbove;
  const nowTime = new Date().toTimeString().slice(0, 5);
  const quietNow = inQuietHours(nowTime, quietStart, quietEnd);
  const segments = Math.max(1, Math.ceil(message.length / 160));
  const estimatedCost = recipientCount * segments * SMS_RATE_GHS;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const handleInsertTag = (tag: string) => {
    setMessage((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${tag}`);
  };

  const handleUseTemplate = (tpl: SmsTemplate) => {
    setMessage(tpl.body);
    setActiveTab('compose');
    showToast(`Loaded "${tpl.title}" template.`);
  };

  const { state: settingsState } = useSettings();
  const smsConnected = integrationOf(settingsState, 'mnotify').connected;

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !smsConnected) return;
    const label =
      audienceId === 'branch' ? selectedBranch.name : currentAudience.label;
    const record: SentSmsRecord = {
      id: `sms-${Date.now()}`,
      date: quietNow && !needsApproval ? `Goes out at ${quietEnd}` : '22 Dec 2026 · Just now',
      audience: label,
      preview: message.trim().slice(0, 72) + (message.length > 72 ? '...' : ''),
      recipients: recipientCount,
      costGhs: estimatedCost,
      status: needsApproval ? 'Awaiting approval' : quietNow ? 'Scheduled' : 'Delivered',
    };
    setHistory((prev) => [record, ...prev]);
    setActiveTab('history');
    showToast(
      needsApproval
        ? `More than ${approvalAbove.toLocaleString('en-GH')} recipients, so this SMS waits for approval.`
        : quietNow
          ? `Quiet hours until ${quietEnd}. The SMS goes out then.`
          : `Queued SMS to ${recipientCount.toLocaleString('en-GH')} recipients.`,
    );
  };

  return (
    <div className="space-y-6">
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <MessageSquare className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
                  Communication
                </h2>
                <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
                  Sample data
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-white/75">
                Mnotify SMS composer, templates, and delivery log
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {toast && (
              <span className="inline-flex items-center gap-2 rounded-full bg-[#A6CE39] px-4 py-2 text-[13px] font-bold text-[#1B2A4E]">
                <CheckCircle2 className="h-4 w-4" />
                {toast}
              </span>
            )}
            <div className="rounded-full bg-white/12 px-4 py-2 text-[13px] font-semibold text-white tabular-nums">
              Balance: GHS 1,840.00
            </div>
          </div>
        </div>
      </section>

      {/* Pill tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'compose', label: 'Compose' },
            { id: 'templates', label: 'Templates', count: TEMPLATES.length },
            { id: 'history', label: 'History', count: history.length },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-[13px] font-semibold transition-colors ${
                active
                  ? 'bg-[#1B2A4E] text-white'
                  : 'bg-white text-[#5C636B] shadow-[0_4px_14px_rgba(27,42,78,0.05)] hover:bg-[#E8ECF5] hover:text-[#1B2A4E]'
              }`}
            >
              <span>{tab.label}</span>
              {'count' in tab && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'bg-[#F2F4F8] text-[#1B2A4E]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Compose */}
      {activeTab === 'compose' && (
        <form
          onSubmit={handleSend}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <section className="gf-card space-y-5 p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                Mnotify SMS composer
              </h3>
              <StatusPill label="Sender ID ready" variant="active" />
            </div>

            <div className="space-y-2">
              <span className="block text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#2B4373]">
                Audience
              </span>
              <div className="flex flex-wrap gap-2">
                {AUDIENCES.map((aud) => (
                  <button
                    key={aud.id}
                    type="button"
                    onClick={() => setAudienceId(aud.id)}
                    className={`min-h-[38px] rounded-full px-4 text-xs font-semibold transition-colors ${
                      audienceId === aud.id
                        ? 'bg-[#1B2A4E] text-white shadow-[0_4px_12px_rgba(27,42,78,0.18)]'
                        : 'border border-[#E3E8F2] bg-[#F6F8FC] text-[#363F48] hover:bg-[#E8ECF5]'
                    }`}
                  >
                    {aud.label}
                  </button>
                ))}
              </div>
            </div>

            {audienceId === 'branch' && (
              <FormField label="Choose branch" id="sms-branch">
                <select
                  id="sms-branch"
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className={inputBaseClasses}
                >
                  {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.membersCount} members)
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            <FormField label="Sender ID" id="sms-sender">
              <input
                id="sms-sender"
                type="text"
                maxLength={11}
                value={senderId}
                onChange={(e) => setSenderId(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="sms-body"
                  className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#2B4373]"
                >
                  Message
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleInsertTag('{{first_name}}')}
                    className="rounded-full bg-[#F1F8E0] px-3 py-1 text-xs font-bold text-[#1B2A4E] hover:bg-[#A6CE39]"
                  >
                    + {'{{first_name}}'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInsertTag('{{service}}')}
                    className="rounded-full bg-[#E8ECF5] px-3 py-1 text-xs font-bold text-[#1B2A4E] hover:bg-[#d8e0ef]"
                  >
                    + {'{{service}}'}
                  </button>
                </div>
              </div>
              <textarea
                id="sms-body"
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your SMS message..."
                className={`${inputBaseClasses} resize-none`}
              />
              <div className="flex items-center justify-between text-xs text-[#8A919A] tabular-nums">
                <span>
                  {message.length} characters · {segments} SMS{' '}
                  {segments === 1 ? 'part' : 'parts'}
                </span>
                <span>GHS {SMS_RATE_GHS.toFixed(2)} / SMS</span>
              </div>
            </div>
          </section>

          {/* Estimate summary dark card */}
          <aside className="gf-hero-gradient flex flex-col justify-between rounded-[20px] p-6 text-white lg:col-span-4">
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-[#A6CE39]">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Send summary
                </span>
              </div>

              <div className="space-y-3 rounded-[14px] bg-white/10 p-4">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-white/75">Recipients</span>
                  <span className="text-[20px] font-bold tabular-nums">
                    {recipientCount.toLocaleString('en-GH')}
                  </span>
                </div>
                <div className="h-px bg-white/15" />
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-white/75">Parts per SMS</span>
                  <span className="font-semibold tabular-nums">{segments}</span>
                </div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-white/75">Estimated cost</span>
                  <span className="text-[22px] font-bold text-[#A6CE39] tabular-nums">
                    GHS {estimatedCost.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="rounded-[14px] bg-white/8 p-4">
                <p className="text-xs font-semibold text-white/65">Preview</p>
                <p className="mt-2 text-[13px] leading-relaxed text-white/90">
                  {message
                    .replace(/\{\{first_name\}\}/g, 'Ama')
                    .replace(/\{\{service\}\}/g, 'Multiplied Grace') ||
                    'Your message preview appears here.'}
                </p>
              </div>
            </div>

            {!smsConnected && (
              <p role="alert" className="mt-5 rounded-[12px] bg-[#E5534B]/25 px-3.5 py-2.5 text-[12.5px] font-semibold leading-relaxed text-white">
                SMS is not connected, so nothing can be sent. Add the Mnotify key in Settings, Integrations.
              </p>
            )}
            {smsConnected && (needsApproval || quietNow) && (
              <p role="status" className="mt-5 rounded-[12px] bg-white/12 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-white/90">
                {needsApproval
                  ? `More than ${approvalAbove.toLocaleString('en-GH')} recipients. This send needs approval before it goes out.`
                  : `Quiet hours (${quietStart} to ${quietEnd}). The SMS will go out at ${quietEnd}.`}
              </p>
            )}
            <button
              type="submit"
              disabled={!smsConnected}
              className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[14px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#97be2f] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {needsApproval ? 'Send for approval' : quietNow ? 'Schedule SMS' : 'Send SMS campaign'}
            </button>
          </aside>
        </form>
      )}

      {/* Tab 2: Templates */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {TEMPLATES.map((tpl) => (
            <article
              key={tpl.id}
              className="gf-card gf-card-hover flex flex-col justify-between gap-4 p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
                      <FileText className="h-5 w-5" />
                    </span>
                    <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                      {tpl.title}
                    </h3>
                  </div>
                  <StatusPill label={tpl.category} variant="info" />
                </div>
                <p className="mt-4 rounded-[14px] bg-[#F2F4F8] p-4 text-[13px] leading-relaxed text-[#363F48]">
                  {tpl.body}
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleUseTemplate(tpl)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-xs font-bold text-[#1B2A4E] hover:bg-[#97be2f]"
                >
                  Use template
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Tab 3: History */}
      {activeTab === 'history' && (
        <section className="gf-card p-6">
          <div className="flex items-center justify-between pb-4">
            <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
              Delivery history
            </h3>
            <span className="text-xs font-medium text-[#8A919A]">
              Mnotify gateway log
            </span>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#D6DCE8] text-[#8A919A]">
                  <th className="pb-3 pr-3 font-semibold">#</th>
                  <th className="pb-3 pr-3 font-semibold">Message</th>
                  <th className="pb-3 pr-3 font-semibold">Audience</th>
                  <th className="pb-3 pr-3 text-right font-semibold">
                    Recipients
                  </th>
                  <th className="pb-3 pr-3 text-right font-semibold">Cost</th>
                  <th className="pb-3 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6DCE8]">
                {history.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-[#F8F9FC]">
                    <td className="py-3.5 pr-3 text-[#8A919A] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="max-w-xs py-3.5 pr-3">
                      <p className="truncate font-semibold text-[#1B2A4E]">
                        {item.preview}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#8A919A]">
                        <Clock className="h-3 w-3" />
                        {item.date}
                      </p>
                    </td>
                    <td className="py-3.5 pr-3 text-[#363F48]">
                      {item.audience}
                    </td>
                    <td className="py-3.5 pr-3 text-right font-semibold text-[#1B2A4E] tabular-nums">
                      {item.recipients.toLocaleString('en-GH')}
                    </td>
                    <td className="py-3.5 pr-3 text-right text-[#363F48] tabular-nums">
                      GHS {item.costGhs.toFixed(2)}
                    </td>
                    <td className="py-3.5 text-right">
                      <StatusPill
                        label={item.status}
                        variant={
                          item.status === 'Delivered' ? 'active' : 'warning'
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {history.map((item) => (
              <div key={item.id} className="rounded-[14px] bg-[#F2F4F8] p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[#1B2A4E]">
                    {item.audience}
                  </p>
                  <StatusPill
                    label={item.status}
                    variant={item.status === 'Delivered' ? 'active' : 'warning'}
                  />
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-[#5C636B]">
                  {item.preview}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-[#8A919A] tabular-nums">
                  <span>{item.recipients.toLocaleString('en-GH')} recipients</span>
                  <span className="font-bold text-[#1B2A4E]">
                    GHS {item.costGhs.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
