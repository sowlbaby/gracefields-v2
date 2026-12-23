import { useState } from 'react';
import { MessageCircle, MessageSquare, Send } from 'lucide-react';
import { Modal } from '../ui';
import { Group } from '../../data/groupsData';

type Channel = 'SMS' | 'WhatsApp';
type Audience = 'All members' | 'Leaders only' | 'Absent last meeting';

interface MessageGroupModalProps {
  group: Group | null;
  onClose: () => void;
  onSent: (summary: string) => void;
}

/** Compose an SMS or WhatsApp broadcast to a group. Sending is simulated in the prototype. */
export function MessageGroupModal({ group, onClose, onSent }: MessageGroupModalProps) {
  const [channel, setChannel] = useState<Channel>('SMS');
  const [audience, setAudience] = useState<Audience>('All members');
  const [text, setText] = useState('');

  if (!group) return null;

  const lastAbsent = group.meetings[0]?.absentIds.length ?? 0;
  const recipients =
    audience === 'All members' ? group.memberCount : audience === 'Leaders only' ? group.leaders.filter((l) => !l.end).length : lastAbsent;
  const segments = Math.max(1, Math.ceil(text.length / 160));

  const close = () => {
    setText('');
    setAudience('All members');
    onClose();
  };

  const chip = (on: boolean) =>
    `inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-bold transition-colors ${
      on ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#363F48] hover:bg-[#E6EAF2]'
    }`;

  return (
    <Modal
      open
      onClose={close}
      title={`Message ${group.name}`}
      description="Members who opted out of messages are skipped automatically."
      icon={<MessageSquare className="h-5 w-5" />}
      footer={
        <>
          <button type="button" onClick={close} className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]">
            Cancel
          </button>
          <button
            type="button"
            disabled={!text.trim() || recipients === 0}
            onClick={() => {
              onSent(`${channel} sent to ${recipients} ${recipients === 1 ? 'person' : 'people'} in ${group.name}`);
              close();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
            Send to {recipients}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Channel">
          {(['SMS', 'WhatsApp'] as Channel[]).map((c) => (
            <button key={c} type="button" aria-pressed={channel === c} onClick={() => setChannel(c)} className={chip(channel === c)}>
              {c === 'SMS' ? <MessageSquare className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
              {c}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Recipients">
          {(['All members', 'Leaders only', 'Absent last meeting'] as Audience[]).map((a) => (
            <button key={a} type="button" aria-pressed={audience === a} onClick={() => setAudience(a)} className={chip(audience === a)}>
              {a}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="text-[12px] font-bold text-[#5C636B]">Message</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            autoFocus
            placeholder={`Hello ${group.name}, a reminder that we meet ${group.day} at ${group.time}.`}
            className="mt-1.5 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 py-3 text-[13px] outline-none focus:border-[#A6CE39] focus:bg-white"
          />
        </label>
        <p className="text-[11.5px] text-[#8A919A]">
          {text.length} characters{channel === 'SMS' && ` · ${segments} SMS ${segments === 1 ? 'part' : 'parts'} per person`}
        </p>
      </div>
    </Modal>
  );
}
