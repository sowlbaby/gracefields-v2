import {
  ASSIM_STAGES,
  ASSIM_STAGE_MAP,
  AssimPersonCard,
  AssimStageId,
} from './assimilationData';

export type JourneyEventCategory = 'visits' | 'classes' | 'milestones';

export interface JourneyEvent {
  id: string;
  stageId: AssimStageId;
  category: JourneyEventCategory;
  title: string;
  meta: string;
  date: string;
  badgeLabel: string;
  badgeVariant: 'active' | 'warning' | 'danger' | 'info' | 'accent' | 'neutral';
  isAutomation?: boolean;
}

export interface PersonJourneyProfile {
  nextStepTitle: string;
  nextStepMeta: string;
  nextStepActionLabel: string;
  nextStepTargetStage?: AssimStageId;
  assignedOutreach: string;
  assignedInitials: string;
  mentorName: string;
  homecell: string;
  invitedBy: string;
  stageDates: Partial<Record<AssimStageId, string>>;
  events: JourneyEvent[];
}

const NMC_LESSONS = [
  'Salvation & New Life',
  'Prayer & The Word',
  'Water Baptism',
  'Holy Spirit & Power',
  'Spiritual Gifts',
  'Church Family & Giving',
  'Serving & Purpose',
];

const TF_LESSONS = [
  'Foundations of Leadership',
  'Character & Integrity',
  'Stewardship & Excellence',
  'Outreach & Soul Winning',
  'Teamwork in Ministry',
  'Commissioned to Serve',
];

const INVITED_BY_LIST = [
  'Deacon Emmanuel Owusu',
  'Comfort Mensah',
  'Patrick Agyei',
  'Eunice Asamoah',
  'Francis Boateng',
  'Linda Sarpong',
  'Samuel Osei',
  'Beatrice Addo',
];

const HOMECELL_BY_LOCALITY: Record<string, string> = {
  Ahodwo: 'Ahodwo Grace Cell',
  Nhyiaeso: 'Nhyiaeso Peace Cell',
  Asokwa: 'Asokwa Joy Cell',
  Santasi: 'Santasi Faith Cell',
  Kwadaso: 'Kwadaso Hope Cell',
  Bantama: 'Bantama Victory Cell',
  Atonsu: 'Atonsu Unity Cell',
};

const DATE_OFFSETS: Record<AssimStageId, string> = {
  first: '05 Oct',
  regular: '26 Oct',
  nmc: '09 Nov',
  encounter: '13 Dec',
  passout: '21 Dec',
  member: '21 Dec',
  dept: '28 Dec',
  threshing: '08 Jan',
};

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) % 997;
  }
  return h;
}

const NEXT_STEP_CONFIG: Record<
  AssimStageId,
  { title: string; meta: string; action: string; target?: AssimStageId }
> = {
  first: {
    title: 'Complete follow-up call',
    meta: 'Log Fish Model attempt',
    action: 'Log follow up',
    target: 'regular',
  },
  regular: {
    title: 'Enrol in class',
    meta: 'NMC Jan 2027 · Ahodwo',
    action: 'Enrol in class',
    target: 'nmc',
  },
  nmc: {
    title: 'Record lesson attendance',
    meta: 'Min. 5 of 7 lessons',
    action: 'Mark next lesson',
    target: 'encounter',
  },
  encounter: {
    title: 'Confirm Encounter session',
    meta: 'Sat 20 Dec · Main Hall',
    action: 'Mark attended',
    target: 'passout',
  },
  passout: {
    title: 'Approve passing out',
    meta: 'Issue membership ID',
    action: 'Approve admission',
    target: 'member',
  },
  member: {
    title: 'Place in department',
    meta: 'Required before Threshingfield',
    action: 'Assign department',
    target: 'dept',
  },
  dept: {
    title: 'Enrol in Threshingfield',
    meta: '6 weekly lessons',
    action: 'Enrol Threshingfield',
    target: 'threshing',
  },
  threshing: {
    title: 'Finish final lesson',
    meta: 'Certificate ready soon',
    action: 'Complete pathway',
  },
};

export interface JourneyOverrides {
  homecell?: string;
  invitedBy?: string;
  membershipNo?: string;
  department?: string;
  joinedDate?: string;
}

