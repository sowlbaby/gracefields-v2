import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Baby, BookMarked, Check, CheckCircle2, Eye, EyeOff, Globe, Lock, MessageCircle, MessageCircleQuestion, Send, Share2, UserMinus, UserPlus, Users } from 'lucide-react';
import { BottomSheet, Button, ChoiceCard, EmptyState, Section, StatusPill } from '../../components/pwa';
import { card, field } from '../../components/member/memberUi';
import { useSettings } from '../../context/SettingsContext';
import { useGroups } from '../../context/GroupsContext';
import { chatsFor, post } from '../../comms/chat';
import { getDirectory, groupIdOf } from '../../comms/directory';
import { readComms, useComms } from '../../comms/store';
import { myGroupsOf } from '../../member/groups';
import { useChatOn, useMemberAccount } from '../../member/useMemberApp';
import { accessOf } from '../../settings/access';
import { getSetting } from '../../settings/resolver';
import { DemoUser } from '../../settings/types';
import { formatRef } from '../../word/canon';
import { getLicence } from '../../word/licences';
import { useWordMgmt } from '../../word/management';
import { useWordMe } from '../../word/me';
import { askQuestion, MAX_QUESTION, myQuestions, publicAnswers, QUESTION_TEAM, QuestionVisibility, useWordQuestions } from '../../word/questions';
import { canShareName, CHILD_QUESTION, joinGroup, leaveGroup, myMark, questionCard, readToday, sampleMarks } from '../../word/together';
import { devotionalFor, wordToday } from '../../word/today';
import { CardTitle, IconSquare, Meta, WordHero } from './wordUi';

/* ---------------- W8 Read together ---------------- */

/** Posts as the signed in member, through the same chat rules as the Chat tab. */
function useGroupChats(userId: string, fullName: string) {
  const { state, user: staffUser } = useSettings();
  const { store, write } = useComms();
  const user = useMemo<DemoUser>(() => ({ ...staffUser, id: userId, name: fullName, assignments: [] }), [staffUser, userId, fullName]);
  const users = useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
  const ctx = () => ({ dir: getDirectory(), users, now: new Date().toISOString(), store: readComms().chat, safeguardingLead: String(getSetting(state, 'comm.safeguardingLead').value) });
  const chats = useMemo(() => chatsFor(user, { dir: getDirectory(), users, store: store.chat }), [user, users, store.chat]);
  const chatOf = (groupId: string) => chats.find((c) => c.chat.groupId === groupId || c.chat.groupId === groupIdOf(groupId));
  const share = (groupId: string, text: string, cardValue: ReturnType<typeof questionCard>) => {
    const found = chatOf(groupId);
    if (!found) return { ok: false as const, error: 'This group has no chat yet.' };
    const r = post(found.chat, user, { id: `wq-${Date.now()}`, text, card: cardValue }, ctx());
    if (!r.ok) return { ok: false as const, error: r.error };
    write({ ...readComms(), chat: r.store });
    return { ok: true as const, chatName: found.chat.name };
  };
  return { hasChat: (groupId: string) => !!chatOf(groupId), share };
}

