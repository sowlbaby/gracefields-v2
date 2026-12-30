import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, Phone, ShieldCheck } from 'lucide-react';
import {
  FormField,
  SampleDataBadge,
  inputBaseClasses,
} from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';
import { ROLE_MAP } from '../config/roles';
import { UserRoleId } from '../types';
import { useSettings } from '../context/SettingsContext';
import { LogoBadge } from '../components/settings/SystemPanels';
import { needsTwoFactor } from '../settings/issues';
import { clearFailures, failedAttempts, PREVIEW_MIN_PASSWORD, recordFailure, startSession } from '../settings/session';
import { useChurch, useSettingValue } from '../settings/useProcessRules';
import { markWorkVerified, workRolesOf } from '../work/roles';
import { isPhone } from '../work/DesktopOnly';

export function LoginPage() {
  const navigate = useNavigate();
  const { role, setRoleId } = useAuthRole();
  const { state, user } = useSettings();
  const church = useChurch();
  const lockAfter = useSettingValue<number>('security.lockout');
  const [params] = useSearchParams();
  // Switch to work view from the member app: the staff sign in, always with the two factor step.
  const workParam = params.get('work');
  const workView = workParam && workParam in ROLE_MAP && workParam !== 'member' ? (workParam as UserRoleId) : null;
  const ended = params.get('ended');
  const twoFactor = needsTwoFactor(user, state);
  // On a phone, staff with work screens sign in to the work view, with its two factor step.
  const phoneWork = !workView && role.id !== 'member' && isPhone() && workRolesOf(user).length > 0;
  const [fails, setFails] = useState(failedAttempts);
  const locked = fails >= lockAfter;

  const [step, setStep] = useState<'credentials' | 'twofactor'>('credentials');
  const [identifier, setIdentifier] = useState('024 412 8830');
  const [password, setPassword] = useState('••••••••••••');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Enter your registered Ghana phone number or email address.');
      return;
    }
    if (locked) return;
    if (password.length < PREVIEW_MIN_PASSWORD) {
      const n = recordFailure();
      setFails(n);
      setError(n >= lockAfter ? '' : `Wrong password. ${lockAfter - n} ${lockAfter - n === 1 ? 'try' : 'tries'} left before the account is locked.`);
      return;
    }
    clearFailures();
    setFails(0);
    setError('');
    if (twoFactor || workView || phoneWork) setStep('twofactor');
    else signIn();
  };

  const signIn = () => {
    startSession();
    if (workView || phoneWork) {
      // The phone work view, in the member app's design. "Full system" there opens the desktop pages.
      if (workView) setRoleId(workView);
      markWorkVerified();
      return navigate('/work');
    }
    // The two factor step counts for the work view too, so a phone is not asked twice.
    if (twoFactor) markWorkVerified();
    navigate(role.defaultPath);
  };

  const handleTwoFactorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setError('Enter the 6-digit verification code sent to your phone.');
      return;
    }
    setError('');
    signIn();
  };

  return (
    <div className="flex min-h-screen bg-[#F4F6FA] p-4 sm:p-6">
      <div
        className="mx-auto flex w-full max-w-6xl overflow-hidden rounded-[32px] bg-white"
        style={{ boxShadow: '0 24px 64px rgba(27, 42, 78, 0.10)' }}
      >
        {/* Left Gracefields branding rail */}
        <div className="gf-hero-gradient relative hidden w-[44%] flex-col justify-between overflow-hidden p-12 text-white lg:flex">
          <div
            className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-[#A6CE39]/14 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#2B4373]/60 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative">
            <div className="inline-flex items-center gap-3">
              <LogoBadge size={44} />
              <div>
                <p className="text-lg font-bold tracking-tight text-white">
                  {church.nameInLogo ? 'Church management' : `${church.name} CMS`}
                </p>
                <p className="text-xs text-white/70">
                  Ahodwo, Nhyiaeso, Kumasi
                </p>
              </div>
            </div>
          </div>

          <div className="relative max-w-md space-y-5">
            <div
              className="h-1.5 w-16 rounded-full bg-[#A6CE39]"
              aria-hidden="true"
            />
            <h1 className="text-[32px] font-bold leading-[1.2] text-white">
              One secure home for people, care, attendance and stewardship.
            </h1>
            <p className="text-sm leading-relaxed text-white/75">
              Protected access across Ahodwo (Main) and 8 branches with
              branch-scoped privacy and two-factor verification for privileged
              roles.
            </p>
          </div>

          <p className="relative text-xs text-white/55">
            {church.name} · Ghana Data Protection Act, 2012 (Act 843)
          </p>
        </div>

        {/* Right custom Gracefields form surface */}
        <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <div className="inline-flex items-center gap-2.5">
                <LogoBadge size={36} />
                <span className={church.nameInLogo ? 'sr-only' : 'text-base font-bold text-[#1B2A4E]'}>
                  {church.name}
                </span>
              </div>
              <SampleDataBadge />
            </div>

            <div className="mb-7 flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#2B4373]">
                  {!twoFactor ? 'Sign in' : step === 'credentials' ? 'Step 1 of 2' : 'Step 2 of 2'}
                </p>
                <h2 className="mt-1 text-[26px] font-bold tracking-tight text-[#1B2A4E]">
                  {step === 'credentials'
                    ? 'Welcome back'
                    : 'Verify your login'}
                </h2>
                <p className="mt-1 text-[13.5px] text-[#8A919A]">
                  {step === 'credentials'
                    ? 'Sign in with your phone number or church email.'
                    : `Enter the 6-digit code sent to ${identifier}.`}
                </p>
              </div>
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[#F1F8E0] text-[#1B2A4E]"
                aria-hidden="true"
              >
                {step === 'credentials' ? (
                  <KeyRound className="h-5 w-5" />
                ) : (
                  <ShieldCheck className="h-5 w-5" />
                )}
              </span>
            </div>

            {ended && (
              <p role="status" className="mb-5 rounded-[12px] bg-[#F0A23B]/12 px-4 py-2.5 text-xs font-semibold text-[#945B12]">
                {ended === 'idle' ? 'You were signed out after a period without activity. Sign in again.' : 'Your session reached its time limit. Sign in again.'}
              </p>
            )}

            {/* Progress bar indicator */}
            {twoFactor && <div className="mb-6 flex gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-[#1B2A4E]" />
              <div
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  step === 'twofactor' ? 'bg-[#A6CE39]' : 'bg-[#E8ECF5]'
                }`}
              />
            </div>}

            {step === 'credentials' ? (
              <form
                onSubmit={handleCredentialsSubmit}
                className="space-y-5"
              >
                <div className="gf-form-section space-y-4">
                  <FormField
                    id="login-identifier"
                    label="Phone or email"
                    required
                    helper="024 000 0000"
                    prefix={<Phone className="h-4 w-4 text-[#2B4373]" />}
                  >
                    <input
                      id="login-identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className={inputBaseClasses}
                    />
                  </FormField>

                  <FormField
                    id="login-password"
                    label="Password"
                    required
                    prefix={<Lock className="h-4 w-4 text-[#2B4373]" />}
                  >
                    <input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={inputBaseClasses}
                    />
                  </FormField>
                </div>

                {locked ? (
                  <div className="space-y-2 rounded-[12px] bg-[#E5534B]/10 px-4 py-3 text-xs font-semibold text-[#B42318]" role="alert">
                    <p>This account is locked after {lockAfter} wrong passwords. Ask the branch administrator or Super Admin to unlock it.</p>
                    <button type="button" onClick={() => { clearFailures(); setFails(0); }} className="font-bold text-[#1B2A4E] underline">
                      Unlock (preview only)
                    </button>
                  </div>
                ) : error && (
                  <p
                    className="rounded-[12px] bg-[#E5534B]/10 px-4 py-2.5 text-xs font-semibold text-[#B42318]"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={locked}
                  className="min-h-[48px] w-full rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] shadow-[0_8px_20px_rgba(166,206,57,0.30)] transition-colors hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {twoFactor ? 'Continue to verification' : 'Sign in'}
                </button>
                <p className="text-center text-[11.5px] text-[#8A919A]">Preview: a password under {PREVIEW_MIN_PASSWORD} characters counts as wrong.</p>
                <button type="button" onClick={() => navigate('/help-now')} className="mx-auto flex min-h-[44px] items-center text-[13px] font-bold text-[#B42318] underline underline-offset-2" data-help-now-link>
                  I need help now
                </button>
              </form>
            ) : (
              <form onSubmit={handleTwoFactorSubmit} className="space-y-5">
                <div className="gf-form-section">
                  <FormField
                    id="login-2fa"
                    label="6-digit code"
                    required
                    helper="Any 6 digits in preview"
                  >
                    <input
                      id="login-2fa"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="000000"
                      value={code}
                      onChange={(e) =>
                        setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      className={`${inputBaseClasses} text-center text-[24px] font-bold tracking-[0.45em] tabular-nums`}
                    />
                  </FormField>
                </div>

                {error && (
                  <p
                    className="rounded-[12px] bg-[#E5534B]/10 px-4 py-2.5 text-xs font-semibold text-[#B42318]"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[48px] w-full rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] shadow-[0_8px_20px_rgba(166,206,57,0.30)] transition-colors hover:bg-[#96BC2F]"
                >
                  Verify and sign in
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep('credentials');
                    setError('');
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#F2F4F8] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#E8ECF5]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to phone or email
                </button>
              </form>
            )}

            <div className="mt-7 text-center">
              <button
                type="button"
                onClick={() => navigate(role.defaultPath)}
                className="rounded-full px-4 py-2 text-xs font-bold text-[#2B4373] transition-colors hover:bg-[#E8ECF5]"
              >
                Return to CMS preview
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
