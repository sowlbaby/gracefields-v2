import { useState } from 'react';
import { CalendarPlus, CheckCircle2, ListChecks, Plus, Quote, Repeat, Send } from 'lucide-react';
import { TINT, WordHead } from '../../components/word/WordHeroCard';
import { useSettings } from '../../context/SettingsContext';
import { formatRef, parseStandardRef } from '../../word/canon';
import {
  MemoryCadence,
  decideMemoryVerse,
  lookupScriptureText,
  todayIso,
  useWordMgmt,
} from '../../word/management';

/** Management tab for Memory Verses: Weekly (default) or Daily cadence + approval. */
export function MemoryVersesTab() {
  const { state, update } = useWordMgmt();
  const { user } = useSettings();
  const [ref, setRef] = useState('PSA.23.1');
  const [startDate, setStartDate] = useState(todayIso());
  const [notice, setNotice] = useState<string | null>(null);

  const setCadence = (cadence: MemoryCadence) => {
    update((cur) => ({ ...cur, memoryCadence: cadence }));
    setNotice(`Memory verse schedule set to ${cadence === 'weekly' ? 'one new verse each week (default)' : 'one new verse each day'}.`);
  };

  const addVerse = () => {
    const norm = ref.trim().toUpperCase();
    if (!parseStandardRef(norm)) {
      setNotice('Enter a valid standard reference (for example PSA.23.1).');
      return;
    }
    const text = lookupScriptureText(norm, 'KJV') || `${formatRef(norm)} (import full Bible text in Library)`;
    const now = new Date().toISOString();
    update((cur) => ({
      ...cur,
      memoryVerses: [
        {
          id: `mv-${Date.parse(now)}`,
          ref: norm,
          version: 'KJV',
          text,
          startDate,
          cadence: cur.memoryCadence,
          status: 'Needs approval',
          authorId: user.id,
          approvals: [],
          createdAt: now,
        },
        ...cur.memoryVerses,
      ],
    }));
    setNotice(`Added ${formatRef(norm)} for pastor approval.`);
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 gf-card p-6">
        <WordHead icon={Repeat} tint={TINT.lemon} title="Memory verse schedule" detail="Default: one new verse each week, repeated gently from Monday to Sunday." />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCadence('weekly')}
            className={`h-10 rounded-lg border px-4 text-[13px] font-semibold ${
              state.memoryCadence === 'weekly'
                ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white'
                : 'border-[#DDE0E6] bg-white text-[#1B2A4E]'
            }`}
          >
            Weekly (default)
          </button>
          <button
            type="button"
            onClick={() => setCadence('daily')}
            className={`h-10 rounded-lg border px-4 text-[13px] font-semibold ${
              state.memoryCadence === 'daily'
                ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white'
                : 'border-[#DDE0E6] bg-white text-[#1B2A4E]'
            }`}
          >
            Daily
          </button>
        </div>
      </section>

      {notice && (
        <div className="rounded-xl border border-[#DDE0E6] bg-white px-4 py-3 text-[13px] font-medium text-[#1B2A4E]">
          {notice}
        </div>
      )}

      <section className="gf-card p-6">
        <WordHead as="h3" icon={CalendarPlus} tint={TINT.navy} title="Schedule a memory verse" detail="A pastor approves it before members see it." />
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-[13px]">
            <span className="font-semibold text-[#1B2A4E]">Standard code</span>
            <input
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="PSA.23.1"
              className="h-10 rounded-lg border border-[#DDE0E6] px-3 font-mono text-[12px]"
            />
          </label>
          <label className="space-y-1 text-[13px]">
            <span className="font-semibold text-[#1B2A4E]">Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 rounded-lg border border-[#DDE0E6] px-3 text-[13px]"
            />
          </label>
          <button
            type="button"
            onClick={addVerse}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1B2A4E] px-4 text-[13px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add for approval
          </button>
        </div>
      </section>

      <section className="divide-y divide-[#ECEEF2] overflow-hidden gf-card">
        <div className="px-6 py-5">
          <WordHead icon={ListChecks} tint={TINT.teal} title="Scheduled verses" detail={`${state.memoryVerses.length} verses · approved ones are live for members`} />
        </div>
        {state.memoryVerses.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
            <div className="flex max-w-2xl items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#F1F8E0] text-[#4A6114]"><Quote className="h-5 w-5" aria-hidden="true" /></span>
              <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-bold text-[#1B2A4E]">{formatRef(v.ref)}</span>
                <span className="rounded-full bg-[#E1F3F1] px-2 py-0.5 text-[11px] font-semibold text-[#1B2A4E]">
                  {v.version}
                </span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${v.status === 'Needs approval' ? 'bg-[#F0A23B]/[0.14] text-[#945B12]' : v.status === 'Draft' ? 'bg-[#F2F4F8] text-[#5C636B]' : 'bg-[#3BA776]/[0.12] text-[#246E4C]'}`}>
                  {v.status === 'Needs approval' ? <Send className="h-3.5 w-3.5" aria-hidden="true" /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  {v.status}
                </span>
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5C636B]"><Repeat className="h-3.5 w-3.5" aria-hidden="true" />{v.cadence} · from {v.startDate}</span>
              </div>
              <p className="mt-1.5 text-[14px] text-[#2F3640]">{v.text}</p>
              </div>
            </div>
            {v.status !== 'Approved' && v.authorId !== user.id && (
              <button
                type="button"
                onClick={() => {
                  const res = decideMemoryVerse(v, user.id, user.name, 'Approved');
                  if (!res.ok) {
                    setNotice(res.error);
                    return;
                  }
                  update((cur) => ({
                    ...cur,
                    memoryVerses: cur.memoryVerses.map((item) => (item.id === v.id ? res.item : item)),
                  }));
                  setNotice(`Approved memory verse ${formatRef(v.ref)}.`);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1B2A4E] px-3 text-[12px] font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Approve
              </button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
