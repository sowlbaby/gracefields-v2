import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  HeartHandshake,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  INITIAL_PRAYER_REQUESTS,
  PrayerRequestItem,
  PrayerVisibility,
} from '../data/pastorData';
import {
  INITIAL_PASTORAL_CASES,
  INITIAL_TESTIMONIES,
  PASTOR_CARERS,
  PastoralCaseRecord,
  TestimonyRecord,
} from '../data/servicesCareData';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import {
  FormField,
  Modal,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';
import { useSensitiveViewLog, useSettingValue } from '../settings/useProcessRules';
import { useMenuScope, useSettings } from '../context/SettingsContext';
import { can } from '../settings/resolver';
import { nextMonthDay } from '../settings/modules';

type ViewTab = 'requests' | 'cases' | 'batch' | 'testimonies';

function visVariant(v: PrayerVisibility) {
  if (v === 'Private') return 'danger' as const;
  if (v === 'Pastoral only') return 'warning' as const;
  if (v === 'Anonymous') return 'neutral' as const;
  return 'active' as const;
}

export function PrayerCarePage() {
  const [tab, setTab] = useState<ViewTab>('requests');
  const [requests, setRequests] = useState<PrayerRequestItem[]>(
    INITIAL_PRAYER_REQUESTS,
  );
  const [cases, setCases] = useState<PastoralCaseRecord[]>(
    INITIAL_PASTORAL_CASES,
  );
  const [testimonies, setTestimonies] = useState<TestimonyRecord[]>(
    INITIAL_TESTIMONIES,
  );
  const [visFilter, setVisFilter] = useState<'All' | PrayerVisibility>('All');
  const [activeReq, setActiveReq] = useState<PrayerRequestItem | null>(null);
  const logView = useSensitiveViewLog();
  // Private requests open only for people with a named grant (Settings > Roles and access). Roles never give it.
  const { state: settingsState, user } = useSettings();
  const menuScope = useMenuScope();
  const seePrivate = can(settingsState, user, 'view', 'prayer.private', menuScope).allowed;
  const restricted = (r: PrayerRequestItem) => r.visibility === 'Private' && !seePrivate;
  const [activeCase, setActiveCase] = useState<PastoralCaseRecord | null>(null);
  const [note, setNote] = useState('');
  const [caseNote, setCaseNote] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] =
    useState<PrayerRequestItem['category']>('Health');
  const defaultVisibility = useSettingValue<PrayerVisibility>('prayer.defaultVisibility');
  const specialDay = useSettingValue<string>('prayer.specialDay');
  const batchDate = nextMonthDay(specialDay, new Date(2026, 11, 24));
  const batchDay = specialDay.split(' ')[1];
  const [newVisibility, setNewVisibility] = useState<PrayerVisibility>(defaultVisibility);
  const [newSummary, setNewSummary] = useState('');
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const filteredRequests = useMemo(
    () =>
      visFilter === 'All'
        ? requests
        : requests.filter((r) => r.visibility === visFilter),
    [requests, visFilter],
  );

  const openCount = requests.filter((r) => r.status === 'Open').length;
  const confidentialCount = requests.filter(
    (r) => r.visibility === 'Private' || r.visibility === 'Anonymous',
  ).length;
  const activeCasesCount = cases.filter((c) => c.status !== 'Closed').length;

  const handleAddRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSummary.trim()) return;
    const entry: PrayerRequestItem = {
      id: `pr-${Date.now()}`,
      requester:
        newVisibility === 'Anonymous'
          ? 'Anonymous'
          : newName.trim() || 'Member',
      category: newCategory,
      visibility: newVisibility,
      summary: newSummary.trim(),
      date: 'Today',
      status: 'Open',
    };
    setRequests((prev) => [entry, ...prev]);
    setAddOpen(false);
    setNewName('');
    setNewSummary('');
    setNewVisibility(defaultVisibility);
    setToast('Prayer request logged');
  };

  const handleMarkPrayed = (req: PrayerRequestItem) => {
    setRequests((prev) =>
      prev.map((p) =>
        p.id === req.id ? { ...p, status: 'Prayed', note } : p,
      ),
    );
    setActiveReq(null);
    setToast(`Marked as prayed · ${req.requester}`);
  };

  const handleLogCaseSession = (c: PastoralCaseRecord) => {
    setCases((prev) =>
      prev.map((item) =>
        item.id === c.id
          ? {
              ...item,
              sessions: item.sessions + 1,
              lastVisit: 'Today',
              notes: caseNote.trim() || item.notes,
            }
          : item,
      ),
    );
    setActiveCase(null);
    setCaseNote('');
    setToast(`Care visit logged · ${c.person}`);
  };

  const toggleConsent = (id: string) => {
    setTestimonies((prev) =>
      prev.map((tm) =>
        tm.id === id ? { ...tm, consentGranted: !tm.consentGranted } : tm,
      ),
    );
    setToast('Sharing consent updated');
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Hero Band */}
      <section className="gf-hero-gradient rounded-[28px] px-6 pt-7 pb-16 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <HeartHandshake className="h-5 w-5" />
            </span>
            <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
              Prayer &amp; Pastoral Care
            </h2>
            <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
              Sample data
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="gf-no-scrollbar flex max-w-full overflow-x-auto rounded-full bg-white/12 p-1">
              {(
                [
                  { id: 'requests', label: 'Requests' },
                  { id: 'cases', label: 'Pastoral cases' },
                  { id: 'batch', label: `${batchDay} batch` },
                  { id: 'testimonies', label: 'Testimonies' },
                ] as { id: ViewTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
                    tab === t.id
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#F1F8E0]"
            >
              <Plus className="h-4 w-4" />
              New request
            </button>
          </div>
        </div>
      </section>

      {/* Overlapping KPI strip */}
      <div className="relative z-10 mx-2 -mt-12 grid grid-cols-2 gap-4 sm:mx-4 xl:grid-cols-4">
        {[
          { label: 'Open requests', value: openCount, pill: 'Active' },
          { label: 'Confidential', value: confidentialCount, pill: 'Locked' },
          { label: 'Active care cases', value: activeCasesCount, pill: 'Encrypted' },
          { label: 'Testimonies', value: testimonies.length, pill: 'Consented' },
        ].map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center justify-between gap-2 p-5">
            <div>
              <p className="text-[26px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                {kpi.value}
              </p>
              <p className="mt-1.5 text-[12px] font-semibold text-[#8A919A]">
                {kpi.label}
              </p>
            </div>
            <span className="hidden rounded-full bg-[#F2F4F8] px-2.5 py-1 text-[10.5px] font-bold text-[#2B4373] sm:inline-flex">
              {kpi.pill}
            </span>
          </div>
        ))}
      </div>

      {/* === TAB 1: REQUESTS === */}
      {tab === 'requests' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {(
              ['All', 'Public', 'Pastoral only', 'Private', 'Anonymous'] as const
            ).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVisFilter(v)}
                className={`rounded-full px-4 py-2 text-[12.5px] font-bold transition-colors ${
                  visFilter === v
                    ? 'bg-[#1B2A4E] text-white'
                    : 'gf-soft-shadow bg-white text-[#363F48] hover:bg-[#E8ECF5]'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredRequests.map((req) => restricted(req) ? (
              <div
                key={req.id}
                className="gf-card flex flex-col gap-3 p-6 text-left"
                aria-label="Private prayer request, restricted"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[15.5px] font-bold text-[#1B2A4E]">
                    <Lock className="h-4 w-4 text-[#B42318]" />
                    Private request
                  </span>
                  <StatusPill label="Private" variant="danger" />
                </div>
                <p className="text-[13.5px] text-[#5C636B]">
                  Only people with a private prayer grant can open this. Grants are given in Settings, Roles and access.
                </p>
                <div className="flex items-center justify-between pt-2 text-xs text-[#8A919A]">
                  <span>{req.date}</span>
                  <StatusPill label={req.status} variant={req.status === 'Open' ? 'warning' : 'active'} />
                </div>
              </div>
            ) : (
              <button
                key={req.id}
                type="button"
                onClick={() => {
                  setActiveReq(req);
                  setNote(req.note ?? '');
                  if (req.visibility === 'Private') logView('Private prayer request', `${req.category} request from ${req.requester}`);
                }}
                className="gf-card gf-card-hover flex flex-col gap-3 p-6 text-left"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[15.5px] font-bold text-[#1B2A4E]">
                    {(req.visibility === 'Private' ||
                      req.visibility === 'Anonymous') && (
                      <Lock className="h-4 w-4 text-[#B42318]" />
                    )}
                    {req.requester}
                  </span>
                  <StatusPill
                    label={req.visibility}
                    variant={visVariant(req.visibility)}
                  />
                </div>
                <p className="text-[13.5px] text-[#363F48]">{req.summary}</p>
                <div className="flex items-center justify-between pt-2 text-xs text-[#8A919A]">
                  <span>
                    {req.category} · {req.date}
                  </span>
                  <StatusPill
                    label={req.status}
                    variant={req.status === 'Open' ? 'warning' : 'active'}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* === TAB 2: PASTORAL CASES === */}
      {tab === 'cases' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {cases.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setActiveCase(c);
                setCaseNote(c.notes);
                logView('Pastoral case', `${c.type} for ${c.person}`);
              }}
              className="gf-card gf-card-hover flex flex-col justify-between gap-3 p-6 text-left"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <StatusPill label={c.type} variant="info" />
                  <Lock className="h-4 w-4 text-[#8A919A]" />
                </div>
                <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                  {c.person}
                </h3>
                <p className="text-[12.5px] text-[#8A919A]">
                  Carer: {c.carer}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusPill
                    label={c.status}
                    variant={
                      c.status === 'Active'
                        ? 'active'
                        : c.status === 'Follow up'
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                  {c.welfareLinked && (
                    <StatusPill label="Finance link" variant="accent" />
                  )}
                </div>
              </div>
              <p className="border-t border-[#F2F4F8] pt-3 text-[11.5px] font-bold text-[#2B4373]">
                {c.sessions} visits · Last {c.lastVisit}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* === TAB 3: SPECIAL TUESDAY BATCH === */}
      {tab === 'batch' && (
        <section className="gf-card p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                Special prayer batch{batchDate ? ` · ${batchDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}
              </h3>
              <InfoTooltip text={`Collected ${specialDay.startsWith('Every') ? `every ${batchDay}` : `on the ${specialDay.toLowerCase()} of every month`} and assigned to pastors.`} />
            </div>
            <StatusPill label={`${requests.length} queued`} variant="info" />
          </div>

          <ul className="divide-y divide-[#D6DCE8]">
            {requests.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                    {req.requester} · {req.category}
                  </p>
                  <p className="truncate text-[12px] text-[#8A919A]">
                    {req.summary}
                  </p>
                </div>
                <select
                  aria-label={`Assign ${req.requester}`}
                  value={assignments[req.id] ?? PASTOR_CARERS[0]}
                  onChange={(e) => {
                    setAssignments((prev) => ({
                      ...prev,
                      [req.id]: e.target.value,
                    }));
                    setToast(`Assigned to ${e.target.value}`);
                  }}
                  className="rounded-full border border-[#E3E8F2] bg-[#F6F8FC] px-3.5 py-2 text-[12px] font-bold text-[#1B2A4E]"
                >
                  {PASTOR_CARERS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* === TAB 4: TESTIMONIES === */}
      {tab === 'testimonies' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {testimonies.map((tm) => (
            <div
              key={tm.id}
              className="gf-card flex flex-col justify-between gap-4 p-6"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#F1F8E0] text-[#3F5D0A]">
                    <Sparkles className="h-4.5 w-4.5" />
                  </span>
                  <StatusPill
                    label={tm.consentGranted ? 'Consent granted' : 'Pending consent'}
                    variant={tm.consentGranted ? 'active' : 'warning'}
                  />
                </div>
                <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">
                  {tm.requester}
                </h3>
                <p className="text-[13.5px] text-[#363F48]">{tm.summary}</p>
              </div>
              <div className="flex items-center justify-between border-t border-[#F2F4F8] pt-3">
                <span className="text-[11.5px] font-semibold text-[#8A919A]">
                  {tm.category} · {tm.date}
                </span>
                <button
                  type="button"
                  onClick={() => toggleConsent(tm.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-3 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {tm.consentGranted ? 'Revoke' : 'Grant'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Request detail modal */}
      <Modal
        open={Boolean(activeReq)}
        onClose={() => setActiveReq(null)}
        eyebrow="Prayer Request"
        icon={<HeartHandshake className="h-5 w-5" />}
        title={activeReq?.requester ?? 'Prayer request'}
        description={
          activeReq
            ? `${activeReq.visibility} · ${activeReq.category}`
            : undefined
        }
        footer={
          activeReq && (
            <button
              type="button"
              onClick={() => handleMarkPrayed(activeReq)}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Mark prayed
            </button>
          )
        }
      >
        {activeReq && (
          <div className="space-y-4">
            <p className="rounded-[14px] bg-[#F2F4F8] p-4 text-[14px] text-[#363F48]">
              {activeReq.summary}
            </p>
            <FormField id="pc-note" label="Confidential note">
              <textarea
                id="pc-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
          </div>
        )}
      </Modal>

      {/* Case detail modal */}
      <Modal
        open={Boolean(activeCase)}
        onClose={() => setActiveCase(null)}
        eyebrow="Confidential Pastoral Case"
        icon={<Lock className="h-5 w-5" />}
        title={activeCase?.person ?? 'Pastoral case'}
        description={
          activeCase
            ? `${activeCase.type} · ${activeCase.visibility}`
            : undefined
        }
        footer={
          activeCase && (
            <button
              type="button"
              onClick={() => handleLogCaseSession(activeCase)}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Log visit note
            </button>
          )
        }
      >
        {activeCase && (
          <div className="space-y-4">
            <FormField id="case-note" label="Session / visit note">
              <textarea
                id="case-note"
                rows={3}
                value={caseNote}
                onChange={(e) => setCaseNote(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <p className="text-xs font-semibold text-[#8A919A]">
              Assigned carer: {activeCase.carer} · {activeCase.sessions} sessions recorded
            </p>
          </div>
        )}
      </Modal>

      {/* New request modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        eyebrow="Prayer Intake"
        title="New prayer request"
        footer={
          <button
            type="submit"
            form="new-prayer-form"
            className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
          >
            Submit request
          </button>
        }
      >
        <form id="new-prayer-form" onSubmit={handleAddRequest} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField id="pr-vis" label="Visibility">
              <select
                id="pr-vis"
                value={newVisibility}
                onChange={(e) =>
                  setNewVisibility(e.target.value as PrayerVisibility)
                }
                className={inputBaseClasses}
              >
                <option value="Public">Public</option>
                <option value="Pastoral only">Pastoral only</option>
                <option value="Private">Private</option>
                <option value="Anonymous">Anonymous</option>
              </select>
            </FormField>
            <FormField id="pr-cat" label="Category">
              <select
                id="pr-cat"
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as PrayerRequestItem['category'])
                }
                className={inputBaseClasses}
              >
                <option>Health</option>
                <option>Family</option>
                <option>Finance</option>
                <option>Career</option>
                <option>Spiritual</option>
              </select>
            </FormField>
          </div>
          {newVisibility !== 'Anonymous' && (
            <FormField id="pr-name" label="Requester name">
              <input
                id="pr-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Ama Owusu"
                className={inputBaseClasses}
              />
            </FormField>
          )}
          <FormField id="pr-sum" label="Request summary">
            <textarea
              id="pr-sum"
              rows={3}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="How can our pastors pray with you?"
              className={inputBaseClasses}
              required
            />
          </FormField>
          <p className="text-[11.5px] font-medium text-[#8A919A]">
            Named requests allow follow up. Private and anonymous requests stay restricted.
          </p>
        </form>
      </Modal>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
