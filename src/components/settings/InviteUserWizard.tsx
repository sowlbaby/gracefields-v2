import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ShieldCheck, UserPlus } from 'lucide-react';
import {
  BRANCH_OPTIONS,
  CmsUserRecord,
  RoleDefinition,
} from '../../data/peopleSettingsData';
import { GfToggle, Modal, StatusPill, inputBaseClasses } from '../ui';
import { SettingField } from './SettingsPrimitives';

interface InviteUserWizardProps {
  open: boolean;
  onClose: () => void;
  roles: RoleDefinition[];
  onInvite: (user: CmsUserRecord) => void;
}

const STEPS = [
  { id: 1, label: 'Details' },
  { id: 2, label: 'Role & branch' },
  { id: 3, label: 'Security' },
];

const AVATAR_TONES = [
  'bg-[#1B2A4E] text-[#A6CE39]',
  'bg-[#2B4373] text-white',
  'bg-[#3BA776] text-white',
  'bg-[#E8ECF5] text-[#1B2A4E]',
  'bg-[#F1F8E0] text-[#1B2A4E]',
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function InviteUserWizard({
  open,
  onClose,
  roles,
  onInvite,
}: InviteUserWizardProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState(roles[3]?.id ?? roles[0]?.id ?? 'branch-pastor');
  const [branch, setBranch] = useState('Ahodwo (Main)');
  const [require2fa, setRequire2fa] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendSms, setSendSms] = useState(true);

  const selectedRole = roles.find((r) => r.id === roleId) ?? roles[0];

  const reset = () => {
    setStep(1);
    setName('');
    setEmail('');
    setPhone('');
    setRoleId(roles[3]?.id ?? roles[0]?.id ?? 'branch-pastor');
    setBranch('Ahodwo (Main)');
    setRequire2fa(true);
    setSendEmail(true);
    setSendSms(true);
  };

  const canNextStep1 = name.trim().length >= 2 && email.trim().includes('@');

  const handleSubmit = () => {
    const newUser: CmsUserRecord = {
      id: `u-${Date.now()}`,
      name: name.trim(),
      initials: getInitials(name),
      avatarTone: AVATAR_TONES[Math.floor(Math.random() * AVATAR_TONES.length)],
      email: email.trim().toLowerCase(),
      phone: phone.trim() || '024 000 0000',
      roleId: selectedRole.id,
      roleName: selectedRole.name,
      branch: selectedRole.scope === 'All branches' ? 'All branches' : branch,
      lastActive: 'Invite sent',
      twoFactorEnabled: require2fa,
      status: 'Invited',
      loginHistory: [],
    };
    onInvite(newUser);
    reset();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      size="lg"
      eyebrow="User Invitation"
      title="Invite user"
      icon={<UserPlus className="h-5 w-5" />}
      footer={
        <>
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48] hover:text-[#1B2A4E]"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                reset();
                onClose();
              }}
              className="min-h-[42px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48]"
            >
              Cancel
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              disabled={step === 1 && !canNextStep1}
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] transition-opacity hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
              Send invite
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        {/* Stepper */}
        <div className="flex items-center justify-between gap-2 rounded-[16px] bg-[#F2F4F8] p-2">
          {STEPS.map((s, idx) => {
            const done = step > s.id;
            const current = step === s.id;
            return (
              <div key={s.id} className="flex flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (s.id < step || (s.id === 2 && canNextStep1)) {
                      setStep(s.id);
                    }
                  }}
                  className={`flex w-full items-center gap-2 rounded-[12px] px-3 py-2 text-left text-[12.5px] font-bold transition-colors ${
                    current
                      ? 'bg-[#1B2A4E] text-white shadow-sm'
                      : done
                        ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                        : 'text-[#8A919A]'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      current
                        ? 'bg-[#A6CE39] text-[#1B2A4E]'
                        : done
                          ? 'bg-[#3BA776] text-white'
                          : 'bg-white text-[#8A919A]'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : s.id}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
                {idx < STEPS.length - 1 && (
                  <span className="hidden h-px w-3 bg-[#CBD4E4] sm:block" />
                )}
              </div>
            );
          })}
        </div>

        {/* Step 1: Details */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[16px] bg-[#F6F8FC] p-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[14px] font-extrabold text-[#A6CE39]">
                {getInitials(name)}
              </span>
              <div>
                <p className="text-[14px] font-bold text-[#1B2A4E]">
                  {name.trim() || 'New team member'}
                </p>
                <p className="text-xs text-[#8A919A]">
                  {email.trim() || 'name@gracefieldschapel.org'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SettingField id="inv-name" label="Full name" required>
                <input
                  id="inv-name"
                  type="text"
                  placeholder="e.g. Kwame Mensah"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="inv-phone" label="Phone number">
                <input
                  id="inv-phone"
                  type="tel"
                  placeholder="024 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
              <div className="sm:col-span-2">
                <SettingField id="inv-email" label="Email address" required>
                  <input
                    id="inv-email"
                    type="email"
                    placeholder="kwame.mensah@gracefieldschapel.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputBaseClasses}
                  />
                </SettingField>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Role & Branch */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SettingField
                id="inv-role"
                label="Assigned role"
                tooltip="Role controls modules, actions, and sensitive data visibility."
                required
              >
                <select
                  id="inv-role"
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className={inputBaseClasses}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </SettingField>

              <SettingField
                id="inv-branch"
                label="Primary branch"
                tooltip="Roles scoped to All branches automatically see every campus."
              >
                <select
                  id="inv-branch"
                  disabled={selectedRole?.scope === 'All branches'}
                  value={
                    selectedRole?.scope === 'All branches'
                      ? 'All branches'
                      : branch
                  }
                  onChange={(e) => setBranch(e.target.value)}
                  className={inputBaseClasses}
                >
                  {BRANCH_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </SettingField>
            </div>

            {selectedRole && (
              <div className="rounded-[16px] bg-[#F2F4F8] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#2B4373]" />
                    <span className="text-[13px] font-bold text-[#1B2A4E]">
                      {selectedRole.name}
                    </span>
                  </div>
                  <StatusPill label={selectedRole.scope} variant="info" />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <StatusPill
                    label="Pastoral notes"
                    variant={
                      selectedRole.sensitive.pastoralNotes ? 'active' : 'neutral'
                    }
                  />
                  <StatusPill
                    label="Private prayer"
                    variant={
                      selectedRole.sensitive.privatePrayer ? 'active' : 'neutral'
                    }
                  />
                  <StatusPill
                    label="Giving records"
                    variant={
                      selectedRole.sensitive.givingRecords ? 'active' : 'neutral'
                    }
                  />
                  <StatusPill
                    label="Contact details"
                    variant={
                      selectedRole.sensitive.contactDetails ? 'active' : 'neutral'
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Security & Review */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <GfToggle
                checked={require2fa}
                onChange={setRequire2fa}
                label="Require 2FA on sign in"
              />
              <GfToggle
                checked={sendEmail}
                onChange={setSendEmail}
                label="Send email invitation"
              />
              <GfToggle
                checked={sendSms}
                onChange={setSendSms}
                label="Send SMS welcome link"
              />
            </div>

            <div className="rounded-[16px] bg-[#F1F8E0] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#2B4373]">
                Summary
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <p className="text-[#8A919A]">User</p>
                  <p className="font-bold text-[#1B2A4E]">{name.trim()}</p>
                </div>
                <div>
                  <p className="text-[#8A919A]">Email</p>
                  <p className="truncate font-bold text-[#1B2A4E]">{email.trim()}</p>
                </div>
                <div>
                  <p className="text-[#8A919A]">Role</p>
                  <p className="font-bold text-[#1B2A4E]">{selectedRole?.name}</p>
                </div>
                <div>
                  <p className="text-[#8A919A]">Branch</p>
                  <p className="font-bold text-[#1B2A4E]">
                    {selectedRole?.scope === 'All branches'
                      ? 'All branches'
                      : branch}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
