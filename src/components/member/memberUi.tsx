import { ButtonHTMLAttributes, ReactNode } from 'react';
import { t } from '../../member/i18n';
import { PreviewRolePicker } from './PreviewRolePicker';

/** Shared pieces for member screens: 16px text, 48px buttons, white cards with a 1px border. */
export const card = 'rounded-[16px] border border-[#DDE0E6] bg-white';
export const field =
  'block min-h-[48px] w-full rounded-[12px] border border-[#DDE0E6] bg-white px-4 text-[16px] text-[#1B2A4E] outline-none focus:border-[#2B4373] focus-visible:ring-2 focus-visible:ring-[#2B4373]/30';
export const label = 'mb-1.5 block text-[15px] font-bold text-[#1B2A4E]';
const base = 'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 text-[16px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-[#2B4373] focus-visible:ring-offset-2 disabled:opacity-50';

export function Primary({ className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`${base} bg-[#A6CE39] text-[#1B2A4E] ${className}`} />;
}
export function Secondary({ className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`${base} border border-[#DDE0E6] bg-white text-[#1B2A4E] ${className}`} />;
}
export function TextButton({ className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`inline-flex min-h-[48px] items-center justify-center px-3 text-[16px] font-bold text-[#2B4373] underline-offset-4 hover:underline ${className}`} />;
}

/** A sign in screen: logo, title, content. Centred, works from 360px wide. */
export function AuthScreen({ title, children, onBack, testId }: { title?: string; children: ReactNode; onBack?: () => void; testId?: string }) {
  return (
    <div className="min-h-[100dvh] bg-[#F4F6FA] px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-6 text-[16px] text-[#363F48]" data-member-auth={testId}>
      <div className="mx-auto w-full max-w-[440px]">
        <div className="flex min-h-[48px] items-center justify-between">
          {onBack ? (
            <button type="button" onClick={onBack} className="inline-flex min-h-[48px] items-center px-1 text-[16px] font-bold text-[#2B4373]">
              ← {t('nav.back')}
            </button>
          ) : (
            <span />
          )}
          <span className="rounded-full bg-[#E8ECF5] px-3 py-1 text-[15px] font-bold text-[#2B4373]">{t('common.sample')}</span>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#1B2A4E] text-[16px] font-bold text-[#A6CE39]" aria-hidden="true">GF</span>
          <p className="text-[16px] font-bold text-[#1B2A4E]">Gracefields Chapel</p>
        </div>
        {title && <h1 className="mt-6 text-[24px] font-bold leading-tight text-[#1B2A4E]">{title}</h1>}
        <div className="mt-5 space-y-4">{children}</div>
        {/* The prototype's preview role switcher, so testers can leave the sign in screens. */}
        <div className="mt-10 flex justify-center">
          <PreviewRolePicker />
        </div>
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="rounded-[12px] bg-[#FFF4E5] px-4 py-3 text-[15px] font-semibold text-[#8A4B00]">{children}</p>;
}
export function Note({ children }: { children: ReactNode }) {
  return <p role="status" className="rounded-[12px] bg-[#EEF6DA] px-4 py-3 text-[15px] font-semibold text-[#3D5A0A]">{children}</p>;
}
