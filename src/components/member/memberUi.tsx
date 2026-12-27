import { ButtonHTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2 } from 'lucide-react';
import { t } from '../../member/i18n';
import { useChurch } from '../../settings/useProcessRules';
import { FieldPattern, Illustration } from '../pwa';
import type { ArtName } from '../pwa';
import { PreviewRolePicker } from './PreviewRolePicker';

/** Shared pieces for member screens, in the phone design: 52px buttons and fields, 16px corners, cards with a 1px border. */
export const card = 'rounded-p-card border border-p-line bg-p-card';
export const field =
  'block min-h-13 w-full rounded-p-ctl border border-p-field bg-p-card px-4 text-p-body text-p-navy outline-none placeholder:text-p-quiet focus-visible:border-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy';
export const label = 'mb-1.5 block text-p-body font-bold text-p-navy';
const base = 'p-press inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-p-ctl px-5 text-p-body font-bold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy disabled:opacity-50';

export function Primary({ className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`${base} bg-p-lemon text-p-navy ${className}`} />;
}
export function Secondary({ className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`${base} border border-p-line bg-p-card text-p-navy ${className}`} />;
}
export function TextButton({ className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`inline-flex min-h-12 items-center justify-center rounded-p-ctl px-3 text-p-body font-bold text-p-navy underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-p-navy ${className}`} />;
}

/** The church logo from Settings: the official wordmark on a white chip (it reads on navy and light), an upload, or the short name. */
export function ChurchLogo({ height = 44, className = '' }: { height?: number; className?: string }) {
  const church = useChurch();
  if (church.logo) return <img src={church.logo} alt={`${church.name} logo`} height={height} className={`shrink-0 rounded-p-ctl bg-white object-contain ${church.logoWide ? 'px-2 py-1' : ''} ${className}`} style={church.logoWide ? { height, width: 'auto' } : { height, width: height }} data-church-logo />;
  return <span className={`flex shrink-0 items-center justify-center rounded-p-ctl bg-p-lemon font-bold text-p-navy ${className}`} style={{ height, width: height }} aria-label={`${church.name} logo`} data-church-logo>{church.shortName}</span>;
}

/**
 * Sign in screens (T5, and T8 for Welcome): a navy top with field rows, the church mark and the title,
 * then a light sheet with the content. Works from 360px wide.
 */
export function AuthScreen({ title, intro, art, progress, calm, children, onBack, testId }: { title?: string; intro?: string; art?: ArtName; /** Step n of total, shown as dots. */ progress?: [number, number]; /** T9: light and quiet, for the PIN lock. */ calm?: boolean; children: ReactNode; onBack?: () => void; testId?: string }) {
  if (calm)
    return (
      <div className="min-h-[100dvh] bg-p-page px-4 text-p-body text-p-text p-sm:px-5" style={{ paddingTop: 'calc(24px + var(--p-safe-top))', paddingBottom: 'max(24px, var(--p-safe-bottom))' }} data-member-auth={testId}>
        <div className="mx-auto w-full max-w-[440px]">
          <ChurchLogo height={52} className="border border-p-line" />
          {title && <h1 className="mt-8 text-p-title font-bold text-p-navy">{title}</h1>}
          {intro && <p className="mt-1 text-p-body text-p-quiet">{intro}</p>}
          <div className="mt-6 space-y-4">{children}</div>
          <div className="mt-10 flex justify-center">
            <PreviewRolePicker />
          </div>
        </div>
      </div>
    );
  return (
    <div className="min-h-[100dvh] bg-p-page text-p-body text-p-text" data-member-auth={testId}>
      <header className="relative isolate overflow-hidden bg-p-navy px-4 pb-14 text-p-on-navy p-sm:px-5" style={{ paddingTop: 'calc(16px + var(--p-safe-top))' }}>
        <FieldPattern crop="header" className="-z-10" />
        <div className="mx-auto w-full max-w-[440px]">
          <div className="flex min-h-12 items-center justify-between">
            {onBack ? (
              <button type="button" onClick={onBack} aria-label={t('nav.back')} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-blue text-p-on-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-lemon">
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : (
              <span className="flex items-center gap-3">
                <ChurchLogo height={48} />
              </span>
            )}
            <span className="rounded-full bg-p-blue px-3 py-1 text-p-label font-bold text-p-on-navy">{t('common.sample')}</span>
          </div>
          {art && <Illustration name={art} large className="mx-auto mt-4 h-[180px] w-auto max-w-full" />}
          {title && <h1 className={`${art ? 'mt-4 text-center' : 'mt-6'} text-p-hero font-bold text-p-on-navy`}>{title}</h1>}
          {intro && <p className={`mt-1 text-p-body text-p-on-navy-quiet ${art ? 'text-center' : ''}`}>{intro}</p>}
          {progress && (
            <div className="mt-3 flex items-center gap-1.5" role="img" aria-label={`Step ${progress[0]} of ${progress[1]}`} data-progress={progress.join('/')}>
              {Array.from({ length: progress[1] }, (_, i) => (
                <span key={i} className={`h-2 rounded-full ${i < progress[0] ? 'w-6 bg-p-lemon' : 'w-2 bg-p-blue'}`} />
              ))}
            </div>
          )}
        </div>
      </header>
      <div className="relative -mt-7 rounded-t-p-sheet bg-p-page px-4 pt-6 p-sm:px-5" style={{ paddingBottom: 'max(24px, var(--p-safe-bottom))' }}>
        <div className="mx-auto w-full max-w-[440px] space-y-4">{children}</div>
        {/* The prototype's preview role switcher, so testers can leave the sign in screens. */}
        <div className="mt-10 flex justify-center">
          <PreviewRolePicker />
        </div>
      </div>
    </div>
  );
}

/** A large yes or no choice card, in place of a small tick box. The real checkbox stays for keyboards and screen readers. */
/** Two way switch, such as List and Month. */
export const segBox = 'grid grid-cols-2 gap-1 rounded-p-ctl bg-p-soft-blue p-1';
export const segBtn = (on: boolean) => `p-press min-h-11 rounded-[12px] text-p-body font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy ${on ? 'bg-p-navy text-p-on-navy' : 'text-p-navy'}`;

export function CheckCard({ checked, onChange, children, detail, ...rest }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; detail?: ReactNode; [k: `data-${string}`]: string }) {
  return (
    <label className={`p-press flex min-h-16 cursor-pointer items-center gap-3 rounded-p-card border-2 px-4 py-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-p-navy ${checked ? 'border-p-navy bg-p-soft-blue' : 'border-p-line bg-p-card'}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" {...rest} />
      <span className="min-w-0 flex-1">
        <span className="block text-p-body font-semibold text-p-navy">{children}</span>
        {detail && <span className="block text-p-label font-medium text-p-quiet">{detail}</span>}
      </span>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-p-ctl border-2 ${checked ? 'border-p-navy bg-p-navy text-p-lemon' : 'border-p-field bg-p-card'}`} aria-hidden="true">
        {checked && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </label>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="flex items-start gap-2 rounded-p-ctl bg-p-wait-soft px-4 py-3 text-p-body font-semibold text-p-wait"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{children}</p>;
}
export function Note({ children }: { children: ReactNode }) {
  return <p role="status" className="flex items-start gap-2 rounded-p-ctl bg-p-ok-soft px-4 py-3 text-p-body font-semibold text-p-ok"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{children}</p>;
}
