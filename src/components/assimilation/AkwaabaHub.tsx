import { useState } from 'react';
import { QrCode, Smartphone, Table2 } from 'lucide-react';
import { AssimPersonCard } from '../../data/assimilationData';
import { AkwaabaSubmission } from '../../data/akwaabaData';
import { AkwaabaMobileForm } from './AkwaabaMobileForm';
import { AkwaabaQrPanel } from './AkwaabaQrPanel';
import { AkwaabaBulkEntry } from './AkwaabaBulkEntry';

type AkwaabaMode = 'mobile' | 'qr' | 'bulk';

interface AkwaabaHubProps {
  branch: string;
  people: AssimPersonCard[];
  onSubmitVisitor: (payload: AkwaabaSubmission) => void;
  onSaveBulk: (payloads: AkwaabaSubmission[]) => void;
}

const MODES: { id: AkwaabaMode; label: string; icon: typeof Smartphone }[] = [
  { id: 'mobile', label: 'Mobile capture', icon: Smartphone },
  { id: 'qr', label: 'QR self check-in', icon: QrCode },
  { id: 'bulk', label: 'Bulk paper entry', icon: Table2 },
];

export function AkwaabaHub({
  branch,
  people,
  onSubmitVisitor,
  onSaveBulk,
}: AkwaabaHubProps) {
  const [mode, setMode] = useState<AkwaabaMode>('mobile');

  return (
    <div className="space-y-6">
      {/* Sub-mode switcher bar */}
      <div className="gf-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="inline-flex flex-wrap gap-1 rounded-full bg-[#F2F4F8] p-1">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
                  active
                    ? 'bg-[#1B2A4E] text-white'
                    : 'text-[#5C636B] hover:text-[#1B2A4E]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>

        <span className="rounded-full bg-[#F1F8E0] px-3 py-1 text-[11.5px] font-bold text-[#3F5D0A]">
          Auto welcome SMS + 72h task
        </span>
      </div>

      {mode === 'mobile' && (
        <AkwaabaMobileForm
          branch={branch}
          people={people}
          onSubmitVisitor={onSubmitVisitor}
        />
      )}
      {mode === 'qr' && <AkwaabaQrPanel defaultBranch={branch} />}
      {mode === 'bulk' && (
        <AkwaabaBulkEntry
          branch={branch}
          people={people}
          onSaveBulk={onSaveBulk}
        />
      )}
    </div>
  );
}
