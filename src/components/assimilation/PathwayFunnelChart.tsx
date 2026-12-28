import { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Flag, TrendingDown, TrendingUp, ZoomIn, ZoomOut } from 'lucide-react';
import { AssimStageConfig, AssimStageId, FunnelStageMetric } from '../../data/assimilationData';
import { InfoTooltip } from '../ui/InfoTooltip';
import { STAGE_ICON_MAP } from './AssimilationPrimitives';

/*
 * The pathway funnel: how many people are at each stage, how many carried on from the stage before
 * and where most are lost. Bars are true to scale against first time visitors, so a small stage looks
 * small. Columns on wider screens, rows on phones (no sideways scroll). A stage opens on the board.
 */

type View = 'count' | 'share';

interface Step {
  stage: AssimStageConfig;
  count: number;
  /** Share of first time visitors, 0 to 100. */
  share: number;
  /** Carried on from the stage before; null for the first stage. */
  kept: number | null;
  lost: number;
}

/** Plain bands for a step: most carry on, some do, or many are lost. */
function health(kept: number) {
  if (kept >= 80) return { label: 'Most carry on', chip: 'bg-[#3BA776]/14 text-[#1F6B4A]', line: '#3BA776' };
  if (kept >= 60) return { label: 'Some are lost', chip: 'bg-[#F0A23B]/16 text-[#8A5208]', line: '#F0A23B' };
  return { label: 'Many are lost', chip: 'bg-[#E5534B]/14 text-[#A42E27]', line: '#E5534B' };
}

const pct = (n: number) => `${n < 10 && n % 1 ? n.toFixed(1) : Math.round(n)}%`;

