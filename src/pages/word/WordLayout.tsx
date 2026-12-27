import { useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Archive, CalendarCheck, ClipboardCheck, ClipboardList, Plus, Sparkles } from 'lucide-react';
import { FeatureGate } from '../../components/settings/FeatureGate';
import { heroGhostButtonClass, heroPrimaryButtonClass, TINT, WordHeroCard, WordKpis } from '../../components/word/WordHeroCard';
import { countDaysReadyAhead, todayIso, useWordMgmt } from '../../word/management';
import { plansOf } from '../../word/plans';
import { useWordQuestions } from '../../word/questions';
import { reservePool } from '../../word/today';

/** Desktop shell for Daily Word management: the navy module hero, then the tab. */
export function WordLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { state } = useWordMgmt();
  const { list: questions } = useWordQuestions();
  const home = pathname === '/word';
  const figures = useMemo(() => {
    const waiting = state.devotionals.filter((d) => d.status === 'Needs approval').length;
    return {
      ready: countDaysReadyAhead(state, todayIso()),
      waiting,
      reserve: reservePool(state).length,
      badges: {
        devotionals: waiting,
        verses: state.memoryVerses.filter((v) => v.status === 'Needs approval').length,
        plans: plansOf(state).filter((p) => p.status === 'Needs approval').length,
        questions: questions.filter((q) => q.status === 'New').length,
      },
    };
  }, [state, questions]);

  return (
    <FeatureGate feature="dailyWord">
      <div className="space-y-6 pb-10">
        <WordHeroCard
          title="Daily Word"
          chip={`${figures.ready} days ready`}
          subtitle="Devotionals, memory verses and Bible readings · private reading is never shown by name"
          tooltip="Writers draft, a second person approves, and only approved items go live. Bible text always comes unchanged from the approved library."
          badges={figures.badges}
          overlapBelow={home}
          actions={
            <>
              <button type="button" onClick={() => navigate('/word/devotionals?filter=Needs approval')} className={heroGhostButtonClass} data-word-review>
                <ClipboardList className="h-4 w-4" />
                Review queue
              </button>
              <button type="button" onClick={() => navigate('/word/devotionals?new=1')} className={heroPrimaryButtonClass} data-word-write>
                <Plus className="h-4 w-4" strokeWidth={2.6} />
                Write devotional
              </button>
            </>
          }
        />
        {home && (
          <WordKpis
            items={[
              { label: 'Days ready ahead · target 14', value: figures.ready, icon: CalendarCheck, tint: figures.ready < 14 ? TINT.amber : TINT.teal },
              { label: 'Devotionals awaiting approval', value: figures.waiting, icon: ClipboardCheck, tint: TINT.navy },
              { label: 'Reserve bank', value: figures.reserve, icon: Archive, tint: TINT.purple },
              { label: 'Memory verses to approve', value: figures.badges.verses, icon: Sparkles, tint: TINT.lemon },
            ]}
          />
        )}
        <Outlet />
      </div>
    </FeatureGate>
  );
}
