import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, Ban, BookMarked, CheckCircle2, CircleDashed, Clock, FilePen, Globe, LucideIcon, PenLine, RotateCcw, Send, ShieldCheck, Undo2, User } from 'lucide-react';
import { TINT, WordHead } from '../../components/word/WordHeroCard';
import { useSettings } from '../../context/SettingsContext';
import { BRANCH_REGISTRY } from '../../settings/branches';
import { formatRef } from '../../word/canon';
import { APPROVED_VERSIONS } from '../../word/licences';
import {
  DevotionalItem,
  DevotionalStatus,
  countWords,
  decideDevotional,
  withdrawDevotional,
  isMessageLengthInRange,
  lookupScriptureText,
  submitDevotionalForApproval,
  todayIso,
  useWordMgmt,
} from '../../word/management';
import { BibleVersionId } from '../../word/types';

type FilterKind = 'All' | 'Needs approval' | 'Ready' | 'Draft' | 'Returned' | 'Reserve';

function emptyDraft(authorId: string, writer: string): DevotionalItem {
  const now = new Date().toISOString();
  return {
    id: `dev-${Date.parse(now)}`,
    title: '',
    series: '',
    scriptureRef: 'PSA.23.1',
    scriptureVersion: 'KJV',
    scriptureText: lookupScriptureText('PSA.23.1', 'KJV'),
    message: '',
    questions: [''],
    action: '',
    prayer: '',
    writer,
    authorId,
    language: 'en',
    audience: { kind: 'church' },
    date: todayIso(),
    status: 'Draft',
    approvals: [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * M2. Write, review, approve, and reserve devotionals.
 * Strict guardrails: human-written only (no AI), author cannot approve own devotional,
 * media requires source + permission, and only approved devotionals can be published.
 */
const STATUS_LOOK: Record<DevotionalStatus, { cls: string; icon: LucideIcon }> = {
  Draft: { cls: 'bg-[#F2F4F8] text-[#5C636B]', icon: CircleDashed },
  'Needs approval': { cls: 'bg-[#F0A23B]/[0.14] text-[#945B12]', icon: Send },
  Approved: { cls: 'bg-[#3BA776]/[0.12] text-[#246E4C]', icon: CheckCircle2 },
  Scheduled: { cls: 'bg-[#E8ECF5] text-[#1B2A4E]', icon: Clock },
  Published: { cls: 'bg-[#3BA776]/[0.12] text-[#246E4C]', icon: Globe },
  Returned: { cls: 'bg-[#E5534B]/[0.12] text-[#A42E27]', icon: Undo2 },
  Reserve: { cls: 'bg-[#EFEAFB] text-[#5B3FA8]', icon: Archive },
  Withdrawn: { cls: 'bg-[#E5534B]/[0.12] text-[#A42E27]', icon: Ban },
};

function StatusChip({ status }: { status: DevotionalStatus }) {
  const { cls, icon: Icon } = STATUS_LOOK[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${cls}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}

export function DevotionalsTab() {
  const { state, update } = useWordMgmt();
  const { user } = useSettings();
  const [filter, setFilter] = useState<FilterKind>('All');
  const [editing, setEditing] = useState<DevotionalItem | null>(null);
  const [returnNote, setReturnNote] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [audioSource, setAudioSource] = useState('');
  const [audioPermission, setAudioPermission] = useState('');
  const [imageSource, setImageSource] = useState('');
  const [imagePermission, setImagePermission] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  // The hero's Write devotional and Review queue buttons arrive here as ?new=1 and ?filter=.
  const [params, setParams] = useSearchParams();

  const matches = (d: DevotionalItem, f: FilterKind) =>
    f === 'All' || (f === 'Ready' ? d.status === 'Approved' || d.status === 'Scheduled' || d.status === 'Published' : d.status === f);
  const countFor = (f: FilterKind) => state.devotionals.filter((d) => matches(d, f)).length;
  const filtered = useMemo(() => state.devotionals.filter((d) => matches(d, filter)), [state.devotionals, filter]);

  const startNew = () => {
    const fresh = emptyDraft(user.id, user.name);
    setEditing(fresh);
    setAudioSource('');
    setAudioPermission('');
    setImageSource('');
    setImagePermission('');
    setReturnNote('');
    setNotice(null);
  };

  useEffect(() => {
    const f = params.get('filter') as FilterKind | null;
    if (!params.has('new') && !f) return;
    if (f) setFilter(f);
    if (params.has('new')) startNew();
    setParams({}, { replace: true });
  }, [params]);

  const openItem = (d: DevotionalItem) => {
    setEditing({ ...d, questions: d.questions.length ? [...d.questions] : [''] });
    setAudioSource(d.audio?.source ?? '');
    setAudioPermission(d.audio?.permission ?? '');
    setImageSource(d.picture?.source ?? '');
    setImagePermission(d.picture?.permission ?? '');
    setReturnNote('');
    setNotice(null);
  };

  const buildEditedItem = (statusOverride?: DevotionalStatus): DevotionalItem | null => {
    if (!editing) return null;
    const autoText = lookupScriptureText(editing.scriptureRef, editing.scriptureVersion) || editing.scriptureText;
    return {
      ...editing,
      scriptureText: autoText,
      questions: editing.questions.filter((q) => q.trim().length > 0),
      audio: audioSource || audioPermission ? { source: audioSource, permission: audioPermission } : undefined,
      picture: imageSource || imagePermission ? { source: imageSource, permission: imagePermission } : undefined,
      status: statusOverride ?? editing.status,
      updatedAt: new Date().toISOString(),
    };
  };

  const persist = (item: DevotionalItem, msg: string) => {
    update((cur) => {
      const exists = cur.devotionals.some((d) => d.id === item.id);
      return {
        ...cur,
        devotionals: exists
          ? cur.devotionals.map((d) => (d.id === item.id ? item : d))
          : [item, ...cur.devotionals],
      };
    });
    setEditing(item);
    setNotice(msg);
  };

  const handleSubmitApproval = () => {
    const next = buildEditedItem();
    if (!next) return;
    const res = submitDevotionalForApproval(next);
    if (!res.ok) {
      setNotice(res.error);
      return;
    }
    persist(res.item, 'Sent for pastor approval. It will not publish until approved by another reviewer.');
  };

  const handleDecide = (decision: 'Approved' | 'Returned') => {
    if (!editing) return;
    const res = decideDevotional(editing, user.id, user.name, decision, returnNote);
    if (!res.ok) {
      setNotice(res.error);
      return;
    }
    persist(res.item, decision === 'Approved' ? 'Approved and ready for publishing.' : 'Returned to writer with your note.');
    setReturnNote('');
  };

  const handleWithdraw = () => {
    if (!editing) return;
    const res = withdrawDevotional(editing, user.name, withdrawReason);
    if (!res.ok) return setNotice(res.error);
    persist(res.item, 'Withdrawn. Members no longer see it; open phones drop it within a minute, and the reserve fills the day.');
    setWithdrawReason('');
  };

  const wordCount = editing ? countWords(editing.message) : 0;
  const lengthOk = editing ? isMessageLengthInRange(editing.message) : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBE7E4] bg-[#E1F3F1] px-4 py-3 text-[13px] font-medium text-[#1B2A4E]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Human-written devotionals only. AI may not write or publish devotionals. Only approved items go live.</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(['All', 'Needs approval', 'Ready', 'Draft', 'Returned', 'Reserve'] as FilterKind[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold ${
              filter === f ? 'bg-[#1B2A4E] text-white' : 'border border-[#DDE0E6] bg-white text-[#1B2A4E]'
            }`}
            aria-pressed={filter === f}
          >
            {f}
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${filter === f ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#F2F4F8] text-[#5C636B]'}`}>{countFor(f)}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* List */}
        <section className="divide-y divide-[#ECEEF2] overflow-hidden gf-card">
          {filtered.length === 0 ? (
            <p className="p-6 text-[13px] text-[#5C636B]">No devotionals match this filter.</p>
          ) : (
            filtered.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => openItem(d)}
                data-dev-row={d.id}
                className={`block w-full p-4 text-left hover:bg-[#F8F9FB] ${
                  editing?.id === d.id ? 'bg-[#F3F6FB]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[14px] font-bold text-[#1B2A4E]">{d.title || 'Untitled draft'}</p>
                  <StatusChip status={d.status} />
                </div>
                <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#5C636B]">
                  <span className="inline-flex items-center gap-1"><BookMarked className="h-3.5 w-3.5" aria-hidden="true" />{formatRef(d.scriptureRef)}</span>
                  <span className="inline-flex items-center gap-1"><User className="h-3.5 w-3.5" aria-hidden="true" />{d.writer}</span>
                </p>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#5C636B]">
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{d.date ?? 'Unscheduled'}</span>
                  <span className="inline-flex items-center gap-1"><Globe className="h-3.5 w-3.5" aria-hidden="true" />{d.language === 'tw' ? 'Asante Twi' : 'English'}</span>
                </p>
              </button>
            ))
          )}
        </section>

        {/* Composer / Approval Panel */}
        <section className="gf-card p-6">
          {!editing ? (
            <div className="py-16 text-center">
              <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E1F3F1] text-[#1E6B63]"><PenLine className="h-6 w-6" aria-hidden="true" /></span>
              <p className="text-[15px] font-bold text-[#1B2A4E]">Select a devotional or write a new one</p>
              <p className="mt-1 text-[13px] text-[#5C636B]">
                Every scripture fills automatically from the approved Bible library.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEEF2] pb-3">
                <WordHead icon={FilePen} tint={TINT.teal} title={editing.title || 'New devotional'} detail={<span className="inline-flex items-center gap-2">Status <StatusChip status={editing.status} /></span>} />
              </div>

              {notice && (
                <div className="rounded-xl border border-[#DDE0E6] bg-[#F8F9FB] px-3 py-2 text-[13px] font-medium text-[#1B2A4E]">
                  {notice}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Title</span>
                  <input
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] px-3"
                  />
                </label>
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Theme or series</span>
                  <input
                    value={editing.series}
                    onChange={(e) => setEditing({ ...editing, series: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] px-3"
                  />
                </label>
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Scripture reference (BOOK.CH.V)</span>
                  <input
                    value={editing.scriptureRef}
                    onChange={(e) => {
                      const ref = e.target.value.toUpperCase();
                      setEditing({
                        ...editing,
                        scriptureRef: ref,
                        scriptureText: lookupScriptureText(ref, editing.scriptureVersion) || editing.scriptureText,
                      });
                    }}
                    placeholder="PSA.23.1"
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] px-3 font-mono text-[12px]"
                  />
                </label>
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Bible version</span>
                  <select
                    value={editing.scriptureVersion}
                    onChange={(e) => {
                      const ver = e.target.value as BibleVersionId;
                      setEditing({
                        ...editing,
                        scriptureVersion: ver,
                        scriptureText: lookupScriptureText(editing.scriptureRef, ver) || editing.scriptureText,
                      });
                    }}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] bg-white px-3"
                  >
                    {APPROVED_VERSIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="rounded-xl border border-[#CBE7E4] bg-[#E1F3F1] p-3 text-[13px] text-[#1B2A4E]">
                <p className="text-[11px] font-bold uppercase">
                  Auto-filled scripture ({formatRef(editing.scriptureRef)} · {editing.scriptureVersion})
                </p>
                <p className="mt-1">
                  {lookupScriptureText(editing.scriptureRef, editing.scriptureVersion) ||
                    editing.scriptureText ||
                    'Not yet imported in the Bible Library for this reference.'}
                </p>
              </div>

              <label className="block space-y-1 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1B2A4E]">Message (short paragraphs)</span>
                  <span className={`text-[12px] font-semibold ${lengthOk ? 'text-[#1B2A4E]' : 'text-[#5C636B]'}`}>
                    {wordCount} words (guide: 200–350)
                  </span>
                </div>
                <textarea
                  rows={7}
                  value={editing.message}
                  onChange={(e) => setEditing({ ...editing, message: e.target.value })}
                  className="w-full rounded-xl border border-[#DDE0E6] p-3 text-[13px]"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Think about it (question 1)</span>
                  <input
                    value={editing.questions[0] ?? ''}
                    onChange={(e) => {
                      const nextQ = [...editing.questions];
                      nextQ[0] = e.target.value;
                      setEditing({ ...editing, questions: nextQ });
                    }}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] px-3"
                  />
                </label>
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Do it today (one action)</span>
                  <input
                    value={editing.action}
                    onChange={(e) => setEditing({ ...editing, action: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] px-3"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-[13px]">
                <span className="font-semibold text-[#1B2A4E]">Closing prayer</span>
                <textarea
                  rows={2}
                  value={editing.prayer}
                  onChange={(e) => setEditing({ ...editing, prayer: e.target.value })}
                  className="w-full rounded-xl border border-[#DDE0E6] p-3 text-[13px]"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-4">
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Writer</span>
                  <input
                    value={editing.writer}
                    onChange={(e) => setEditing({ ...editing, writer: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] px-3"
                  />
                </label>
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Language</span>
                  <select
                    value={editing.language}
                    onChange={(e) => setEditing({ ...editing, language: e.target.value as 'en' | 'tw' })}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] bg-white px-3"
                  >
                    <option value="en">English</option>
                    <option value="tw">Asante Twi</option>
                  </select>
                </label>
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Audience</span>
                  <select
                    value={editing.audience.kind === 'church' ? 'church' : editing.audience.branchId}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        audience:
                          e.target.value === 'church'
                            ? { kind: 'church' }
                            : { kind: 'branch', branchId: e.target.value },
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] bg-white px-3"
                  >
                    <option value="church">Whole church</option>
                    {BRANCH_REGISTRY.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-[13px]">
                  <span className="font-semibold text-[#1B2A4E]">Date</span>
                  <input
                    type="date"
                    value={editing.date ?? ''}
                    onChange={(e) => setEditing({ ...editing, date: e.target.value || undefined })}
                    className="h-10 w-full rounded-lg border border-[#DDE0E6] px-3"
                  />
                </label>
              </div>

              {/* Source & permission metadata */}
              <div className="grid gap-4 rounded-xl border border-[#DDE0E6] bg-[#F8F9FB] p-4 sm:grid-cols-2">
                <label className="space-y-1 text-[12px]">
                  <span className="font-semibold text-[#1B2A4E]">Audio source (optional)</span>
                  <input
                    value={audioSource}
                    onChange={(e) => setAudioSource(e.target.value)}
                    placeholder="e.g. Church studio recording"
                    className="h-9 w-full rounded-lg border border-[#DDE0E6] bg-white px-2.5"
                  />
                </label>
                <label className="space-y-1 text-[12px]">
                  <span className="font-semibold text-[#1B2A4E]">Audio permission</span>
                  <input
                    value={audioPermission}
                    onChange={(e) => setAudioPermission(e.target.value)}
                    placeholder="e.g. Owned by Gracefields Chapel"
                    className="h-9 w-full rounded-lg border border-[#DDE0E6] bg-white px-2.5"
                  />
                </label>
                <label className="space-y-1 text-[12px]">
                  <span className="font-semibold text-[#1B2A4E]">Picture source (optional)</span>
                  <input
                    value={imageSource}
                    onChange={(e) => setImageSource(e.target.value)}
                    placeholder="e.g. Approved church artwork"
                    className="h-9 w-full rounded-lg border border-[#DDE0E6] bg-white px-2.5"
                  />
                </label>
                <label className="space-y-1 text-[12px]">
                  <span className="font-semibold text-[#1B2A4E]">Picture permission</span>
                  <input
                    value={imagePermission}
                    onChange={(e) => setImagePermission(e.target.value)}
                    placeholder="e.g. Written permission on file"
                    className="h-9 w-full rounded-lg border border-[#DDE0E6] bg-white px-2.5"
                  />
                </label>
              </div>

              {/* Save / Submit actions */}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = buildEditedItem('Draft');
                    if (next) persist(next, 'Saved as draft.');
                  }}
                  className="h-10 rounded-lg border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E]"
                >
                  Save draft
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = buildEditedItem('Reserve');
                    if (next) persist({ ...next, date: undefined }, 'Saved to reserve bank.');
                  }}
                  className="h-10 rounded-lg border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E]"
                >
                  Save to reserve
                </button>
                <button
                  type="button"
                  onClick={handleSubmitApproval}
                  className="h-10 rounded-lg bg-[#1B2A4E] px-4 text-[13px] font-semibold text-white"
                >
                  Send for approval
                </button>
              </div>

              {(editing.status === 'Published' || editing.status === 'Scheduled') && (
                <div className="space-y-2 rounded-xl border border-[#E5534B]/30 bg-[#FCE9E8]/40 p-4" data-dev-withdraw>
                  <p className="flex items-center gap-2 text-[13px] font-bold text-[#A42E27]"><Ban className="h-4 w-4" aria-hidden="true" />Withdraw this devotional</p>
                  <p className="text-[12px] text-[#5C636B]">Use this for a mistake found after approval. It is kept in the record and the reserve fills the day.</p>
                  <div className="flex flex-wrap gap-2">
                    <input value={withdrawReason} onChange={(e) => setWithdrawReason(e.target.value)} placeholder="Reason (required)" className="h-9 min-w-[240px] flex-1 rounded-lg border border-[#DDE0E6] bg-white px-3 text-[12px]" data-dev-withdraw-reason />
                    <button type="button" onClick={handleWithdraw} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#A42E27] px-3 text-[12px] font-semibold text-white" data-dev-withdraw-go><Ban className="h-4 w-4" aria-hidden="true" />Withdraw</button>
                  </div>
                </div>
              )}
              {editing.withdrawn && (
                <p className="rounded-xl bg-[#FCE9E8] px-4 py-3 text-[13px] text-[#A42E27]" data-dev-withdrawn>Withdrawn by {editing.withdrawn.by} on {editing.withdrawn.at.slice(0, 10)}: {editing.withdrawn.reason}</p>
              )}

              {/* Approval decision box */}
              <div className="space-y-3 rounded-xl border border-[#DDE0E6] bg-[#F8F9FB] p-4">
                <p className="text-[13px] font-bold text-[#1B2A4E]">
                  Pastor approval (in-app approval record, not a legal signature)
                </p>
                {editing.authorId === user.id ? (
                  <p className="text-[12px] text-[#5C636B]">
                    You wrote this item, so another pastor or reviewer must approve it.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <input
                      value={returnNote}
                      onChange={(e) => setReturnNote(e.target.value)}
                      placeholder="Note (required if returning for edits)"
                      className="h-9 w-full rounded-lg border border-[#DDE0E6] bg-white px-3 text-[12px]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecide('Approved')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1B2A4E] px-3 text-[12px] font-semibold text-white"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecide('Returned')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDE0E6] bg-white px-3 text-[12px] font-semibold text-[#1B2A4E]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Return with note
                      </button>
                    </div>
                  </div>
                )}
                {editing.approvals.length > 0 && (
                  <ul className="space-y-1 border-t border-[#DDE0E6] pt-2 text-[12px] text-[#5C636B]">
                    {editing.approvals.map((a, idx) => (
                      <li key={`${a.at}-${idx}`}>
                        <span className="font-semibold text-[#1B2A4E]">{a.decision}</span> by {a.byName} ({a.at.slice(0, 10)})
                        {a.note ? ` — "${a.note}"` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
