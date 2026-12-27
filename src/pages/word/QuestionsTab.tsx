import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Globe, HandHeart, Inbox, Lock, LucideIcon, MessageCircleQuestion, Send, ShieldAlert, Users } from 'lucide-react';
import { TINT, WordHead } from '../../components/word/WordHeroCard';
import { useSettings } from '../../context/SettingsContext';
import { createRequest } from '../../care/requests';
import { reportConcern } from '../../care/safeguarding';
import { careCtx, readCare, writeCare } from '../../care/store';
import { BranchId } from '../../settings/types';
import { answerQuestion, mayNeedSafeguarding, moveQuestion, QUESTION_TEAM, QuestionStatus, useWordQuestions, WordQuestion } from '../../word/questions';

type Filter = 'New' | 'Answered' | 'Passed on' | 'All';

const STATUS_LOOK: Record<QuestionStatus, { cls: string; icon: LucideIcon; label: string }> = {
  New: { cls: 'bg-[#F0A23B]/[0.14] text-[#945B12]', icon: Inbox, label: 'New' },
  Answered: { cls: 'bg-[#3BA776]/[0.12] text-[#246E4C]', icon: CheckCircle2, label: 'Answered' },
  'Moved to care': { cls: 'bg-[#FCE9E8] text-[#A42E27]', icon: HandHeart, label: 'In Prayer and care' },
  Safeguarding: { cls: 'bg-[#FCE9E8] text-[#A42E27]', icon: ShieldAlert, label: 'With Safeguarding' },
};

