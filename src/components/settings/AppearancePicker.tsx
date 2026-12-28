import { Check } from 'lucide-react';
import { ThemeChoice, useTheme } from '../../theme';

const OPTIONS: { id: ThemeChoice; label: string; detail: string }[] = [
  { id: 'light', label: 'Light', detail: 'The usual look' },
  { id: 'dark', label: 'Dark', detail: 'Easier at night' },
  { id: 'system', label: 'Auto', detail: 'Follows this device' },
];

/** A small drawing of the app in each look. Auto is half light, half dark. */
function Preview({ id }: { id: ThemeChoice }) {
  const pane = (dark: boolean) => (
    <span className={`flex h-full flex-1 flex-col gap-1 p-1.5 ${dark ? 'bg-[#14171E]' : 'bg-[#F4F6FA]'}`}>
      <span className="h-2 w-full rounded-[3px] bg-[#1B2A4E]" />
      <span className={`h-4 w-full rounded-[3px] ${dark ? 'bg-[#23262D]' : 'bg-[#FFFFFF]'}`} />
      <span className="flex gap-1">
        <span className="h-1.5 w-4 rounded-full bg-[#A6CE39]" />
        <span className={`h-1.5 w-3 rounded-full ${dark ? 'bg-[#3B434D]' : 'bg-[#DDE0E6]'}`} />
      </span>
    </span>
  );
  return (
    <span className="flex h-[58px] w-full overflow-hidden rounded-[10px] ring-1 ring-[#DDE0E6]" aria-hidden="true">
      {id === 'system' ? (
        <>
          {pane(false)}
          {pane(true)}
        </>
      ) : (
        pane(id === 'dark')
      )}
    </span>
  );
}

/** Light, Dark or Auto for this device. Light unless someone picks otherwise. Applies straight away; nothing to publish. */
export function AppearancePicker() {
  const [theme, setTheme] = useTheme();
  return (
    <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-2.5 sm:gap-3" data-appearance>
      {OPTIONS.map((o) => {
        const on = theme === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setTheme(o.id)}
            className={`relative flex flex-col gap-2 rounded-[14px] border-2 p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${
              on ? 'border-[#1B2A4E] bg-[#F7F8FB]' : 'border-[#DDE0E6] bg-white hover:border-[#93A3BC]'
            }`}
          >
            <Preview id={o.id} />
            <span className="px-0.5">
              <span className="block text-[13.5px] font-bold text-[#1B2A4E]">{o.label}</span>
              <span className="block text-[11.5px] leading-tight text-[#5C636B]">{o.detail}</span>
            </span>
            {on && (
              <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1B2A4E] text-white">
                <Check className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
