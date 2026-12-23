import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Ban,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  GitMerge,
  Lock,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Phone,
} from 'lucide-react';
import { PersonRecord } from '../../data/peopleData';
import { PersonPermissions } from '../../config/personPermissions';
import { StatusPill } from '../ui';
import {
  AVATAR_TONES,
  activityStatusVariant,
  displayNameWithTitle,
  membershipStatusVariant,
  toTelHref,
  toWhatsAppHref,
} from './personVisuals';

export type RowActionType =
  | 'view'
  | 'edit'
  | 'sms'
  | 'call'
  | 'whatsapp'
  | 'transfer'
  | 'merge'
  | 'deactivate';

interface PeopleTableProps {
  rows: PersonRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onRowAction: (action: RowActionType, person: PersonRecord) => void;
  perms: PersonPermissions;
}

export function PeopleTable({
  rows,
  totalCount,
  page,
  pageSize,
  onPageChange,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onRowAction,
  perms,
}: PeopleTableProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);

  const allSelected =
    rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalCount, page * pageSize);

  return (
    <section className="gf-card overflow-visible p-5 sm:p-6">
      {/* Desktop Table */}
      <div className="hidden overflow-x-auto md:block gf-scroll">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#D6DCE8] text-[12.5px] font-semibold text-[#8A919A]">
              {perms.canBulkEdit && (
                <th className="w-10 pb-3 pl-2">
                  <input
                    type="checkbox"
                    aria-label="Select all visible rows"
                    checked={allSelected}
                    onChange={onToggleSelectAll}
                    className="gf-checkbox"
                  />
                </th>
              )}
              <th className="pb-3 pl-2">Person</th>
              <th className="pb-3">Member no</th>
              <th className="pb-3">Branch</th>
              <th className="pb-3">Category</th>
              <th className="pb-3">Membership</th>
              <th className="pb-3">Activity</th>
              <th className="pb-3">Phone</th>
              <th className="pb-3">Last seen</th>
              <th className="w-12 pb-3 pr-2 text-right">Menu</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((person) => {
              const selected = selectedIds.includes(person.id);
              const isDeceased = person.membershipStatus === 'Deceased';
              const menuOpen = openMenuId === person.id;

              return (
                <tr
                  key={person.id}
                  onClick={() => onRowAction('view', person)}
                  className={`h-16 cursor-pointer border-t border-[#D6DCE8] transition-colors ${
                    selected ? 'bg-[#F1F8E0]/55' : 'hover:bg-[#F4F6FA]'
                  }`}
                >
                  {perms.canBulkEdit && (
                    <td
                      className="pl-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Select ${person.fullName}`}
                        checked={selected}
                        onChange={() => onToggleSelect(person.id)}
                        className="gf-checkbox"
                      />
                    </td>
                  )}

                  <td className="pl-2">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isDeceased
                            ? 'bg-[#E6EAF2] text-[#5C636B]'
                            : AVATAR_TONES[person.avatarTone]
                        }`}
                      >
                        {person.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-[#1B2A4E]">
                          {displayNameWithTitle(person)}
                          {isDeceased && (
                            <span className="ml-1.5 text-[11px] font-medium text-[#8A919A]">
                              (Memorial)
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[11.5px] text-[#8A919A]">
                          {person.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="text-[12.5px] font-medium tabular-nums text-[#363F48]">
                    {person.membershipNo || (
                      <span className="text-[#8A919A]">Pending</span>
                    )}
                  </td>

                  <td className="text-[13.5px] text-[#363F48]">
                    {person.branchName}
                  </td>

                  <td className="text-[13px] text-[#363F48]">
                    <span className="inline-flex items-center gap-1">
                      <span className="max-w-[115px] truncate font-medium">
                        {person.categories[0]}
                      </span>
                      {person.categories.length > 1 && (
                        <span className="rounded-full bg-[#F2F4F8] px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-[#2B4373]">
                          +{person.categories.length - 1}
                        </span>
                      )}
                    </span>
                  </td>

                  <td>
                    <StatusPill
                      label={person.membershipStatus}
                      variant={membershipStatusVariant(person.membershipStatus)}
                    />
                  </td>

                  <td>
                    <StatusPill
                      label={person.status}
                      variant={activityStatusVariant(person.status)}
                    />
                  </td>

                  <td className="text-[13px] tabular-nums text-[#363F48]">
                    {perms.canViewContact ? (
                      person.phone
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8A919A]">
                        <Lock className="h-3.5 w-3.5" />
                        Restricted
                      </span>
                    )}
                  </td>

                  <td className="text-[13px] tabular-nums text-[#8A919A]">
                    {person.lastAttended}
                  </td>

                  <td
                    className="relative pr-2 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-block" ref={menuOpen ? menuRef : undefined}>
                      <button
                        type="button"
                        aria-label={`Actions for ${person.fullName}`}
                        aria-expanded={menuOpen}
                        onClick={() => setOpenMenuId(menuOpen ? null : person.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[#5C636B] hover:bg-[#E8ECF5] hover:text-[#1B2A4E]"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {menuOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 z-30 mt-1 w-48 rounded-[16px] bg-white p-1.5 text-left"
                          style={{ boxShadow: '0 14px 36px rgba(27,42,78,0.16)' }}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onRowAction('view', person);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                          >
                            <Eye className="h-4 w-4 text-[#2B4373]" />
                            View
                          </button>

                          {perms.canEdit && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onRowAction('edit', person);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                            >
                              <Edit3 className="h-4 w-4 text-[#2B4373]" />
                              Edit
                            </button>
                          )}

                          {perms.canSendSms && !isDeceased && person.consentSms && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onRowAction('sms', person);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                            >
                              <MessageSquare className="h-4 w-4 text-[#2B4373]" />
                              Send SMS
                            </button>
                          )}

                          {perms.canViewContact && !isDeceased && (
                            <>
                              <a
                                href={toTelHref(person.phone)}
                                role="menuitem"
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                              >
                                <Phone className="h-4 w-4 text-[#3BA776]" />
                                Call
                              </a>
                              <a
                                href={toWhatsAppHref(person.whatsapp || person.phone)}
                                target="_blank"
                                rel="noreferrer"
                                role="menuitem"
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                              >
                                <MessageCircle className="h-4 w-4 text-[#3BA776]" />
                                WhatsApp
                              </a>
                            </>
                          )}

                          {perms.canRequestTransfer && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onRowAction('transfer', person);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                            >
                              <ArrowRightLeft className="h-4 w-4 text-[#2B4373]" />
                              Transfer
                            </button>
                          )}

                          {perms.canMerge && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onRowAction('merge', person);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
                            >
                              <GitMerge className="h-4 w-4 text-[#2B4373]" />
                              Merge
                            </button>
                          )}

                          {perms.canDeleteOrDeactivate && person.status !== 'Inactive' && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onRowAction('deactivate', person);
                              }}
                              className="mt-1 flex w-full items-center gap-2.5 rounded-[10px] border-t border-[#F2F4F8] px-3 py-2 text-[13px] font-semibold text-[#A42E27] hover:bg-[#E5534B]/10"
                            >
                              <Ban className="h-4 w-4" />
                              Deactivate
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile card fallback */}
      <div className="space-y-3 md:hidden">
        {rows.map((person) => (
          <button
            key={person.id}
            type="button"
            onClick={() => onRowAction('view', person)}
            className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-[#F2F4F8] p-4 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_TONES[person.avatarTone]}`}
              >
                {person.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold text-[#1B2A4E]">
                  {displayNameWithTitle(person)}
                </p>
                <p className="truncate text-xs text-[#8A919A]">
                  {person.branchName} · {person.membershipStatus}
                </p>
              </div>
            </div>
            <StatusPill
              label={person.status}
              variant={activityStatusVariant(person.status)}
            />
          </button>
        ))}
      </div>

      {/* Pagination */}
      {totalCount > pageSize && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F4F8] pt-4 text-[13px]">
          <p className="tabular-nums text-[#8A919A]">
            Showing <strong className="text-[#1B2A4E]">{startIdx}–{endIdx}</strong> of{' '}
            <strong className="text-[#1B2A4E]">{totalCount}</strong>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[#F2F4F8] px-3.5 font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <span className="px-2 font-bold tabular-nums text-[#1B2A4E]">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[#F2F4F8] px-3.5 font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
