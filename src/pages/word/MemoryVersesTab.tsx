import { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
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
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DDE0E6] bg-white p-6">
        <div>
          <h2 className="text-[16px] font-bold text-[#1B2A4E]">Memory verse schedule</h2>
          <p className="mt-1 text-[13px] text-[#5C636B]">
            Default: one new verse each week, repeated gently from Monday to Sunday.
          </p>
        </div>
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

      <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
        <h3 className="text-[15px] font-bold text-[#1B2A4E]">Schedule a memory verse</h3>
        <div className="mt-3 flex flex-wrap items-end gap-3">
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

      <section className="divide-y divide-[#ECEEF2] overflow-hidden rounded-2xl border border-[#DDE0E6] bg-white">
        {state.memoryVerses.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-bold text-[#1B2A4E]">{formatRef(v.ref)}</span>
                <span className="rounded-full bg-[#E1F3F1] px-2 py-0.5 text-[11px] font-semibold text-[#1B2A4E]">
                  {v.version}
                </span>
                <span className="rounded-full bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-semibold text-[#5C636B]">
                  {v.status} · {v.cadence} · from {v.startDate}
                </span>
              </div>
              <p className="mt-1.5 text-[14px] text-[#2F3640]">{v.text}</p>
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
