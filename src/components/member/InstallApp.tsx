import { useState } from 'react';
import { CheckCircle2, Download, PlusSquare, Share } from 'lucide-react';
import { promptInstall, useInstallWay } from '../../member/pwa';
import { Note, Primary, card } from './memberUi';

/** Install app, from Me. Android uses the browser's prompt; iPhone gets picture steps. */
export function InstallApp() {
  const way = useInstallWay();
  const [note, setNote] = useState('');
  return (
    <section className={`${card} space-y-4 p-4 text-[16px]`} data-install={way}>
      {way === 'installed' && (
        <p className="flex items-center gap-2 font-bold text-[#1B2A4E]">
          <CheckCircle2 className="h-5 w-5 text-[#3D7A1C]" aria-hidden="true" />
          The app is installed on this phone.
        </p>
      )}
      {way === 'prompt' && (
        <>
          <p className="text-[#363F48]">Add Gracefields to your home screen. It opens faster and works with little data.</p>
          <Primary onClick={async () => setNote((await promptInstall()) ? 'Installed. Open Gracefields from your home screen.' : '')}>
            <Download className="h-5 w-5" aria-hidden="true" />
            Install app
          </Primary>
        </>
      )}
      {way === 'iphone' && (
        <>
          <ol className="space-y-3">
            {[
              [Share, 'Tap Share at the bottom of Safari.'],
              [PlusSquare, 'Choose Add to Home Screen.'],
              [Download, 'Tap Add. Open Gracefields from your home screen.'],
            ].map(([Icon, text], i) => {
              const I = Icon as typeof Share;
              return (
                <li key={i} className="flex items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#2B4373]"><I className="h-6 w-6" aria-hidden="true" /></span>
                  <span className="text-[#1B2A4E]">{i + 1}. {text as string}</span>
                </li>
              );
            })}
          </ol>
          <p className="text-[15px] text-[#5C636B]">Install before turning on notifications. You may need to sign in once more in the installed app.</p>
        </>
      )}
      {way === 'menu' && <p className="text-[#363F48]">Open your browser menu and choose Install app or Add to Home screen.</p>}
      {note && <Note>{note}</Note>}
    </section>
  );
}
