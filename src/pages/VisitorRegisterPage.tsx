import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useVisitors, VisitorRegistrationResult } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  INVITING_MEMBERS,
  SERVICE_QR_OPTIONS,
  normalizePhone,
} from '../data/akwaabaData';
import { BRANCHES } from '../data/mockData';
import { formatGhanaPhone } from '../components/people/personVisuals';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { FormField, GfToggle, inputBaseClasses } from '../components/ui';
import { useSettingValue } from '../settings/useProcessRules';
import { ConsentNote, useConsentVersion } from '../components/settings/SystemPanels';

export function VisitorRegisterPage() {
  const localities = useSettingValue<string[]>('lists.localities');
  const referrals = useSettingValue<string[]>('lists.referral');
  const navigate = useNavigate();
  const { people } = usePeople();
  const {
    tasks,
    metaByTaskId,
    offlineMode,
    offlineQueueCount,
    setOfflineMode,
    syncOfflineQueue,
    registerVisitor,
  } = useVisitors();
  const { role } = useAuthRole();

  const [phone, setPhone] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [whatsapp, setWhatsapp] = useState('');
  const [branchName, setBranchName] = useState('Ahodwo (Main)');
  const [service, setService] = useState(SERVICE_QR_OPTIONS[1].label);
  const [locality, setLocality] = useState('Ahodwo');
  const [locQuery, setLocQuery] = useState('');
  const [howHeard, setHowHeard] = useState('Invited');
  const [invitedQuery, setInvitedQuery] = useState('');
  const [invitedBy, setInvitedBy] = useState('');
  const [showMembers, setShowMembers] = useState(false);
  const [prayerOpen, setPrayerOpen] = useState(false);
  const [prayerRequest, setPrayerRequest] = useState('');
  const [consent, setConsent] = useState(true);
  const consentVersion = useConsentVersion();
  const [result, setResult] = useState<VisitorRegistrationResult | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Instant returning visitor detection (checks both PeopleContext and active follow-up tasks)
  const returningMatch = useMemo(() => {
    const digits = normalizePhone(phone);
    if (digits.length < 9) return null;
    const task = tasks.find((t) => normalizePhone(t.phone) === digits);
    const person = people.find((p) => normalizePhone(p.phone) === digits);
    if (!task && !person) return null;
    const prevVisits = task ? (metaByTaskId[task.id]?.visitCount ?? 1) : (person?.visitCount ?? 1);
    return {
      id: task?.id ?? person?.id ?? '',
      name: task?.name ?? person?.fullName ?? '',
      branch: task?.branch ?? person?.branchName ?? 'Ahodwo (Main)',
      locality: task?.locality ?? person?.locality ?? 'Ahodwo',
      visits: prevVisits,
      nextVisits: prevVisits + 1,
    };
  }, [phone, tasks, metaByTaskId, people]);

  const filteredLocalities = useMemo(() => {
    const q = locQuery.trim().toLowerCase();
    return q ? localities.filter((l) => l.toLowerCase().includes(q)) : localities;
  }, [locQuery, localities]);

  const memberOptions = useMemo(() => {
    const combined = Array.from(
      new Set([...INVITING_MEMBERS, ...people.map((p) => p.fullName)]),
    );
    const q = invitedQuery.trim().toLowerCase();
    return (q ? combined.filter((m) => m.toLowerCase().includes(q)) : combined).slice(0, 6);
  }, [invitedQuery, people]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent || normalizePhone(phone).length < 9) return;
    if (!returningMatch && !firstName.trim()) return;

    const parts = returningMatch ? returningMatch.name.split(/\s+/) : [];
    const saved = registerVisitor(
      {
        firstName: returningMatch ? (parts[0] ?? returningMatch.name) : firstName.trim(),
        lastName: returningMatch ? parts.slice(1).join(' ') : lastName.trim(),
        phone: formatGhanaPhone(phone),
        whatsapp: sameWhatsapp ? formatGhanaPhone(phone) : formatGhanaPhone(whatsapp),
        whatsappSameAsPhone: sameWhatsapp,
        locality: returningMatch ? returningMatch.locality : locality,
        branchName: returningMatch ? returningMatch.branch : branchName,
        serviceAttended: service,
        howHeard,
        invitedBy,
        prayerRequest,
        consent,
        consentVersion,
        source: 'Registration',
      },
      role.personaName,
    );
    setResult(saved);
  };

  const resetForm = () => {
    setPhone('');
    setFirstName('');
    setLastName('');
    setSameWhatsapp(true);
    setWhatsapp('');
    setPrayerRequest('');
    setPrayerOpen(false);
    setInvitedBy('');
    setInvitedQuery('');
    setConsent(true);
    setResult(null);
  };

  return (
    <div className="space-y-6 pb-12">
      <VisitorsHeroCard
        title="Quick registration"
        subtitle="Visitor capture · Under 60 seconds"
        tooltip="Designed for ushers on phones (390px) — finishes under 60 seconds and prevents duplicate records."
        extraActions={
          <>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setPhone('020 331 9910');
              }}
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#F0A23B] px-4 text-[12.5px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#e5962c]"
            >
              Try returning
            </button>
            <button
              type="button"
              onClick={() => {
                if (offlineMode) {
                  const synced = syncOfflineQueue();
                  if (synced > 0) {
                    setSyncNotice(`Synced ${synced} queued visitor${synced === 1 ? '' : 's'}`);
                    window.setTimeout(() => setSyncNotice(null), 2600);
                  }
                } else {
                  setOfflineMode(true);
                }
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                offlineMode
                  ? 'bg-[#E5534B] text-white'
                  : 'bg-white/14 text-white hover:bg-white/22'
              }`}
            >
              {offlineMode ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4 text-[#A6CE39]" />}
              {offlineMode ? 'Offline mode' : 'Online'}
            </button>
          </>
        }
      />

      {offlineMode && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] bg-[#F0A23B]/18 px-4 py-3 text-[13px] font-semibold text-[#78350F]"
        >
          <span>
            Offline mode active · {offlineQueueCount > 0 ? `${offlineQueueCount} saved, will sync` : 'New entries save locally & sync when online'}
          </span>
          <button
            type="button"
            onClick={() => {
              const synced = syncOfflineQueue();
              setSyncNotice(`Synced ${synced} record${synced === 1 ? '' : 's'}`);
              window.setTimeout(() => setSyncNotice(null), 2500);
            }}
            className="rounded-full bg-[#1B2A4E] px-3 py-1 text-[11.5px] font-bold text-white"
          >
            Sync now
          </button>
        </div>
      )}

      {syncNotice && (
        <div className="rounded-[14px] bg-[#3BA776]/15 px-4 py-2.5 text-[13px] font-bold text-[#1F6B4A]">
          {syncNotice}
        </div>
      )}

      {/* One column on phones; on bigger screens the form splits into two cards side by side. */}
      <div className={`mx-auto w-full ${result ? 'max-w-[480px]' : 'max-w-[440px] lg:max-w-none'}`}>
        {result ? (
          <div className="gf-card space-y-5 p-7 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#3BA776]/14 text-[#1F6B4A]">
              <CheckCircle2 className="h-9 w-9" />
            </span>

            <div>
              <h3 className="text-[21px] font-bold text-[#1B2A4E]">
                {result.queuedOffline
                  ? 'Saved, will sync'
                  : result.mode === 'returning'
                    ? `Visit ${result.visitCount} logged`
                    : 'Visitor registered'}
              </h3>
              <p className="mt-1 text-[13.5px] font-medium text-[#8A919A]">{result.fullName}</p>
            </div>

            {result.promotedToRegular && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F8E0] px-3.5 py-1.5 text-[12px] font-bold text-[#3F5D0A]">
                <Sparkles className="h-3.5 w-3.5" />
                Promoted to Regular visitor
              </div>
            )}

            <div className="space-y-2.5 text-left">
              <div className="flex items-center gap-3 rounded-[14px] bg-[#F4F6FA] p-3.5">
                <UserCheck className="h-5 w-5 text-[#1B2A4E]" />
                <div>
                  <p className="text-[11px] font-semibold text-[#8A919A]">Assigned to</p>
                  <p className="text-[13.5px] font-bold text-[#1B2A4E]">{result.assignedTo}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-[14px] bg-[#F1F8E0] p-3.5">
                <MessageSquare className="h-5 w-5 text-[#3F5D0A]" />
                <div>
                  <p className="text-[13px] font-bold text-[#1B2A4E]">
                    {result.mode === 'returning' ? 'Visit count updated' : 'Welcome SMS sent'}
                  </p>
                  <p className="text-[11.5px] text-[#3F5D0A]">
                    {result.prayerCreated ? 'Prayer request recorded' : '72h follow up scheduled'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-bold text-[#1B2A4E]"
              >
                <RotateCcw className="h-4 w-4" />
                Register another
              </button>
              <button
                type="button"
                onClick={() => navigate(`/visitors/${result.taskId}`)}
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#A6CE39] px-4 text-[13.5px] font-bold text-[#1B2A4E]"
              >
                View
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <section className="gf-card space-y-5 p-6" aria-labelledby="vr-who">
            <StepTitle id="vr-who" n={1} title="Who is visiting" hint="Phone first: we spot returning visitors" />
            {/* Phone first for instant returning visitor detection */}
            <FormField id="vr-phone" label="Phone" required helper="024 000 0000">
              <input
                id="vr-phone"
                type="tel"
                required
                placeholder="024 000 0000"
                value={phone}
                onChange={(e) => setPhone(formatGhanaPhone(e.target.value))}
                className={`${inputBaseClasses} min-h-[48px] tabular-nums`}
              />
            </FormField>

            {returningMatch && (
              <div className="rounded-[16px] bg-[#F0A23B]/18 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#F0A23B] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1B2A4E]">
                    Returning · Visit {returningMatch.nextVisits}
                  </span>
                  <span className="text-[11px] font-bold text-[#78350F]">
                    {returningMatch.branch}
                  </span>
                </div>
                <p className="mt-1.5 text-[15px] font-bold text-[#1B2A4E]">
                  {returningMatch.name}
                </p>
                <p className="mt-0.5 text-[12px] text-[#78350F]">
                  {returningMatch.nextVisits >= 3
                    ? 'Will auto-promote to Regular visitor (no duplicate)'
                    : 'Will record visit on existing record'}
                </p>
              </div>
            )}

            {!returningMatch && (
              <div className="grid grid-cols-2 gap-3">
                <FormField id="vr-first" label="First name" required>
                  <input
                    id="vr-first"
                    type="text"
                    required
                    placeholder="Abena"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={`${inputBaseClasses} min-h-[46px]`}
                  />
                </FormField>
                <FormField id="vr-last" label="Last name" required>
                  <input
                    id="vr-last"
                    type="text"
                    required
                    placeholder="Mensah"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={`${inputBaseClasses} min-h-[46px]`}
                  />
                </FormField>
              </div>
            )}

            <div className="space-y-2">
              <GfToggle
                checked={sameWhatsapp}
                onChange={setSameWhatsapp}
                label="WhatsApp same as phone"
              />
              {!sameWhatsapp && (
                <input
                  type="tel"
                  placeholder="WhatsApp number"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(formatGhanaPhone(e.target.value))}
                  className={`${inputBaseClasses} min-h-[46px] tabular-nums`}
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="vr-branch" label="Branch">
                <select
                  id="vr-branch"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  className={`${inputBaseClasses} min-h-[46px]`}
                >
                  {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="vr-service" label="Service">
                <select
                  id="vr-service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className={`${inputBaseClasses} min-h-[46px]`}
                >
                  {SERVICE_QR_OPTIONS.map((s) => (
                    <option key={s.id} value={s.label}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="relative space-y-1.5">
              <label htmlFor="vr-inv" className="text-[12.5px] font-bold text-[#1B2A4E]">
                Invited by
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
                <input
                  id="vr-inv"
                  type="text"
                  placeholder="Search member..."
                  value={invitedBy || invitedQuery}
                  onFocus={() => setShowMembers(true)}
                  onBlur={() => window.setTimeout(() => setShowMembers(false), 160)}
                  onChange={(e) => {
                    setInvitedBy('');
                    setInvitedQuery(e.target.value);
                    setShowMembers(true);
                  }}
                  className={`${inputBaseClasses} min-h-[44px] pl-10`}
                />
              </div>
              {showMembers && memberOptions.length > 0 && (
                <div className="absolute z-20 mt-1 w-full rounded-[14px] bg-white p-1.5 shadow-xl ring-1 ring-[#E6EAF2]">
                  {memberOptions.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onMouseDown={() => {
                        setInvitedBy(m);
                        setInvitedQuery(m);
                        setShowMembers(false);
                      }}
                      className="block w-full rounded-[10px] px-3 py-2 text-left text-[12.5px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Expandable prayer request */}
            <div className="rounded-[14px] bg-[#F4F6FA] p-3">
              <button
                type="button"
                onClick={() => setPrayerOpen((v) => !v)}
                className="flex w-full items-center justify-between text-[13px] font-bold text-[#1B2A4E]"
              >
                <span>Prayer request (optional)</span>
                {prayerOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {prayerOpen && (
                <textarea
                  rows={2}
                  value={prayerRequest}
                  onChange={(e) => setPrayerRequest(e.target.value)}
                  placeholder="Short prayer request..."
                  className={`${inputBaseClasses} mt-2.5`}
                />
              )}
            </div>

            </section>

            <section className="gf-card space-y-5 p-6" aria-labelledby="vr-visit">
            <StepTitle id="vr-visit" n={2} title="About the visit" hint="Area, how they heard, and consent" />
            {!returningMatch && (
              <div className="space-y-2">
                <label className="text-[12.5px] font-bold text-[#1B2A4E]">Locality</label>
                <input
                  type="text"
                  placeholder="Filter area..."
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                  className={`${inputBaseClasses} min-h-[40px] text-[12.5px]`}
                />
                <div className="flex flex-wrap gap-1.5">
                  {filteredLocalities.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setLocality(loc)}
                      className={`min-h-[34px] rounded-full px-3 text-[11.5px] font-bold transition-colors ${
                        locality === loc
                          ? 'bg-[#1B2A4E] text-white'
                          : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[12.5px] font-bold text-[#1B2A4E]">How heard</p>
              <div className="flex flex-wrap gap-1.5">
                {referrals.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setHowHeard(opt)}
                    className={`min-h-[36px] rounded-full px-3.5 text-[12px] font-bold transition-colors ${
                      howHeard === opt
                        ? 'bg-[#1B2A4E] text-white'
                        : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <GfToggle
              checked={consent}
              onChange={setConsent}
              label="Consent to contact"
              description="SMS & WhatsApp · Required"
            />
            <ConsentNote className="-mt-2" />

            <button
              type="submit"
              disabled={!consent}
              className="min-h-[52px] w-full rounded-full bg-[#A6CE39] px-6 text-[15px] font-bold text-[#1B2A4E] shadow-[0_8px_18px_rgba(166,206,57,0.3)] hover:bg-[#96BC2F] disabled:opacity-45"
            >
              {returningMatch
                ? `Record visit ${returningMatch.nextVisits}`
                : offlineMode
                  ? 'Save offline'
                  : 'Save visitor'}
            </button>
            </section>
          </form>
        )}
      </div>
    </div>
  );
}

function StepTitle({ id, n, title, hint }: { id: string; n: number; title: string; hint: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-[#EEF1F5] pb-4">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[13px] font-extrabold text-[#A6CE39]">{n}</span>
      <div className="min-w-0">
        <h3 id={id} className="text-[15px] font-bold leading-tight text-[#1B2A4E]">{title}</h3>
        <p className="text-[11.5px] font-medium text-[#8A919A]">{hint}</p>
      </div>
    </div>
  );
}
