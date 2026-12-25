import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { AssimPersonCard } from '../../data/assimilationData';
import {
  AkwaabaSubmission,
  INVITING_MEMBERS,
  normalizePhone,
  pickOutreachAssignee,
} from '../../data/akwaabaData';
import { MobilePreviewFrame } from '../mobile/MobilePreviewFrame';
import { FormField, GfToggle, inputBaseClasses } from '../ui';
import { useSettingValue } from '../../settings/useProcessRules';
import { ConsentNote } from '../settings/SystemPanels';

interface AkwaabaMobileFormProps {
  branch: string;
  people: AssimPersonCard[];
  onSubmitVisitor: (payload: AkwaabaSubmission) => void;
}

export function AkwaabaMobileForm({
  branch,
  people,
  onSubmitVisitor,
}: AkwaabaMobileFormProps) {
  const localities = useSettingValue<string[]>('lists.localities');
  const referrals = useSettingValue<string[]>('lists.referral');
  const effectiveBranch = branch === 'All branches' ? 'Ahodwo (Main)' : branch;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [whatsapp, setWhatsapp] = useState('');
  const [locality, setLocality] = useState('Ahodwo');
  const [howHeard, setHowHeard] = useState('Invited');
  const [invitedQuery, setInvitedQuery] = useState('');
  const [invitedBy, setInvitedBy] = useState('');
  const [showMemberList, setShowMemberList] = useState(false);
  const [prayerRequest, setPrayerRequest] = useState('');
  const [consent, setConsent] = useState(true);
  const [savedRecord, setSavedRecord] = useState<AkwaabaSubmission | null>(null);

  // Returning visitor detection by normalized phone number
  const returningMatch = useMemo(() => {
    const digits = normalizePhone(phone);
    if (digits.length < 9) return null;
    return people.find((p) => normalizePhone(p.phone) === digits) ?? null;
  }, [phone, people]);

  const nextVisitCount = useMemo(() => {
    if (!returningMatch) return 1;
    return returningMatch.progressLabel.includes('visit')
      ? returningMatch.progressDone + 1
      : 2;
  }, [returningMatch]);

  const filteredMembers = useMemo(() => {
    const q = invitedQuery.trim().toLowerCase();
    if (!q) return INVITING_MEMBERS.slice(0, 5);
    return INVITING_MEMBERS.filter((m) => m.toLowerCase().includes(q)).slice(0, 5);
  }, [invitedQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) return;
    const resolvedName = returningMatch ? returningMatch.name : name.trim();
    if (!resolvedName || normalizePhone(phone).length < 9) return;

    const assignee = returningMatch
      ? {
          name: returningMatch.assignedTo,
          initials: returningMatch.assignedInitials,
        }
      : pickOutreachAssignee(locality);

    const payload: AkwaabaSubmission = {
      mode: returningMatch ? 'returning' : 'new',
      existingId: returningMatch?.id,
      name: resolvedName,
      phone: phone.trim(),
      whatsapp: sameWhatsapp ? phone.trim() : whatsapp.trim() || phone.trim(),
      locality: returningMatch ? returningMatch.locality : locality,
      branch: returningMatch ? returningMatch.branch : effectiveBranch,
      howHeard,
      invitedBy,
      prayerRequest: prayerRequest.trim(),
      assignedTo: assignee.name,
      assignedInitials: assignee.initials,
      nextVisitCount,
    };

    onSubmitVisitor(payload);
    setSavedRecord(payload);
  };

  const reset = () => {
    setName('');
    setPhone('');
    setSameWhatsapp(true);
    setWhatsapp('');
    setLocality('Ahodwo');
    setHowHeard('Invited');
    setInvitedQuery('');
    setInvitedBy('');
    setShowMemberList(false);
    setPrayerRequest('');
    setConsent(true);
    setSavedRecord(null);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-2 text-[12px] text-[#8A919A]">
        <span className="rounded-full bg-white px-3 py-1 font-semibold text-[#2B4373] gf-soft-shadow">
          390px mobile preview
        </span>
        <button
          type="button"
          onClick={() => {
            setSavedRecord(null);
            setPhone('020 331 9910');
          }}
          className="rounded-full bg-[#F0A23B]/15 px-3 py-1 font-bold text-[#9A5B06] hover:bg-[#F0A23B]/25"
        >
          Try returning phone (020 331 9910)
        </button>
      </div>

      <MobilePreviewFrame>
        <div className="flex min-h-[700px] flex-col">
          {/* Header */}
          <header className="gf-hero-gradient px-5 pt-7 pb-10 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#A6CE39] text-[#1B2A4E]">
                  <UserPlus className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[17px] font-bold leading-tight text-white">
                    Akwaaba
                  </h3>
                  <p className="text-[11.5px] text-white/75">
                    {effectiveBranch} · Under 60s
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-white/14 px-2.5 py-1 text-[10px] font-bold text-[#D9F097]">
                Usher
              </span>
            </div>
          </header>

          <div className="-mt-5 flex-1 px-4 pb-8">
            {savedRecord ? (
              <div className="gf-card space-y-5 p-6 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#3BA776]/14 text-[#1F6B4A]">
                  <CheckCircle2 className="h-8 w-8" />
                </span>

                <div>
                  <h4 className="text-[19px] font-bold text-[#1B2A4E]">
                    {savedRecord.mode === 'returning'
                      ? `Visit ${savedRecord.nextVisitCount} logged`
                      : 'Visitor registered'}
                  </h4>
                  <p className="mt-1 text-[13px] font-medium text-[#8A919A]">
                    {savedRecord.name} · {savedRecord.phone}
                  </p>
                </div>

                {/* Automations confirmation */}
                <div className="space-y-2.5 text-left">
                  <div className="flex items-center gap-3 rounded-[14px] bg-[#F6F8FC] p-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-bold text-white">
                      {savedRecord.assignedInitials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                        Assigned Outreach
                      </p>
                      <p className="truncate text-[13px] font-bold text-[#1B2A4E]">
                        {savedRecord.assignedTo}
                      </p>
                    </div>
                    <UserCheck className="h-4 w-4 text-[#3BA776]" />
                  </div>

                  <div className="flex items-center gap-3 rounded-[14px] bg-[#F1F8E0] p-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#A6CE39] text-[#1B2A4E]">
                      <MessageSquare className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-bold text-[#1B2A4E]">
                        {savedRecord.mode === 'returning'
                          ? savedRecord.nextVisitCount >= 3
                            ? 'Promoted to Regular visitor'
                            : 'Visit count updated'
                          : 'Welcome SMS sent'}
                      </p>
                      <p className="text-[11px] text-[#3F5D0A]">
                        {savedRecord.mode === 'returning'
                          ? 'No duplicate record created'
                          : '72h follow-up task queued'}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[14px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] hover:bg-[#96BC2F]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Register another
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="gf-card space-y-4 p-5">
                {/* Phone first enables instant returning visitor check */}
                <FormField id="ak-m-phone" label="Phone number" required>
                  <input
                    id="ak-m-phone"
                    type="tel"
                    required
                    placeholder="024 000 0000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputBaseClasses}
                  />
                </FormField>

                {/* Returning visitor detection banner */}
                {returningMatch && (
                  <div className="rounded-[14px] bg-[#F0A23B]/15 p-3.5 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#F0A23B] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#1B2A4E]">
                        Returning visitor, visit {nextVisitCount}
                      </span>
                      <span className="text-[10.5px] font-bold text-[#9A5B06]">
                        {returningMatch.branch}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] font-bold text-[#1B2A4E]">
                      {returningMatch.name}
                    </p>
                    <p className="text-[11px] font-medium text-[#7A4904]">
                      Will update visit count instead of duplicate
                    </p>
                  </div>
                )}

                {!returningMatch && (
                  <FormField id="ak-m-name" label="Full name" required>
                    <input
                      id="ak-m-name"
                      type="text"
                      required
                      placeholder="e.g. Abena Mensah"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputBaseClasses}
                    />
                  </FormField>
                )}

                {/* WhatsApp toggle */}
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
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className={inputBaseClasses}
                    />
                  )}
                </div>

                {!returningMatch && (
                  <FormField id="ak-m-loc" label="Locality">
                    <select
                      id="ak-m-loc"
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      className={inputBaseClasses}
                    >
                      {localities.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </FormField>
                )}

                {/* How they heard chips */}
                <div className="space-y-2">
                  <p className="text-[12.5px] font-bold text-[#1B2A4E]">
                    How heard
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {referrals.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setHowHeard(item)}
                        className={`rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                          howHeard === item
                            ? 'bg-[#1B2A4E] text-white'
                            : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E8ECF5]'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Invited by (member search) */}
                <div className="relative space-y-1.5">
                  <label
                    htmlFor="ak-m-inv"
                    className="text-[12.5px] font-bold text-[#1B2A4E]"
                  >
                    Invited by
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A919A]" />
                    <input
                      id="ak-m-inv"
                      type="text"
                      placeholder="Search member..."
                      value={invitedBy || invitedQuery}
                      onFocus={() => setShowMemberList(true)}
                      onBlur={() => window.setTimeout(() => setShowMemberList(false), 160)}
                      onChange={(e) => {
                        setInvitedBy('');
                        setInvitedQuery(e.target.value);
                        setShowMemberList(true);
                      }}
                      className={`${inputBaseClasses} pl-9`}
                    />
                  </div>
                  {showMemberList && filteredMembers.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full rounded-[14px] bg-white p-1.5 shadow-xl ring-1 ring-[#E6EAF2]">
                      {filteredMembers.map((member) => (
                        <button
                          key={member}
                          type="button"
                          onMouseDown={() => {
                            setInvitedBy(member);
                            setInvitedQuery(member);
                            setShowMemberList(false);
                          }}
                          className="block w-full rounded-[10px] px-3 py-2 text-left text-[12.5px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                        >
                          {member}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <FormField id="ak-m-prayer" label="Prayer request">
                  <textarea
                    id="ak-m-prayer"
                    rows={2}
                    placeholder="Optional..."
                    value={prayerRequest}
                    onChange={(e) => setPrayerRequest(e.target.value)}
                    className={inputBaseClasses}
                  />
                </FormField>

                {/* Consent toggle (required) */}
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
                  className="min-h-[50px] w-full rounded-full bg-[#A6CE39] px-5 text-[15px] font-bold text-[#1B2A4E] shadow-[0_8px_18px_rgba(166,206,57,0.3)] transition-colors hover:bg-[#96BC2F] disabled:opacity-45"
                >
                  {returningMatch
                    ? `Log visit ${nextVisitCount}`
                    : 'Save visitor'}
                </button>
              </form>
            )}
          </div>
        </div>
      </MobilePreviewFrame>
    </div>
  );
}
