import {
  Award,
  BookOpen,
  Layers,
  Repeat,
  ShieldCheck,
  Sparkles,
  Sprout,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  ASSIM_STAGE_MAP,
  AssimStageConfig,
  AssimStageId,
} from '../../data/assimilationData';

export const STAGE_ICON_MAP: Record<AssimStageConfig['icon'], typeof UserPlus> = {
  UserPlus,
  Repeat,
  BookOpen,
  Sparkles,
  Award,
  ShieldCheck,
  Layers,
  Sprout,
};

export function StageIconTile({
  stageId,
  size = 'md',
}: {
  stageId: AssimStageId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const stage = ASSIM_STAGE_MAP[stageId];
  const Icon = STAGE_ICON_MAP[stage.icon];
  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-[10px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-[16px]'
        : 'h-10 w-10 rounded-[12px]';
  const iconDims =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${dims} ${stage.tintBg} ${stage.tintText}`}
    >
      <Icon className={iconDims} />
    </span>
  );
}

export function StagePill({ stageId }: { stageId: AssimStageId }) {
  const stage = ASSIM_STAGE_MAP[stageId];
  const Icon = STAGE_ICON_MAP[stage.icon];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-bold ${stage.tintBg} ${stage.tintText}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {stage.shortLabel}
    </span>
  );
}

const ACTIVE_AUTOMATIONS = [
  'Welcome SMS auto-sent',
  '72h follow-up SLA active',
  'Escalation: Lead → Pastor',
  'Stalled alerts enabled',
];

export function AutomationStrip() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#8A919A]">
        <Zap className="h-3.5 w-3.5 text-[#A6CE39]" />
        Automations
      </span>
      {ACTIVE_AUTOMATIONS.map((chip) => (
        <span
          key={chip}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11.5px] font-semibold text-[#2B4373] gf-soft-shadow"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#A6CE39]" />
          {chip}
        </span>
      ))}
    </div>
  );
}