const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** M7: questions from members go to a named team. Answers are private, or for everyone without the asker's name. */
export function QuestionsTab() {
  const { user } = useSettings();
  const { list, update } = useWordQuestions();
  const [filter, setFilter] = useState<Filter>('New');
  const [openId, setOpenId] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const matches = (q: WordQuestion, f: Filter) => f === 'All' || (f === 'Passed on' ? q.status === 'Moved to care' || q.status === 'Safeguarding' : q.status === f);
  const shown = useMemo(() => list.filter((q) => matches(q, filter)).sort((a, b) => b.at.localeCompare(a.at)), [list, filter]);
  const open = list.find((q) => q.id === openId) ?? null;
  const save = (q: WordQuestion) => update((cur) => cur.map((x) => (x.id === q.id ? q : x)));

  const reply = (forEveryone: boolean) => {
    if (!open) return;
    const r = answerQuestion(open, user.name, answer, forEveryone, new Date().toISOString());
    if (!r.ok) return setNotice(r.error);
    save(r.question);
    setAnswer('');
    setNotice(forEveryone ? 'Answered for everyone, without the name.' : 'Answered privately.');
  };

  const toCare = () => {
    if (!open) return;
    const res = createRequest(
      user,
      { anonymous: false, personId: open.askerPersonId, personName: open.askerName, category: 'Spiritual', text: open.text.slice(0, 500), privacy: 'pastors', wantsContact: true, contactBy: 'Call', source: 'Pastor', branchId: open.branchId as BranchId },
      readCare(),
      new Date().toISOString(),
    );
    if (!res.ok) return setNotice(res.why);
    writeCare(res.store);
    save(moveQuestion(open, 'Moved to care', res.value.ref));
    setNotice(`Moved to Prayer and care as ${res.value.ref}, with its privacy rules.`);
  };

  const toSafeguarding = () => {
    if (!open) return;
    const res = reportConcern(user, { account: open.text, happenedAt: open.at, whoAtRisk: open.askerName, immediateDanger: false, doneSoFar: 'Raised from a Daily Word question to the pastoral team.', namedUserIds: [] }, readCare(), careCtx());
    if (!res.ok) return setNotice(res.why);
    writeCare(res.store);
    save(moveQuestion(open, 'Safeguarding', res.value.ref));
    setNotice(`Sent to Safeguarding as ${res.value.ref}.`);
  };

  return (
    <div className="space-y-6" data-word-questions-admin>
      <section className="gf-card flex flex-wrap items-center justify-between gap-4 p-6">
        <WordHead icon={Users} tint={TINT.teal} title={QUESTION_TEAM.name} detail={`${QUESTION_TEAM.members.join(' and ')} receive questions. They are never public comments.`} />
      </section>

      {notice && <div className="rounded-xl border border-[#DDE0E6] bg-white px-4 py-3 text-[13px] font-medium text-[#1B2A4E]" role="status">{notice}</div>}

      <div className="flex flex-wrap gap-2">
        {(['New', 'Answered', 'Passed on', 'All'] as Filter[]).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold ${filter === f ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'}`} data-q-filter={f}>
            {f}
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${filter === f ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{list.filter((q) => matches(q, f)).length}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <section className="gf-card divide-y divide-[#ECEEF2] overflow-hidden">
          {shown.length === 0 ? (
            <p className="p-6 text-[13px] text-[#5C636B]">No questions here.</p>
          ) : (
            shown.map((q) => {
              const look = STATUS_LOOK[q.status];
              return (
                <button key={q.id} type="button" onClick={() => { setOpenId(q.id); setAnswer(''); setNotice(null); }} className={`block w-full p-4 text-left hover:bg-[#F8F9FB] ${openId === q.id ? 'bg-[#F3F6FB]' : ''}`} data-q-row={q.id}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 text-[14px] font-bold text-[#1B2A4E]">{q.text}</p>
                    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${look.cls}`}><look.icon className="h-3.5 w-3.5" aria-hidden="true" />{look.label}</span>
                  </div>
                  <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#5C636B]">
                    <span className="inline-flex items-center gap-1">{q.visibility === 'private' ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : <Globe className="h-3.5 w-3.5" aria-hidden="true" />}{q.visibility === 'private' ? 'Private answer' : 'May answer for everyone'}</span>
                    <span>{when(q.at)}</span>
                  </p>
                </button>
              );
            })
          )}
        </section>

        <section className="gf-card p-6">
          {!open ? (
            <div className="py-16 text-center">
              <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E1F3F1] text-[#1E6B63]"><MessageCircleQuestion className="h-6 w-6" aria-hidden="true" /></span>
              <p className="text-[15px] font-bold text-[#1B2A4E]">Choose a question</p>
              <p className="mt-1 text-[13px] text-[#5C636B]">Answer it, or pass it on to Prayer and care or Safeguarding.</p>
            </div>
          ) : (
            <div className="space-y-5" data-q-open={open.id}>
              <WordHead icon={MessageCircleQuestion} tint={TINT.teal} title={open.text} detail={`From ${open.askerName}${open.about ? ` · about ${open.about.title}` : ''} · ${when(open.at)}`} />
              <p className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
                {open.visibility === 'private' ? <Lock className="h-4 w-4" aria-hidden="true" /> : <Globe className="h-4 w-4" aria-hidden="true" />}
                {open.visibility === 'private' ? 'The person asked for a private answer.' : 'The person allows an answer for everyone, without their name.'}
              </p>
              {mayNeedSafeguarding(open.text) && open.status === 'New' && (
                <p className="flex items-start gap-2 rounded-xl border border-[#E6C27A] bg-[#FFF8E8] p-3 text-[13px] font-medium text-[#1B2A4E]" data-q-safety-hint>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A00]" aria-hidden="true" />
                  This may be a safety concern. Consider Safeguarding before answering.
                </p>
              )}

              {open.answer && (
                <div className="rounded-xl bg-[#E1F3F1] p-4 text-[14px] text-[#1B2A4E]">
                  <p className="text-[12px] font-bold">{open.answeredBy}{open.forEveryone ? ' · answered for everyone' : ' · private answer'}</p>
                  <p className="mt-1">{open.answer}</p>
                </div>
              )}
              {open.movedRef && <p className="text-[13px] font-semibold text-[#A42E27]">Passed on as {open.movedRef}. It is handled there, with its privacy rules.</p>}

              {open.status === 'New' && (
                <>
                  <label className="block space-y-1 text-[13px]">
                    <span className="font-semibold text-[#1B2A4E]">Answer</span>
                    <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={5} className="w-full rounded-lg border border-[#DDE0E6] px-3 py-2 text-[14px]" data-q-answer />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => reply(false)} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1B2A4E] px-4 text-[13px] font-semibold text-white" data-q-reply="private"><Send className="h-4 w-4" aria-hidden="true" />Answer privately</button>
                    {open.visibility === 'everyone' && (
                      <button type="button" onClick={() => reply(true)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#1B2A4E] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E]" data-q-reply="everyone"><Globe className="h-4 w-4" aria-hidden="true" />Answer for everyone</button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-[#ECEEF2] pt-4">
                    <button type="button" onClick={toCare} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E]" data-q-care><HandHeart className="h-4 w-4" aria-hidden="true" />Move to Prayer and care</button>
                    <button type="button" onClick={toSafeguarding} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E5534B]/40 bg-white px-4 text-[13px] font-semibold text-[#A42E27]" data-q-safeguarding><ShieldAlert className="h-4 w-4" aria-hidden="true" />Send to Safeguarding</button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
