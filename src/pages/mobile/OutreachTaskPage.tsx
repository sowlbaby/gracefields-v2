import { useState } from 'react';
import { Check, MessageCircle, Phone } from 'lucide-react';
import { MobilePreviewFrame } from '../../components/mobile/MobilePreviewFrame';
import { FormField, StatusPill, inputBaseClasses } from '../../components/ui';

const QUEUE = [
  {
    id: 'o-1',
    name: 'Kwame Mensah',
    initials: 'KM',
    phone: '055 219 4012',
    branch: 'Branch 2 · Ayeduase',
    visit: 'Visit 1',
    attemptsDone: 0,
    sla: 'Overdue',
  },
  {
    id: 'o-2',
    name: 'Maame Yaa Asante',
    initials: 'MY',
    phone: '024 612 9084',
    branch: 'Ahodwo · Nhyiaeso',
    visit: 'Visit 2',
    attemptsDone: 1,
    sla: 'Due today',
  },
];

const OUTCOMES = [
  'Reached',
  'No answer',
  'Prayer needed',
  'Interested',
  'Wrong number',
  'Other church',
];

function toWa(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return `https://wa.me/${d.startsWith('0') ? `233${d.slice(1)}` : d}`;
}

export function OutreachTaskPage() {
  const [index, setIndex] = useState(0);
  const [selectedOutcome, setSelectedOutcome] = useState('Reached');
  const [note, setNote] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const task = QUEUE[index];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedBanner(true);
    window.setTimeout(() => {
      setSavedBanner(false);
      setNote('');
      setIndex((prev) => (prev + 1) % QUEUE.length);
    }, 900);
  };

  return (
    <MobilePreviewFrame>
      <div className="min-h-[720px] flex flex-col">
        <header className="gf-hero-gradient px-6 pt-8 pb-12 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-bold text-white">Outreach</h2>
              <p className="text-xs text-white/75">
                Task {index + 1} of {QUEUE.length} · Sample data
              </p>
            </div>
            <StatusPill
              label={task.sla}
              variant={task.sla === 'Overdue' ? 'danger' : 'warning'}
            />
          </div>
        </header>

        <div className="-mt-7 flex-1 space-y-4 px-4 pb-8">
          {/* Contact Card */}
          <div className="gf-card p-5 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#1B2A4E] text-lg font-bold text-white">
              {task.initials}
            </span>
            <h3 className="mt-3 text-[18px] font-bold text-[#1B2A4E]">
              {task.name}
            </h3>
            <p className="mt-0.5 text-[13px] text-[#8A919A]">
              {task.branch} · {task.visit}
            </p>

            {/* Fish model dots */}
            <div className="mt-4 flex items-center justify-center gap-2">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    task.attemptsDone >= step
                      ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                      : 'bg-[#F2F4F8] text-[#8A919A]'
                  }`}
                >
                  #{step}
                </span>
              ))}
            </div>

            {/* Big 48px Call & WhatsApp Buttons */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <a
                href={`tel:${task.phone.replace(/\s+/g, '')}`}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#1B2A4E] text-[14px] font-bold text-white"
              >
                <Phone className="h-4 w-4" />
                Call
              </a>
              <a
                href={toWa(task.phone)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            </div>
          </div>

          {/* Outcome Chips Form */}
          <form onSubmit={handleSave} className="gf-card space-y-4 p-5">
            <p className="text-[14px] font-bold text-[#1B2A4E]">
              Log outcome
            </p>

            <div className="grid grid-cols-2 gap-2">
              {OUTCOMES.map((outcome) => (
                <button
                  key={outcome}
                  type="button"
                  onClick={() => setSelectedOutcome(outcome)}
                  className={`min-h-[44px] rounded-full px-3 text-[13px] font-bold transition-colors ${
                    selectedOutcome === outcome
                      ? 'bg-[#1B2A4E] text-white'
                      : 'bg-[#F2F4F8] text-[#363F48]'
                  }`}
                >
                  {outcome}
                </button>
              ))}
            </div>

            <FormField id="out-note" label="Note">
              <textarea
                id="out-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Quick summary..."
                className={inputBaseClasses}
              />
            </FormField>

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"
            >
              {savedBanner ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={3} />
                  Saved — loading next
                </>
              ) : (
                'Save & next task'
              )}
            </button>
          </form>
        </div>
      </div>
    </MobilePreviewFrame>
  );
}
