import { createContext, ReactNode, useContext, useMemo, useState } from 'react';
import {
  AuditEntry,
  BranchTransferRecord,
  DEFAULT_SAVED_VIEWS,
  ExemptionReason,
  GeneralNote,
  HouseholdRecord,
  INITIAL_HOUSEHOLDS,
  INITIAL_PEOPLE,
  INITIAL_TRANSFERS,
  PersonCategory,
  PersonRecord,
  SavedPeopleView,
  TransferReason,
} from '../data/peopleData';
import { useSettings } from './SettingsContext';
import { activityRule, activityStatusOf } from '../settings/processes';

const SAVED_VIEWS_KEY = 'gf_people_saved_views_v1';

function loadInitialSavedViews(): SavedPeopleView[] {
  try {
    const raw = window.localStorage.getItem(SAVED_VIEWS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as SavedPeopleView[];
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_SAVED_VIEWS;
}

function nowStamp(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function nowTimeStamp(): string {
  return new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface PeopleContextValue {
  people: PersonRecord[];
  auditLog: AuditEntry[];
  savedViews: SavedPeopleView[];
  mergedRedirects: Record<string, string>;
  households: HouseholdRecord[];
  transfers: BranchTransferRecord[];
  addPerson: (person: PersonRecord, actor?: string) => void;
  updatePerson: (id: string, patch: Partial<PersonRecord>, actor?: string, auditDetail?: string) => void;
  getPersonById: (id: string) => PersonRecord | undefined;
  addNote: (personId: string, text: string, author: string) => void;
  deactivatePerson: (personId: string, reason: string, actor: string) => void;
  bulkAddCategory: (ids: string[], category: PersonCategory, actor: string) => void;
  bulkAddDepartment: (ids: string[], department: string, actor: string) => void;
  saveView: (view: SavedPeopleView) => void;
  deleteSavedView: (id: string) => void;
  logAudit: (action: string, target: string, detail: string, actor: string) => void;
  /* Phase 2: Merge */
  mergePeople: (winnerId: string, loserId: string, fieldOverrides: Partial<PersonRecord>, actor: string) => void;
  /* Phase 3: Households */
  createHousehold: (name: string, branchId: string, branchName: string, headPerson: PersonRecord, sharedAddress: boolean, actor: string) => HouseholdRecord;
  addHouseholdMember: (householdId: string, person: PersonRecord, relation: 'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Sibling' | 'Relative', sharedAddress: boolean, actor: string) => void;
  removeHouseholdMember: (householdId: string, personId: string, actor: string) => void;
  setHouseholdHead: (householdId: string, personId: string, actor: string) => void;
  toggleHouseholdSharedAddress: (householdId: string, actor: string) => void;
  /* Phase 3: Transfers */
  requestTransfer: (data: { personId: string; toBranchId: string; toBranchName: string; reason: TransferReason; effectiveDate: string; note: string; requestedBy: string }) => void;
  approveTransfer: (transferId: string, approver: string) => void;
  rejectTransfer: (transferId: string, reason: string, approver: string) => void;
  /* Phase 3: Exemptions & Lifecycle status changes */
  recordExemption: (personId: string, data: { reason: ExemptionReason; startDate: string; endDate: string; note: string; approver: string }, actor: string) => void;
  changeLifecycleStatus: (personId: string, status: 'Deceased' | 'Relocated' | 'Left church', date: string, note: string, actor: string) => void;
}

const PeopleContext = createContext<PeopleContextValue | null>(null);

export function PeopleProvider({ children }: { children: ReactNode }) {
  const [rawPeople, setPeople] = useState<PersonRecord[]>(INITIAL_PEOPLE);
  const { state: settingsState } = useSettings();
  // Members' Active, At risk and Inactive status comes from Settings > Activity status.
  const people = useMemo(() => {
    const rule = activityRule(settingsState);
    return rawPeople.map((p) => (p.membershipStatus === 'Member' && !p.manualStatus ? { ...p, status: activityStatusOf(p, rule) } : p));
  }, [rawPeople, settingsState]);
  const [mergedRedirects, setMergedRedirects] = useState<Record<string, string>>({});
  const [households, setHouseholds] = useState<HouseholdRecord[]>(INITIAL_HOUSEHOLDS);
  const [transfers, setTransfers] = useState<BranchTransferRecord[]>(INITIAL_TRANSFERS);
  const [savedViews, setSavedViews] = useState<SavedPeopleView[]>(loadInitialSavedViews);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([
    {
      id: 'aud-1',
      timestamp: '20 Dec · 11:42',
      actor: 'Efua Mensah',
      action: 'Created visitor',
      target: 'Akua Osei',
      detail: 'Akwaaba capture · Welcome SMS sent',
    },
    {
      id: 'aud-2',
      timestamp: '18 Dec · 15:10',
      actor: 'Rev. Daniel Mensah',
      action: 'Updated record',
      target: 'Ama Owusu',
      detail: 'Updated worship roster note',
    },
  ]);

  const logAudit = (action: string, target: string, detail: string, actor: string) => {
    setAuditLog((prev) => [
      {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: nowTimeStamp(),
        actor,
        action,
        target,
        detail,
      },
      ...prev.slice(0, 79),
    ]);
  };

  const addPerson = (person: PersonRecord, actor = 'Abena Osei') => {
    setPeople((prev) => [person, ...prev]);
    logAudit('Created person', person.fullName, `${person.membershipStatus} · ${person.branchName}`, actor);
  };

  const updatePerson = (
    id: string,
    patch: Partial<PersonRecord>,
    actor = 'Abena Osei',
    auditDetail = 'Profile updated',
  ) => {
    let targetName = id;
    setPeople((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        targetName = p.fullName;
        return {
          ...p,
          ...patch,
          lastUpdatedBy: actor,
          lastUpdatedDate: nowStamp(),
        };
      }),
    );
    logAudit('Updated person', targetName, auditDetail, actor);
  };

  const getPersonById = (id: string) => {
    const resolvedId = mergedRedirects[id] ?? id;
    return people.find((p) => p.id === resolvedId);
  };

  const addNote = (personId: string, text: string, author: string) => {
    const clean = text.trim();
    if (!clean) return;
    const note: GeneralNote = {
      id: `note-${Date.now()}`,
      date: nowStamp(),
      author,
      text: clean,
    };
    let targetName = personId;
    setPeople((prev) =>
      prev.map((p) => {
        if (p.id !== personId) return p;
        targetName = p.fullName;
        return {
          ...p,
          lastUpdatedBy: author,
          lastUpdatedDate: nowStamp(),
          notes: [note, ...p.notes],
          timeline: [
            {
              id: `tl-${Date.now()}`,
              date: nowStamp(),
              type: 'Note',
              title: 'General note added',
              detail: clean,
              actor: author,
            },
            ...p.timeline,
          ],
        };
      }),
    );
    logAudit('Added note', targetName, clean.slice(0, 60), author);
  };

  const deactivatePerson = (personId: string, reason: string, actor: string) => {
    let targetName = personId;
    setPeople((prev) =>
      prev.map((p) => {
        if (p.id !== personId) return p;
        targetName = p.fullName;
        return {
          ...p,
          status: 'Inactive',
          manualStatus: true,
          lastUpdatedBy: actor,
          lastUpdatedDate: nowStamp(),
          activityHistory: [
            {
              id: `ah-${Date.now()}`,
              date: nowStamp(),
              from: p.status,
              to: 'Inactive',
              reason,
              actor,
            },
            ...p.activityHistory,
          ],
          timeline: [
            {
              id: `tl-${Date.now()}`,
              date: nowStamp(),
              type: 'Status',
              title: 'Marked Inactive',
              detail: reason,
              actor,
            },
            ...p.timeline,
          ],
        };
      }),
    );
    logAudit('Deactivated', targetName, reason, actor);
  };

  const bulkAddCategory = (ids: string[], category: PersonCategory, actor: string) => {
    const idSet = new Set(ids);
    setPeople((prev) =>
      prev.map((p) => {
        if (!idSet.has(p.id)) return p;
        const nextCats = p.categories.includes(category)
          ? p.categories
          : [...p.categories, category];
        return {
          ...p,
          categories: nextCats,
          lastUpdatedBy: actor,
          lastUpdatedDate: nowStamp(),
        };
      }),
    );
    logAudit('Bulk category', `${ids.length} people`, `Added category "${category}"`, actor);
  };

  const bulkAddDepartment = (ids: string[], department: string, actor: string) => {
    const idSet = new Set(ids);
    setPeople((prev) =>
      prev.map((p) => {
        if (!idSet.has(p.id)) return p;
        const nextDepts = p.departments.includes(department)
          ? p.departments
          : [...p.departments, department];
        return {
          ...p,
          department,
          departments: nextDepts,
          lastUpdatedBy: actor,
          lastUpdatedDate: nowStamp(),
        };
      }),
    );
    logAudit('Bulk group', `${ids.length} people`, `Added to "${department}"`, actor);
  };

  const mergePeople = (
    winnerId: string,
    loserId: string,
    fieldOverrides: Partial<PersonRecord>,
    actor: string,
  ) => {
    const winner = people.find((p) => p.id === winnerId);
    const loser = people.find((p) => p.id === loserId);
    if (!winner || !loser) return;

    const mergedCats = Array.from(new Set([...winner.categories, ...loser.categories]));
    const mergedDepts = Array.from(new Set([...winner.departments, ...loser.departments]));
    const mergedSkills = Array.from(new Set([...winner.skills, ...loser.skills]));
    const mergedTimeline = [
      {
        id: `tl-merge-${Date.now()}`,
        date: nowStamp(),
        type: 'Status' as const,
        title: `Merged duplicate ${loser.id}`,
        detail: `Kept all history from ${loser.fullName} (${loser.source})`,
        actor,
      },
      ...winner.timeline,
      ...loser.timeline,
    ];

    const updatedWinner: PersonRecord = {
      ...winner,
      ...fieldOverrides,
      categories: mergedCats,
      departments: mergedDepts,
      skills: mergedSkills,
      attendanceHistory: [...winner.attendanceHistory, ...loser.attendanceHistory],
      followUps: [...winner.followUps, ...loser.followUps],
      givingHistory: [...winner.givingHistory, ...loser.givingHistory],
      notes: [...winner.notes, ...loser.notes],
      timeline: mergedTimeline,
      lastUpdatedBy: actor,
      lastUpdatedDate: nowStamp(),
    };

    setPeople((prev) =>
      prev
        .filter((p) => p.id !== loserId)
        .map((p) => (p.id === winnerId ? updatedWinner : p)),
    );
    setMergedRedirects((prev) => ({ ...prev, [loserId]: winnerId }));
    logAudit('Merged records', winner.fullName, `Absorbed ${loser.id} (${loser.fullName})`, actor);
  };

  /* === Households === */
  const createHousehold = (
    name: string,
    branchId: string,
    branchName: string,
    headPerson: PersonRecord,
    sharedAddress: boolean,
    actor: string,
  ): HouseholdRecord => {
    const hh: HouseholdRecord = {
      id: `hh-${Date.now()}`,
      name: name.trim(),
      branchId,
      branchName,
      headPersonId: headPerson.id,
      address: headPerson.address,
      locality: headPerson.locality,
      sharedAddress,
      members: [
        {
          personId: headPerson.id,
          name: headPerson.fullName,
          initials: headPerson.initials,
          avatarTone: headPerson.avatarTone,
          relation: 'Head',
        },
      ],
    };
    setHouseholds((prev) => [hh, ...prev]);
    updatePerson(headPerson.id, { householdName: hh.name }, actor, `Created household ${hh.name}`);
    logAudit('Created household', hh.name, `Head: ${headPerson.fullName}`, actor);
    return hh;
  };

  const addHouseholdMember = (
    householdId: string,
    person: PersonRecord,
    relation: 'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Sibling' | 'Relative',
    sharedAddress: boolean,
    actor: string,
  ) => {
    const hh = households.find((h) => h.id === householdId);
    if (!hh) return;

    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.id !== householdId) return h;
        if (h.members.some((m) => m.personId === person.id)) return h;
        return {
          ...h,
          members: [
            ...h.members,
            {
              personId: person.id,
              name: person.fullName,
              initials: person.initials,
              avatarTone: person.avatarTone,
              relation,
            },
          ],
        };
      }),
    );

    // Mirror onto person's family list & optional shared address
    setPeople((prev) =>
      prev.map((p) => {
        if (p.id === person.id) {
          return {
            ...p,
            householdName: hh.name,
            address: sharedAddress ? hh.address : p.address,
            locality: sharedAddress ? hh.locality : p.locality,
            lastUpdatedBy: actor,
            lastUpdatedDate: nowStamp(),
          };
        }
        if (p.id === hh.headPersonId && !p.family.some((f) => f.personId === person.id)) {
          return {
            ...p,
            family: [
              ...p.family,
              {
                id: `fam-${Date.now()}`,
                personId: person.id,
                name: person.fullName,
                initials: person.initials,
                avatarTone: person.avatarTone,
                relation,
                status: person.membershipStatus,
                phone: person.phone,
              },
            ],
          };
        }
        return p;
      }),
    );

    logAudit('Added to household', hh.name, `${person.fullName} (${relation})`, actor);
  };

  const removeHouseholdMember = (householdId: string, personId: string, actor: string) => {
    const hh = households.find((h) => h.id === householdId);
    if (!hh) return;
    setHouseholds((prev) =>
      prev.map((h) =>
        h.id === householdId
          ? { ...h, members: h.members.filter((m) => m.personId !== personId) }
          : h,
      ),
    );
    logAudit('Removed from household', hh.name, `Removed ${personId}`, actor);
  };

  const setHouseholdHead = (householdId: string, personId: string, actor: string) => {
    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.id !== householdId) return h;
        return {
          ...h,
          headPersonId: personId,
          members: h.members.map((m) => ({
            ...m,
            relation: m.personId === personId ? 'Head' : m.relation === 'Head' ? 'Relative' : m.relation,
          })),
        };
      }),
    );
    logAudit('Set household head', householdId, `New head: ${personId}`, actor);
  };

  const toggleHouseholdSharedAddress = (householdId: string, actor: string) => {
    setHouseholds((prev) =>
      prev.map((h) =>
        h.id === householdId ? { ...h, sharedAddress: !h.sharedAddress } : h,
      ),
    );
    logAudit('Updated household', householdId, 'Toggled shared address', actor);
  };

  /* === Branch Transfers === */
  const requestTransfer: PeopleContextValue['requestTransfer'] = (data) => {
    const person = people.find((p) => p.id === data.personId);
    if (!person) return;
    const trf: BranchTransferRecord = {
      id: `TRF-${Math.floor(210 + Math.random() * 780)}`,
      personId: person.id,
      personName: person.fullName,
      personInitials: person.initials,
      fromBranchId: person.branchId,
      fromBranchName: person.branchName,
      toBranchId: data.toBranchId,
      toBranchName: data.toBranchName,
      reason: data.reason,
      note: data.note,
      requestedBy: data.requestedBy,
      requestedDate: nowStamp(),
      effectiveDate: data.effectiveDate,
      status: 'Requested',
    };
    setTransfers((prev) => [trf, ...prev]);
    logAudit('Requested transfer', person.fullName, `${person.branchName} → ${data.toBranchName}`, data.requestedBy);
  };

  const approveTransfer = (transferId: string, approver: string) => {
    const trf = transfers.find((t) => t.id === transferId);
    if (!trf) return;

    setTransfers((prev) =>
      prev.map((t) =>
        t.id === transferId ? { ...t, status: 'Completed', approvedBy: approver } : t,
      ),
    );

    setPeople((prev) =>
      prev.map((p) => {
        if (p.id !== trf.personId) return p;
        return {
          ...p,
          branchId: trf.toBranchId,
          branchName: trf.toBranchName,
          branchHistory: [
            ...p.branchHistory.map((bh) =>
              bh.to === 'Present' ? { ...bh, to: trf.effectiveDate, reason: `Transferred to ${trf.toBranchName}` } : bh,
            ),
            { branchName: trf.toBranchName, from: trf.effectiveDate, to: 'Present' },
          ],
          groups: [], // Old branch groups end on effective date
          department: 'Unassigned',
          departments: [],
          lastUpdatedBy: approver,
          lastUpdatedDate: nowStamp(),
          timeline: [
            {
              id: `tl-trf-${Date.now()}`,
              date: nowStamp(),
              type: 'Transfer',
              title: `Transferred to ${trf.toBranchName}`,
              detail: `From ${trf.fromBranchName} · ${trf.reason} · old branch groups ended`,
              actor: approver,
            },
            ...p.timeline,
          ],
        };
      }),
    );

    logAudit('Approved transfer', trf.personName, `${trf.fromBranchName} → ${trf.toBranchName}`, approver);
  };

  const rejectTransfer = (transferId: string, reason: string, approver: string) => {
    const trf = transfers.find((t) => t.id === transferId);
    if (!trf) return;
    setTransfers((prev) =>
      prev.map((t) =>
        t.id === transferId
          ? { ...t, status: 'Rejected', approvedBy: approver, rejectionReason: reason }
          : t,
      ),
    );
    logAudit('Rejected transfer', trf.personName, reason, approver);
  };

  /* === Exemptions & Lifecycle Status Changes === */
  const recordExemption: PeopleContextValue['recordExemption'] = (personId, data, actor) => {
    let targetName = personId;
    setPeople((prev) =>
      prev.map((p) => {
        if (p.id !== personId) return p;
        targetName = p.fullName;
        return {
          ...p,
          status: 'Exempt',
          lastUpdatedBy: actor,
          lastUpdatedDate: nowStamp(),
          activityHistory: [
            {
              id: `ah-ex-${Date.now()}`,
              date: data.startDate,
              endDate: data.endDate,
              from: p.status,
              to: 'Exempt',
              reason: data.reason,
              note: data.note,
              actor: data.approver,
            },
            ...p.activityHistory,
          ],
          timeline: [
            {
              id: `tl-ex-${Date.now()}`,
              date: nowStamp(),
              type: 'Status',
              title: 'Activity exemption recorded',
              detail: `${data.reason} · ${data.startDate} to ${data.endDate}`,
              actor: data.approver,
            },
            ...p.timeline,
          ],
        };
      }),
    );
    logAudit('Recorded exemption', targetName, `${data.reason} until ${data.endDate}`, actor);
  };

  const changeLifecycleStatus: PeopleContextValue['changeLifecycleStatus'] = (
    personId,
    status,
    date,
    note,
    actor,
  ) => {
    let targetName = personId;
    setPeople((prev) =>
      prev.map((p) => {
        if (p.id !== personId) return p;
        targetName = p.fullName;
        const deceased = status === 'Deceased';
        return {
          ...p,
          membershipStatus: status,
          memorialDate: deceased ? date : p.memorialDate,
          status: 'Inactive',
          consentSms: deceased ? false : p.consentSms,
          consentWhatsapp: deceased ? false : p.consentWhatsapp,
          consentCall: deceased ? false : p.consentCall,
          optOuts: deceased
            ? Array.from(new Set([...p.optOuts, 'All messages stopped (Deceased)']))
            : p.optOuts,
          lastUpdatedBy: actor,
          lastUpdatedDate: nowStamp(),
          activityHistory: [
            {
              id: `ah-lc-${Date.now()}`,
              date,
              from: p.status,
              to: 'Inactive',
              reason: `${status}${deceased ? ' · messages stopped' : ''}`,
              note,
              actor,
            },
            ...p.activityHistory,
          ],
          timeline: [
            {
              id: `tl-lc-${Date.now()}`,
              date,
              type: 'Status',
              title: `Marked ${status}`,
              detail: note || (deceased ? 'Record preserved · all messages disabled' : 'Lifecycle status updated'),
              actor,
            },
            ...p.timeline,
          ],
        };
      }),
    );
    logAudit(`Marked ${status}`, targetName, note || `Effective ${date}`, actor);
  };

  const saveView = (view: SavedPeopleView) => {
    setSavedViews((prev) => {
      const next = [view, ...prev.filter((v) => v.name.toLowerCase() !== view.name.toLowerCase())];
      try {
        window.localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const deleteSavedView = (id: string) => {
    setSavedViews((prev) => {
      const next = prev.filter((v) => v.id !== id);
      try {
        window.localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    <PeopleContext.Provider
      value={{
        people,
        auditLog,
        savedViews,
        mergedRedirects,
        households,
        transfers,
        addPerson,
        updatePerson,
        getPersonById,
        addNote,
        deactivatePerson,
        bulkAddCategory,
        bulkAddDepartment,
        saveView,
        deleteSavedView,
        logAudit,
        mergePeople,
        createHousehold,
        addHouseholdMember,
        removeHouseholdMember,
        setHouseholdHead,
        toggleHouseholdSharedAddress,
        requestTransfer,
        approveTransfer,
        rejectTransfer,
        recordExemption,
        changeLifecycleStatus,
      }}
    >
      {children}
    </PeopleContext.Provider>
  );
}

export function usePeople(): PeopleContextValue {
  const ctx = useContext(PeopleContext);
  if (!ctx) {
    throw new Error('usePeople must be used within PeopleProvider');
  }
  return ctx;
}
