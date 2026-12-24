import { useNavigate } from 'react-router-dom';
import { CalendarDays, FileText, LayoutDashboard, MapPin, Pencil, Send, Ticket } from 'lucide-react';
import { EventCover, EventStatusPill, RegistrationBar } from './servicesUi';
import { useAuthRole } from '../../context/AuthRoleContext';
import { EVENT_ROLES, useServices } from '../../context/ServicesContext';
import { ChurchEvent, EventType, eventSetup, feeLabel, fmtDay, fmtLong, fmtTime } from '../../data/servicesData';

export const EVENT_TYPES: EventType[] = ['Camp', 'Convention', 'Conference', 'Prayer', 'Outreach', 'Anniversary', 'Retreat'];
export const EVENT_COLORS = ['#6A5FC8', '#E5534B', '#A3245A', '#1F8A80', '#B5471B', '#2B4373', '#A6CE39', '#D9822B'];
const TYPE_TINT: Record<EventType, string> = {
  Camp: 'bg-[#EEEBFA] text-[#4F45A8]',
  Convention: 'bg-[#FBE9E8] text-[#A42E27]',
  Conference: 'bg-[#E8ECF5] text-[#2B4373]',
  Prayer: 'bg-[#F7E6EE] text-[#8A1E4C]',
  Outreach: 'bg-[#FBEDE6] text-[#933A15]',
  Anniversary: 'bg-[#F1F8E0] text-[#4A6114]',
  Retreat: 'bg-[#E3F3F1] text-[#16675F]',
};

export function EventTypePill({ type }: { type: EventType }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${TYPE_TINT[type]}`}>{type}</span>;
}

export function FeeChip({ e }: { e: ChurchEvent }) {
  const x = eventSetup(e);
  if (!x.reg.required) return null;
  const fee = feeLabel(x);
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${fee === 'Free' ? 'bg-[#F1F8E0] text-[#4A6114]' : 'bg-[#FDF1E1] text-[#945B12]'}`}>
      <Ticket className="h-3 w-3" />
      {fee}
    </span>
  );
}

export const eventDates = (e: ChurchEvent) =>
  e.end !== e.start
    ? `${fmtDay(e.start, { day: 'numeric', month: 'short' })} to ${fmtDay(e.end, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : `${fmtDay(e.start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${fmtTime(e.startTime)}`;

/** Same card language as the Person and Group cards: cover band, identity, facts, one action. */
export function EventCard({ e, onView }: { e: ChurchEvent; onView: () => void }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-[16px] border border-[#DDE0E6] bg-white">
      <div className="relative">
        <EventCover e={e} className="h-24" />
        <span className="absolute top-3 right-3 rounded-full bg-white shadow-sm"><EventStatusPill status={e.status} /></span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <EventTypePill type={e.type} />
            <FeeChip e={e} />
          </div>
          <h3 className="truncate text-[16px] font-bold text-[#1B2A4E]">{e.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#5C636B]"><CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#2B4373]" />{eventDates(e)}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] text-[#5C636B]"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#2B4373]" /><span className="truncate">{e.venue}</span></p>
        </div>
        <div className="mt-auto">
          <RegistrationBar e={e} />
        </div>
        <button type="button" onClick={onView} aria-label={`View ${e.name}`} className="h-10 rounded-full border border-[#DDE0E6] bg-white text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]">View</button>
      </div>
    </article>
  );
}

/** Drawer footer for an event: edit, registration form and publish, by role. */
export function EventActions({ e, onPublished }: { e: ChurchEvent; onPublished?: (message: string) => void }) {
  const navigate = useNavigate();
  const { roleId, role } = useAuthRole();
  const { plans, publishEvent } = useServices();
  const reg = eventSetup(e).reg.required;
  if (!EVENT_ROLES.includes(roleId)) {
    if (!reg || e.status === 'Draft') return null;
    return (
      <div className="flex w-full justify-end">
        <button type="button" onClick={() => navigate(`/services/events/${e.id}/register`)} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"><Ticket className="h-4 w-4" />{e.status === 'Completed' ? 'View event' : 'Register'}</button>
      </div>
    );
  }
  const plan = plans.find((p) => p.refId === e.id);
  const waiting = plan?.approval.status === 'In review';
  const past = e.status === 'Completed';
  const hq = e.scope === 'Church wide' && roleId !== 'leadership' && plan?.approval.status !== 'Approved';
  return (
    <div className="flex w-full flex-wrap justify-end gap-2">
      {e.status !== 'Draft' && (
        <button type="button" onClick={() => navigate(`/services/events/${e.id}`)} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><LayoutDashboard className="h-4 w-4" />Dashboard</button>
      )}
      {!past && (
        <button type="button" onClick={() => navigate(`/services/events/${e.id}/edit`)} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><Pencil className="h-4 w-4" />Edit</button>
      )}
      {reg && !past && (
        <button type="button" onClick={() => navigate(`/services/events/${e.id}/form`)} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><FileText className="h-4 w-4" />Registration form</button>
      )}
      {e.status === 'Draft' && onPublished && (
        <button type="button" disabled={waiting} onClick={() => onPublished(publishEvent(e.id, roleId, role.personaName).message)} title={waiting ? 'Waiting for approval' : undefined} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-50">
          <Send className="h-4 w-4" />
          {waiting ? 'Awaiting approval' : hq ? 'Submit for approval' : 'Publish'}
        </button>
      )}
    </div>
  );
}

/** One line on where an event's approval stands, for the drawer. */
export function EventApprovalNote({ e }: { e: ChurchEvent }) {
  const { plans } = useServices();
  const plan = plans.find((p) => p.refId === e.id);
  if (!plan || e.status !== 'Draft') return null;
  const last = plan.approval.history[plan.approval.history.length - 1];
  return (
    <p className={`rounded-[12px] px-3 py-2.5 text-[12.5px] font-semibold ${plan.approval.status === 'Returned' ? 'bg-[#FBE9E8] text-[#A42E27]' : 'bg-[#FDF1E1] text-[#945B12]'}`}>
      {plan.approval.status === 'Returned' ? `Returned: “${last.comment}”` : plan.approval.status === 'In review' ? `With the ${plan.steps[plan.approval.step]} since ${fmtLong(last.at.slice(0, 10))}` : `Approval ${plan.approval.status.toLowerCase()}`}
    </p>
  );
}