export function buildPersonJourney(
  person: AssimPersonCard,
  overrides?: JourneyOverrides
): PersonJourneyProfile {
  const seed = hashSeed(person.id + person.name);
  const currentIdx = ASSIM_STAGES.findIndex((s) => s.id === person.stage);
  const stageDates: Partial<Record<AssimStageId, string>> = {};

  ASSIM_STAGES.forEach((stage, idx) => {
    if (idx < currentIdx) {
      stageDates[stage.id] = DATE_OFFSETS[stage.id];
    } else if (idx === currentIdx) {
      stageDates[stage.id] = 'Current';
    }
  });

  const events: JourneyEvent[] = [];
  const homecell =
    overrides?.homecell ||
    HOMECELL_BY_LOCALITY[person.locality] ||
    'Ahodwo Grace Cell';
  const invitedBy =
    overrides?.invitedBy || INVITED_BY_LIST[seed % INVITED_BY_LIST.length];
  const deptLabel = overrides?.department || (person.stage === 'dept' ? person.progressLabel : 'Akwaaba');
  const memberNo =
    overrides?.membershipNo ||
    (person.progressLabel.startsWith('GFC/') ? person.progressLabel : `GFC/2027/${String(10 + (seed % 89)).padStart(4, '0')}`);

  // Stage 1: First time visitor
  events.push({
    id: `${person.id}-reg`,
    stageId: 'first',
    category: 'visits',
    title: 'Registered at Akwaaba',
    meta: `${person.branch} · ${person.locality}`,
    date: '05 Oct 2027',
    badgeLabel: 'Captured',
    badgeVariant: 'info',
  });
  events.push({
    id: `${person.id}-sms`,
    stageId: 'first',
    category: 'milestones',
    title: 'Welcome SMS sent',
    meta: `${person.phone} · Auto dispatch`,
    date: '05 Oct 2027',
    badgeLabel: 'Auto',
    badgeVariant: 'accent',
    isAutomation: true,
  });
  events.push({
    id: `${person.id}-fu1`,
    stageId: 'first',
    category: 'visits',
    title: 'Follow-up call · Attempt 1',
    meta: `${person.assignedTo} · Reached`,
    date: '07 Oct 2027',
    badgeLabel: 'Reached',
    badgeVariant: 'active',
  });

  if (currentIdx === 0 && person.progressDone >= 2) {
    events.push({
      id: `${person.id}-v2`,
      stageId: 'first',
      category: 'visits',
      title: 'Visit 2 counted',
      meta: 'Sunday 2nd service',
      date: '12 Oct 2027',
      badgeLabel: '2 of 3',
      badgeVariant: 'info',
    });
  }

  // Stage 2: Regular visitor
  if (currentIdx >= 1) {
    events.push({
      id: `${person.id}-fu2`,
      stageId: 'regular',
      category: 'visits',
      title: 'Follow-up WhatsApp · Attempt 2',
      meta: `${person.assignedTo} · Interested`,
      date: '19 Oct 2027',
      badgeLabel: 'Interested',
      badgeVariant: 'active',
    });
    events.push({
      id: `${person.id}-v3`,
      stageId: 'regular',
      category: 'visits',
      title: '3 visits in 8 weeks met',
      meta: 'Auto-promoted · Offer NMC',
      date: '26 Oct 2027',
      badgeLabel: 'Rule met',
      badgeVariant: 'accent',
      isAutomation: true,
    });
  }

  // Stage 3: New Members Class
  if (currentIdx >= 2) {
    const cohort = person.cohort || `NMC Jan 2027 · ${person.branch}`;
    events.push({
      id: `${person.id}-nmc-enrol`,
      stageId: 'nmc',
      category: 'classes',
      title: 'Enrolled in NMC',
      meta: cohort,
      date: '09 Nov 2027',
      badgeLabel: 'Enrolled',
      badgeVariant: 'info',
    });

    const lessonsToShow =
      currentIdx === 2
        ? Math.min(7, Math.max(person.progressDone + 1, 3))
        : 7;

    for (let i = 0; i < lessonsToShow; i += 1) {
      const attended =
        currentIdx > 2
          ? i !== 3 // realistic single miss made up or 6/7
          : i < person.progressDone;
      events.push({
        id: `${person.id}-nmc-l${i + 1}`,
        stageId: 'nmc',
        category: 'classes',
        title: `NMC Lesson ${i + 1} · ${NMC_LESSONS[i]}`,
        meta: attended ? 'Hall B · In person' : 'Make-up pending',
        date: `${10 + i * 7 <= 30 ? 10 + i * 7 : (10 + i * 7) - 30} ${10 + i * 7 <= 30 ? 'Nov' : 'Dec'} 2027`,
        badgeLabel: attended ? 'Attended' : 'Missed',
        badgeVariant: attended ? 'active' : 'danger',
      });
    }
  }

  // Stage 4: Encounter
  if (currentIdx >= 3) {
    const missed = currentIdx === 3 && person.progressDone === 0;
    events.push({
      id: `${person.id}-enc`,
      stageId: 'encounter',
      category: 'milestones',
      title: 'Encounter session',
      meta: missed ? 'Reschedule needed' : 'Pastors & Ministers · Main Hall',
      date: '13 Dec 2027',
      badgeLabel: missed ? 'Missed' : currentIdx === 3 ? 'Scheduled' : 'Attended',
      badgeVariant: missed ? 'danger' : currentIdx === 3 ? 'info' : 'active',
    });
  }

  // Stage 5: Passing out
  if (currentIdx >= 4) {
    events.push({
      id: `${person.id}-pass`,
      stageId: 'passout',
      category: 'milestones',
      title: 'Passing out ceremony',
      meta: currentIdx === 4 ? 'Awaiting pastor approval' : 'Approved by Resident Pastor',
      date: '21 Dec 2027',
      badgeLabel: currentIdx === 4 ? 'Pending' : 'Approved',
      badgeVariant: currentIdx === 4 ? 'warning' : 'active',
    });
  }

  // Stage 6: Member
  if (currentIdx >= 5) {
    events.push({
      id: `${person.id}-mem`,
      stageId: 'member',
      category: 'milestones',
      title: 'Admitted as Member',
      meta: `ID issued: ${memberNo}`,
      date: overrides?.joinedDate || '21 Dec 2027',
      badgeLabel: 'Member',
      badgeVariant: 'active',
      isAutomation: true,
    });
  }

  // Stage 7: Department joined
  if (currentIdx >= 6) {
    events.push({
      id: `${person.id}-dept`,
      stageId: 'dept',
      category: 'milestones',
      title: `Joined ${deptLabel}`,
      meta: 'Leader notified · Ready for TF',
      date: '28 Dec 2027',
      badgeLabel: 'Placed',
      badgeVariant: 'info',
    });
  }

  // Stage 8: Threshingfield
  if (currentIdx >= 7) {
    events.push({
      id: `${person.id}-tf-enrol`,
      stageId: 'threshing',
      category: 'classes',
      title: 'Enrolled in Threshingfield',
      meta: 'Threshingfield Q1 2027',
      date: '04 Jan 2028',
      badgeLabel: 'Enrolled',
      badgeVariant: 'info',
    });

    const tfCount = Math.min(6, Math.max(person.progressDone, 3));
    for (let i = 0; i < tfCount; i += 1) {
      const attended = i < person.progressDone;
      events.push({
        id: `${person.id}-tf-l${i + 1}`,
        stageId: 'threshing',
        category: 'classes',
        title: `TF Lesson ${i + 1} · ${TF_LESSONS[i]}`,
        meta: attended ? 'Hybrid · Campus & Zoom' : 'Upcoming session',
        date: `${8 + i * 7 <= 31 ? 8 + i * 7 : (8 + i * 7) - 31} ${8 + i * 7 <= 31 ? 'Jan' : 'Feb'} 2028`,
        badgeLabel: attended ? 'Attended' : 'Scheduled',
        badgeVariant: attended ? 'active' : 'neutral',
      });
    }
  }

  const next = NEXT_STEP_CONFIG[person.stage];

  // Put newest events first so the current stage sits right at the top
  return {
    nextStepTitle: next.title,
    nextStepMeta: person.missingRequirement || next.meta,
    nextStepActionLabel: next.action,
    nextStepTargetStage: next.target,
    assignedOutreach: person.assignedTo,
    assignedInitials: person.assignedInitials,
    mentorName: 'To assign',
    homecell,
    invitedBy,
    stageDates,
    events: events.reverse(),
  };
}

export function getStageProgressSummary(person: AssimPersonCard): string {
  const cfg = ASSIM_STAGE_MAP[person.stage];
  return `${cfg.shortLabel} · ${person.daysInStage}d`;
}