export function PathwayFunnelChart({
  funnel,
  stages,
  scale,
  scopeLabel,
  onOpenStage,
}: {
  funnel: FunnelStageMetric[];
  stages: AssimStageConfig[];
  scale: number;
  scopeLabel: string;
  onOpenStage?: (id: AssimStageId) => void;
}) {
  const [view, setView] = useState<View>('count');
  const [active, setActive] = useState<AssimStageId | null>(null);
  const [zoom, setZoom] = useState(false);

  const steps: Step[] = useMemo(() => {
    const counts = funnel.map((m) => Math.max(0, Math.round(m.count * scale)));
    const first = Math.max(1, counts[0]);
    return funnel.map((m, i) => {
      const prev = i ? counts[i - 1] : null;
      const kept = prev === null ? null : m.conversionPct ?? (prev ? Math.round((counts[i] / prev) * 100) : 0);
      return {
        stage: stages.find((s) => s.id === m.stageId)!,
        count: counts[i],
        share: (counts[i] / first) * 100,
        kept,
        lost: prev === null ? 0 : Math.max(0, prev - counts[i]),
      };
    });
  }, [funnel, stages, scale]);

  const first = steps[0];
  const last = steps[steps.length - 1];
  const moves = steps.filter((s) => s.kept !== null);
  const worst = moves.reduce((a, b) => ((b.kept ?? 100) < (a.kept ?? 100) ? b : a), moves[0]);
  const best = moves.reduce((a, b) => ((b.kept ?? 0) > (a.kept ?? 0) ? b : a), moves[0]);
  const prevOf = (s: Step) => steps[steps.indexOf(s) - 1];
  // Zoomed: the axis tops out just above the second stage, so the later stages can be compared; taller bars are cut.
  const canZoom = steps.length > 2 && steps[1].share < 50;
  const top = zoom && canZoom ? Math.min(100, Math.ceil((steps[1].share * 1.15) / 5) * 5) : 100;
  const h = (share: number) => Math.min(100, (share / top) * 100);
  const value = (s: Step) => (view === 'count' ? s.count.toLocaleString('en-GH') : pct(s.share));
  const label = (s: Step) => `${s.stage.label}: ${s.count} ${s.count === 1 ? 'person' : 'people'}, ${pct(s.share)} of first time visitors${s.kept !== null ? `, ${s.kept}% carried on from ${prevOf(s).stage.shortLabel}, ${s.lost} lost` : ''}. Open on the board.`;

  return (
    <section className="gf-card p-5 sm:p-6" data-pathway-funnel>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-[17px] font-bold text-[#1B2A4E]">Assimilation funnel</h3>
            <InfoTooltip text="Bars are to scale against first time visitors. The figure between two stages is the share who carried on. Select a stage to open it on the board." />
          </div>
          <p className="mt-0.5 text-[12.5px] font-medium text-[#5C636B]">From first visit to Threshingfield · {scopeLabel}</p>
        </div>
        <div role="group" aria-label="Show bars as" className="inline-flex rounded-full bg-[#EEF1F6] p-1 text-[12px] font-bold">
          {([['count', 'People'], ['share', '% of visitors']] as const).map(([id, text]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`min-h-8 rounded-full px-3 transition-colors ${view === id ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B] hover:text-[#1B2A4E]'}`}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {/* What the chart says, in a line each */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-[14px] bg-[#F4F6FA] p-3.5">
          <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#5C636B]"><Flag className="h-3.5 w-3.5" />All the way through</p>
          <p className="mt-1 text-[22px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{pct(last.share)}</p>
          <p className="mt-1 text-[12px] text-[#5C636B]">{last.count} of {first.count} first time visitors reached {last.stage.shortLabel}</p>
        </div>
        {worst && (
          <button type="button" onClick={() => onOpenStage?.(prevOf(worst).stage.id)} className="rounded-[14px] bg-[#E5534B]/8 p-3.5 text-left ring-1 ring-[#E5534B]/20 transition-colors hover:bg-[#E5534B]/12">
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#A42E27]"><TrendingDown className="h-3.5 w-3.5" />Biggest drop</p>
            <p className="mt-1 truncate text-[15px] font-extrabold text-[#1B2A4E]">{prevOf(worst).stage.shortLabel} <ArrowRight className="inline h-3.5 w-3.5 text-[#8A919A]" /> {worst.stage.shortLabel}</p>
            <p className="mt-1 text-[12px] text-[#5C636B]">{worst.kept}% carried on, {worst.lost} lost</p>
          </button>
        )}
        {best && (
          <div className="rounded-[14px] bg-[#3BA776]/8 p-3.5 ring-1 ring-[#3BA776]/20">
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#1F6B4A]"><TrendingUp className="h-3.5 w-3.5" />Strongest step</p>
            <p className="mt-1 truncate text-[15px] font-extrabold text-[#1B2A4E]">{prevOf(best).stage.shortLabel} <ArrowRight className="inline h-3.5 w-3.5 text-[#8A919A]" /> {best.stage.shortLabel}</p>
            <p className="mt-1 text-[12px] text-[#5C636B]">{best.kept}% carried on</p>
          </div>
        )}
      </div>

      {/* Columns: tablets and up */}
      <div className="relative mt-6 hidden md:block" onMouseLeave={() => setActive(null)}>
        {/* Grid lines at 25% steps of first time visitors */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[30px] h-[190px]">
          {[100, 75, 50, 25].map((g) => (
            <div key={g} className="absolute inset-x-0 border-t border-dashed border-[#E3E7EE]" style={{ top: `${100 - g}%` }}>
              <span className="absolute -top-2 right-0 bg-white pl-1 text-[10px] font-semibold tabular-nums text-[#A0A6AE]">{view === 'count' ? Math.round((first.count * g * top) / 10000) : pct((g * top) / 100)}</span>
            </div>
          ))}
        </div>

        <ol className="relative grid grid-cols-8 gap-2 pr-8 lg:gap-3">
          {steps.map((s, i) => {
            const Icon = STAGE_ICON_MAP[s.stage.icon];
            const prev = i ? steps[i - 1] : null;
            const isWorst = s === worst;
            const on = active === s.stage.id;
            const dark = s.stage.id === 'threshing';
            return (
              <li key={s.stage.id} className="relative flex min-w-0 flex-col items-center">
                <span className={`h-[26px] text-[17px] font-extrabold leading-[26px] tabular-nums transition-colors lg:text-[19px] ${on ? 'text-[#2B4373]' : 'text-[#1B2A4E]'}`}>{value(s)}</span>
                <button
                  type="button"
                  aria-label={label(s)}
                  onClick={() => onOpenStage?.(s.stage.id)}
                  onMouseEnter={() => setActive(s.stage.id)}
                  onFocus={() => setActive(s.stage.id)}
                  onBlur={() => setActive(null)}
                  className="group relative mt-1 flex h-[190px] w-full items-end justify-center rounded-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]"
                >
                  {/* Who were at the stage before: the faded part is those lost on the way */}
                  {prev && (
                    <span aria-hidden="true" className="gf-funnel-lost absolute inset-x-[14%] bottom-0 rounded-t-[10px]" style={{ height: `${Math.max(2, h(prev.share))}%` }} />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative flex w-[72%] items-start justify-center rounded-t-[10px] pt-2 transition-[height,filter,transform] duration-500 ease-out ${on ? 'brightness-110' : active ? 'opacity-70' : ''}`}
                    style={{ height: `${Math.max(2.5, h(s.share))}%`, backgroundColor: s.stage.color }}
                  >
                    {h(s.share) >= 12 && <Icon className={`h-4 w-4 ${dark ? 'text-[#1B2A4E]' : 'text-white'}`} />}
                    {s.share > top && <span className="gf-funnel-cut absolute inset-x-0 top-[22%] h-2.5" title="Cut to fit the zoomed scale" />}
                  </span>
                </button>
                <div className="h-px w-full bg-[#D6DCE8]" aria-hidden="true" />
                <p className="mt-2 w-full truncate text-center text-[11.5px] font-bold text-[#1B2A4E]" title={s.stage.label}>{s.stage.shortLabel}</p>
                <p className="w-full truncate text-center text-[10.5px] font-medium text-[#8A919A]">{s.stage.owner.split('/')[0].trim()}</p>

                {/* Carried on from the stage before, sitting on the boundary */}
                {s.kept !== null && (
                  <span
                    className={`absolute -left-1 top-[118px] z-10 -translate-x-1/2 rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums shadow-sm ring-2 ring-white lg:-left-1.5 ${health(s.kept).chip} ${isWorst ? 'outline outline-2 outline-offset-1 outline-[#E5534B]' : ''}`}
                    title={`${s.kept}% carried on from ${prev!.stage.shortLabel}`}
                  >
                    {s.kept}%
                  </span>
                )}

                {/* Details on hover or focus */}
                {on && (
                  <div role="tooltip" className={`pointer-events-none absolute top-[34px] z-20 w-[210px] rounded-[14px] bg-[#1B2A4E] p-3 text-left text-[12px] text-white shadow-lg ${i > 5 ? 'right-0' : i < 2 ? 'left-0' : 'left-1/2 -translate-x-1/2'}`}>
                    <p className="text-[13px] font-bold">{s.stage.label}</p>
                    <dl className="mt-1.5 space-y-0.5 text-white/85">
                      <div className="flex justify-between gap-2"><dt>People</dt><dd className="font-bold tabular-nums text-white">{s.count}</dd></div>
                      <div className="flex justify-between gap-2"><dt>Of first time visitors</dt><dd className="font-bold tabular-nums text-white">{pct(s.share)}</dd></div>
                      {s.kept !== null && (
                        <>
                          <div className="flex justify-between gap-2"><dt>Carried on from {prev!.stage.shortLabel}</dt><dd className="font-bold tabular-nums text-white">{s.kept}%</dd></div>
                          <div className="flex justify-between gap-2"><dt>Lost on the way</dt><dd className="font-bold tabular-nums text-white">{s.lost}</dd></div>
                        </>
                      )}
                      <div className="flex justify-between gap-2"><dt>Stalled after</dt><dd className="font-bold tabular-nums text-white">{s.stage.stallLimitDays} days</dd></div>
                    </dl>
                    <p className="mt-2 border-t border-white/15 pt-1.5 text-[11px] font-bold text-[#C8E37A]">Select to open on the board</p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Rows: phones */}
      <ol className="mt-5 md:hidden">
        {steps.map((s, i) => {
          const Icon = STAGE_ICON_MAP[s.stage.icon];
          const prev = i ? steps[i - 1] : null;
          return (
            <li key={s.stage.id}>
              {s.kept !== null && (
                <div className="flex items-center gap-2 py-1 pl-[15px] text-[11.5px] font-semibold text-[#5C636B]">
                  <span className="h-5 w-0.5 rounded-full" style={{ backgroundColor: health(s.kept).line }} aria-hidden="true" />
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums ${health(s.kept).chip} ${s === worst ? 'outline outline-2 outline-offset-1 outline-[#E5534B]' : ''}`}>{s.kept}%</span>
                  carried on{s.lost ? `, ${s.lost} lost` : ''}{s === worst ? ' · biggest drop' : ''}
                </div>
              )}
              <button type="button" aria-label={label(s)} onClick={() => onOpenStage?.(s.stage.id)} className="flex w-full items-center gap-3 rounded-[14px] p-1.5 text-left active:bg-[#F4F6FA]">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]" style={{ backgroundColor: s.stage.color }}>
                  <Icon className={`h-4 w-4 ${s.stage.id === 'threshing' ? 'text-[#1B2A4E]' : 'text-white'}`} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] font-bold text-[#1B2A4E]">{s.stage.shortLabel}</span>
                    <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-[#1B2A4E]">{value(s)}</span>
                  </span>
                  <span className="relative mt-1 block h-2.5 overflow-hidden rounded-full bg-[#EEF1F6]" aria-hidden="true">
                    {prev && <span className="gf-funnel-lost absolute inset-y-0 left-0 rounded-full" style={{ width: `${prev.share}%` }} />}
                    <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out" style={{ width: `${Math.max(2, s.share)}%`, backgroundColor: s.stage.color }} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Key */}
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EEF1F6] pt-4 text-[11.5px] font-semibold text-[#5C636B]">
        {canZoom && (
          <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)} className="hidden min-h-8 items-center gap-1.5 rounded-full border border-[#D3D8E0] px-3 font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] md:inline-flex">
            {zoom ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            {zoom ? 'Show to scale' : 'Zoom in on later stages'}
          </button>
        )}
        <span className="inline-flex items-center gap-1.5"><span className="gf-funnel-lost h-3 w-4 rounded-[4px]" aria-hidden="true" />Lost since the stage before</span>
        {[85, 70, 40].map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5"><span className={`rounded-full px-1.5 text-[10.5px] font-extrabold ${health(k).chip}`}>{k >= 80 ? '80%+' : k >= 60 ? '60–79%' : 'under 60%'}</span>{health(k).label}</span>
        ))}
      </div>
    </section>
  );
}
