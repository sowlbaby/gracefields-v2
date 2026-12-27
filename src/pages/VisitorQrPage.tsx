import { useState } from 'react';
import { CheckCircle2, QrCode, Smartphone } from 'lucide-react';
import { AkwaabaQrPanel } from '../components/assimilation/AkwaabaQrPanel';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { MobilePreviewFrame } from '../components/mobile/MobilePreviewFrame';
import { useVisitors } from '../context/VisitorsContext';
import { SERVICE_QR_OPTIONS } from '../data/akwaabaData';
import { formatGhanaPhone } from '../components/people/personVisuals';
import { FormField, GfToggle, inputBaseClasses } from '../components/ui';
import { useChurch, useSettingValue } from '../settings/useProcessRules';
import { ConsentNote, useConsentVersion } from '../components/settings/SystemPanels';
import { LogoBadge } from '../components/settings/SystemPanels';

export function VisitorQrPage() {
  const localities = useSettingValue<string[]>('lists.localities');
  const church = useChurch();
  const referrals = useSettingValue<string[]>('lists.referral');
  const { registerVisitor } = useVisitors();

  const [mode, setMode] = useState<'admin' | 'preview'>('admin');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState('Ahodwo');
  const [howHeard, setHowHeard] = useState('Social');
  const [service] = useState(SERVICE_QR_OPTIONS[1].label);
  const [consent, setConsent] = useState(true);
  const consentVersion = useConsentVersion();
  const [doneName, setDoneName] = useState<string | null>(null);

  const handleSelfSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !consent) return;
    const parts = name.trim().split(/\s+/);
    const saved = registerVisitor(
      {
        firstName: parts[0] ?? name.trim(),
        lastName: parts.slice(1).join(' ') || 'Visitor',
        phone: formatGhanaPhone(phone),
        whatsappSameAsPhone: true,
        locality,
        branchName: 'Ahodwo (Main)',
        serviceAttended: service,
        howHeard,
        consent,
        consentVersion,
        source: 'QR',
      },
      'QR Self Check-in',
    );
    setDoneName(saved.fullName);
  };

  return (
    <div className="space-y-6 pb-10">
      <VisitorsHeroCard
        title="QR self-registration"
        subtitle="Service codes & phone check-in"
        tooltip="Switch between the printable QR poster and the visitor's phone view."
        extraActions={
          <div className="inline-flex rounded-full bg-white/14 p-1">
            <button
              type="button"
              onClick={() => setMode('admin')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                mode === 'admin' ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'
              }`}
            >
              <QrCode className="h-4 w-4" />
              Admin poster
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                mode === 'preview' ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              Visitor view
            </button>
          </div>
        }
      />

      {mode === 'admin' ? (
        <AkwaabaQrPanel defaultBranch="Ahodwo (Main)" />
      ) : (
        <div className="flex justify-center">
          <MobilePreviewFrame>
            <div className="min-h-[640px] bg-[#F4F6FA]">
              <header className="gf-hero-gradient px-6 pt-8 pb-10 text-center text-white">
                <LogoBadge size={48} className="mx-auto" />
                <h3 className={church.nameInLogo ? 'sr-only' : 'mt-3 text-[19px] font-bold text-white'}>{church.name}</h3>
                <p className="mt-1 text-[12px] text-white/75">Welcome! Please sign in</p>
              </header>

              <div className="-mt-5 px-4 pb-8">
                {doneName ? (
                  <div className="gf-card space-y-4 p-7 text-center">
                    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#3BA776]/14 text-[#1F6B4A]">
                      <CheckCircle2 className="h-8 w-8" />
                    </span>
                    <h4 className="text-[20px] font-bold text-[#1B2A4E]">Welcome, {doneName}!</h4>
                    <p className="text-[13px] text-[#8A919A]">
                      Our Akwaaba team will reach out this week.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setName('');
                        setPhone('');
                        setDoneName(null);
                      }}
                      className="min-h-[46px] w-full rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSelfSubmit} className="gf-card space-y-4 p-5">
                    <FormField id="qr-v-name" label="Full name" required>
                      <input
                        id="qr-v-name"
                        type="text"
                        required
                        placeholder="Your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={inputBaseClasses}
                      />
                    </FormField>

                    <FormField id="qr-v-phone" label="Phone" required>
                      <input
                        id="qr-v-phone"
                        type="tel"
                        required
                        placeholder="024 000 0000"
                        value={phone}
                        onChange={(e) => setPhone(formatGhanaPhone(e.target.value))}
                        className={`${inputBaseClasses} tabular-nums`}
                      />
                    </FormField>

                    <FormField id="qr-v-loc" label="Area">
                      <select
                        id="qr-v-loc"
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        className={inputBaseClasses}
                      >
                        {localities.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField id="qr-v-heard" label="How heard">
                      <select
                        id="qr-v-heard"
                        value={howHeard}
                        onChange={(e) => setHowHeard(e.target.value)}
                        className={inputBaseClasses}
                      >
                        {referrals.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <div className="flex items-center justify-between gap-2">
                      <GfToggle
                        checked={consent}
                        onChange={setConsent}
                        label="Keep in touch"
                      />
                    </div>
                    <ConsentNote />

                    <button
                      type="submit"
                      disabled={!consent}
                      className="min-h-[48px] w-full rounded-full bg-[#A6CE39] text-[14.5px] font-bold text-[#1B2A4E] disabled:opacity-45"
                    >
                      Check in
                    </button>
                  </form>
                )}
              </div>
            </div>
          </MobilePreviewFrame>
        </div>
      )}
    </div>
  );
}
