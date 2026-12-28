import { Gauge, Smartphone, Sparkles } from 'lucide-react';
import { LowDataChoice, setLowDataChoice, useLowData } from '../../member/lowData';
import { ChoiceCard, StatusPill } from '../../components/pwa';
import { card } from '../../components/member/memberUi';

/** Part 10. Low data mode, from Me > Data use. Applies straight away and stays on this phone. */
export function DataUseTab() {
  const { on, choice, phone } = useLowData();
  const options: { value: LowDataChoice; icon: typeof Gauge; title: string; detail: string }[] = [
    { value: 'auto', icon: Smartphone, title: 'Follow my phone', detail: phone ? 'Your phone is saving data, so low data mode is on.' : 'On when your phone’s Data Saver is on or the network is 2G.' },
    { value: 'on', icon: Gauge, title: 'Always use low data', detail: 'Best on small bundles.' },
    { value: 'off', icon: Sparkles, title: 'Show everything', detail: 'Pictures and previews load as usual.' },
  ];
  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-data>
      <section className={`${card} p-4`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-p-lead font-semibold text-p-navy">Low data mode</h2>
          <StatusPill tone={on ? 'ok' : 'info'}>{on ? 'On' : 'Off'}</StatusPill>
        </div>
        <p className="mt-1 text-p-body text-p-quiet">Uses less of your data bundle. Everything still works.</p>
        <ul className="mt-3 space-y-1.5 text-p-body text-p-navy">
          <li>• No drawings or photos; names show initials</li>
          <li>• No previews of links in chat</li>
          <li>• Pages load only when you open them</li>
        </ul>
      </section>
      <fieldset className="space-y-3">
        <legend className="mb-2 text-p-lead font-semibold text-p-navy">Choose</legend>
        {options.map((o) => (
          <ChoiceCard key={o.value} name="lowdata" value={o.value} icon={o.icon} title={o.title} detail={o.detail} checked={choice === o.value} onChange={() => setLowDataChoice(o.value)} data-lowdata={o.value} />
        ))}
      </fieldset>
      <p className="text-p-label text-p-quiet">This choice is for this phone only and stays after you sign out.</p>
    </div>
  );
}