export function WordTogether() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const today = wordToday();
  const { state } = useWordMgmt();
  const { groups } = useGroups();
  const { me, update } = useWordMe(a.userId);
  const chatOn = useChatOn();
  const chat = useGroupChats(a.userId, a.fullName);
  const [sharing, setSharing] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const mine = myGroupsOf(groups, a);
  const myIds = mine.map((g) => g.id);
  const t = me.together;
  const dev = devotionalFor(state, today, a.branchId);
  const question = dev?.item.questions[0];
  const readIt = !!me.days[today]?.read;
  const adult = canShareName(a.age);

  return (
    <div className="mx-auto max-w-xl space-y-6" data-word-together>
      <WordHero title="Read with your people" soft="lemon" art="homecell" detail="Choose groups you already belong to. Nobody sees whether you read unless you share it." />

      <section className={`${card} p-4`}>
        <CardTitle icon={t.shareRead && adult ? Eye : EyeOff} soft="lemon" title="Share that I read today" detail={adult ? 'Only "Read today" shows, in the groups you join. Leaders see the same.' : 'Under 18, your name is not shared.'} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button tone={t.shareRead && adult ? 'white' : 'navy'} icon={EyeOff} onClick={() => update((m) => ({ ...m, together: { ...m.together, shareRead: false } }))} aria-pressed={!t.shareRead || !adult} data-share-read="off">Keep private</Button>
          <Button tone={t.shareRead && adult ? 'navy' : 'white'} icon={Eye} disabled={!adult} onClick={() => update((m) => ({ ...m, together: { ...m.together, shareRead: true } }))} aria-pressed={t.shareRead && adult} data-share-read="on">Share</Button>
        </div>
      </section>

      <Section title="My groups">
        {mine.length ? (
          <div className="space-y-3">
            {mine.map((g) => {
              const joined = t.groups.includes(g.id);
              const marks = [...sampleMarks(g.id, g.members.map((m) => m.name).filter((n) => n !== a.fullName), today)];
              const own = myMark(t, g.id, today, a.fullName, readIt, a.age);
              if (own) marks.push(own);
              const names = readToday(marks, g.id, today, t);
              return (
                <article key={g.id} className={`${card} p-4`} data-together-group={g.id}>
                  <CardTitle icon={Users} soft="lemon" title={g.name} detail={joined ? 'Reading together' : 'Not joined'} right={joined ? <StatusPill tone="ok">Joined</StatusPill> : undefined} />
                  {joined && (
                    <div className="mt-3 rounded-p-card bg-p-soft-lemon p-3" data-read-today>
                      <p className="flex items-center gap-2 text-p-label font-bold text-p-navy"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Read today</p>
                      <p className="mt-1 text-p-body text-p-navy">{names.length ? names.join(', ') : 'Nobody has shared yet today.'}</p>
                    </div>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {joined ? (
                      <Button tone="white" icon={UserMinus} onClick={() => update((m) => ({ ...m, together: leaveGroup(m.together, g.id) }))} data-together-leave={g.id}>Leave</Button>
                    ) : (
                      <Button tone="white" icon={UserPlus} onClick={() => update((m) => ({ ...m, together: joinGroup(m.together, g.id, myIds) }))} data-together-join={g.id}>Read together</Button>
                    )}
                    {joined && chatOn && question && chat.hasChat(g.id) && (
                      <Button tone="white" icon={Share2} onClick={() => setSharing(g.id)} data-together-share={g.id}>Share question</Button>
                    )}
                  </div>
                  {joined && chatOn && question && !chat.hasChat(g.id) && <p className="mt-2 text-p-label font-medium text-p-quiet" data-together-nochat>This group has no chat yet, so questions cannot be shared here.</p>}
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState art="homecell" title="No groups yet" detail="When you join a Homecell or department, you can read with them here." />
        )}
      </Section>
      {note && <p className="text-p-label font-medium text-p-quiet" role="status" data-together-note>{note}</p>}

      {dev && (
        <Section title="At home">
          <section className={`${card} space-y-3 p-4`} data-word-family>
            <CardTitle icon={Baby} soft="purple" title="Read together as a family" detail="One page for couples and families" />
            <p className="text-p-lead text-p-navy">{dev.item.scriptureText}</p>
            <Meta icon={BookMarked}>{formatRef(dev.item.scriptureRef)} · {getLicence(dev.item.scriptureVersion).shortName}</Meta>
            {question && <p className="text-p-body text-p-text"><span className="font-bold text-p-navy">Talk about it: </span>{question}</p>}
            <p className="text-p-body text-p-text"><span className="font-bold text-p-navy">For the children: </span>{CHILD_QUESTION}</p>
            <Button tone="white" icon={BookMarked} onClick={() => navigate('/mobile/member?tab=devotional')}>Open the devotional</Button>
          </section>
        </Section>
      )}

      <BottomSheet open={!!sharing} title="Share in the group chat" onClose={() => setSharing(null)}>
        {sharing && dev && question && (
          <div className="space-y-4" data-together-sheet>
            <p className="text-p-body text-p-quiet">One question goes to the group chat as a card. Nothing about your reading is shared.</p>
            <div className="rounded-p-card border border-p-line p-3">
              <p className="text-p-label font-bold text-p-quiet">{dev.item.title}</p>
              <p className="mt-1 text-p-body font-semibold text-p-navy">{question}</p>
            </div>
            <Button icon={Send} onClick={() => {
              const r = chat.share(sharing, question, questionCard({ id: dev.item.id, title: dev.item.title }, question, today));
              setNote(r.ok ? `Shared in ${r.chatName}.` : r.error);
              setSharing(null);
            }} data-together-send>Share</Button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

/* ---------------- M7 Ask a pastor ---------------- */

export function WordAsk() {
  const a = useMemberAccount();
  const today = wordToday();
  const { state } = useWordMgmt();
  const { list, update } = useWordQuestions();
  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<QuestionVisibility>('private');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const dev = devotionalFor(state, today, a.branchId);
  const mine = myQuestions(list, a.userId);
  const answers = publicAnswers(list);

  const send = () => {
    const r = askQuestion(list, { askerId: a.userId, askerName: a.fullName, askerPersonId: a.personId, branchId: a.branchId, text, visibility, about: dev ? { id: dev.item.id, title: dev.item.title } : undefined }, new Date().toISOString());
    if (!r.ok) return setError(r.error);
    update(() => r.list);
    setText('');
    setError('');
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-xl space-y-6" data-word-ask>
      <WordHero title="Ask a pastor a question" soft="teal" art="bible" detail={`It goes to the ${QUESTION_TEAM.name.toLowerCase()}, not to public comments.`} />

      {sent && (
        <p className="flex items-center gap-2 rounded-p-card bg-p-soft-teal p-4 text-p-body font-semibold text-p-navy" role="status" data-ask-sent>
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          Sent. You will see the answer here.
        </p>
      )}

      <section className={`${card} space-y-4 p-4`}>
        <CardTitle icon={MessageCircleQuestion} soft="teal" title="Your question" detail={dev ? `About today: ${dev.item.title}` : undefined} />
        <label className="block">
          <span className="sr-only">Your question</span>
          <textarea value={text} onChange={(e) => { setText(e.target.value); setSent(false); }} maxLength={MAX_QUESTION} rows={4} className={`${field} min-h-28 py-3`} data-ask-text />
        </label>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-p-body font-bold text-p-navy">Who may see the answer</legend>
          <ChoiceCard icon={Lock} name="ask-vis" value="private" checked={visibility === 'private'} onChange={() => setVisibility('private')} title="Only me" detail="A private answer" data-ask-vis="private" />
          <ChoiceCard icon={Globe} name="ask-vis" value="everyone" checked={visibility === 'everyone'} onChange={() => setVisibility('everyone')} title="Everyone, without my name" detail="The answer may help others too" data-ask-vis="everyone" />
        </fieldset>
        <p className="text-p-label font-medium text-p-quiet">If you need prayer or care, the team will pass it on gently. If someone is unsafe, it goes to Safeguarding.</p>
        {error && <p className="text-p-label font-semibold text-[#A42E27]" role="alert">{error}</p>}
        <Button icon={Send} onClick={send} disabled={!text.trim()} data-ask-send>Send</Button>
      </section>

      {mine.length > 0 && (
        <Section title="My questions">
          <ul className="space-y-3">
            {mine.map((q) => (
              <li key={q.id} className={`${card} p-4`} data-my-question={q.id}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-p-body font-semibold text-p-navy">{q.text}</p>
                  <StatusPill tone={q.status === 'Answered' ? 'ok' : 'info'}>{q.status === 'Answered' ? 'Answered' : q.status === 'New' ? 'Sent' : 'Passed on'}</StatusPill>
                </div>
                <Meta icon={q.visibility === 'private' ? Lock : Globe}>{q.visibility === 'private' ? 'Only me' : 'Everyone, without my name'}</Meta>
                {q.answer && (
                  <div className="mt-3 rounded-p-card bg-p-soft-teal p-3">
                    <p className="flex items-center gap-1.5 text-p-label font-bold text-p-navy"><Check className="h-4 w-4" aria-hidden="true" />{q.answeredBy}</p>
                    <p className="mt-1 text-p-body text-p-navy">{q.answer}</p>
                  </div>
                )}
                {(q.status === 'Moved to care' || q.status === 'Safeguarding') && <p className="mt-2 text-p-label font-medium text-p-quiet">A pastor is following this up with you privately.</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {answers.length > 0 && (
        <Section title="Answered for everyone">
          <ul className="space-y-3">
            {answers.map((q) => (
              <li key={q.id} className={`${card} p-4`} data-public-answer={q.id}>
                <div className="flex items-start gap-3">
                  <IconSquare icon={MessageCircle} soft="teal" size="sm" />
                  <div className="min-w-0">
                    <p className="text-p-body font-semibold text-p-navy">{q.question}</p>
                    {q.about && <Meta icon={BookMarked}>{q.about}</Meta>}
                    <p className="mt-2 text-p-body text-p-text">{q.answer}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
