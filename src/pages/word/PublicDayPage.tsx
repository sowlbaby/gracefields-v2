import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { FieldPattern } from '../../components/pwa';
import { ChurchLogo } from '../../components/member/memberUi';
import { BRANCH_IDS } from '../../settings/branches';
import { isFeatureOn } from '../../settings/resolver';
import { ScopeId } from '../../settings/types';
import { formatRef } from '../../word/canon';
import { getLicence } from '../../word/licences';
import { useWordMgmt } from '../../word/management';
import { canOpenDay, devotionalFor, wordToday } from '../../word/today';

/**
 * W9: a shared devotional opens this page, with that one day only and an invitation to visit.
 * No sign in, nothing personal, no tracking. Church wide devotionals only; future days never show.
 */
export function PublicDayPage() {
  const { date = '' } = useParams();
  const { state: settings } = useSettings();
  const { state } = useWordMgmt();
  const on = isFeatureOn(settings, 'dailyWord') || BRANCH_IDS.some((b) => isFeatureOn(settings, 'dailyWord', b as ScopeId));
  const day = on && canOpenDay(date, wordToday()) ? devotionalFor(state, date) : null;
  const d = day?.item;

  return (
    <div className="min-h-dvh bg-p-page px-4 py-6 text-p-text p-sm:px-5" data-word-public={d ? d.id : 'none'}>
      <div className="mx-auto max-w-xl space-y-5">
        <ChurchLogo height={48} className="border border-p-line" />
        {d ? (
          <article className="space-y-5">
            <div className="relative isolate overflow-hidden rounded-p-hero bg-p-navy p-5 text-p-on-navy">
              <FieldPattern crop="hero" className="-z-10" />
              <p className="text-p-label font-bold text-p-on-navy-quiet">Daily devotional · {new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
              <h1 className="mt-2 text-p-hero font-bold text-p-on-navy">{d.title}</h1>
              <p className="mt-1 text-p-body text-p-on-navy-quiet">{d.writer}</p>
            </div>
            <section className="rounded-p-card bg-p-soft-teal p-4">
              <p className="text-p-lead text-p-navy">{d.scriptureText}</p>
              <p className="mt-2 text-p-label font-bold text-p-navy">{formatRef(d.scriptureRef)} · {getLicence(d.scriptureVersion).shortName}</p>
            </section>
            <div className="space-y-4 text-p-body">{d.message.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
            {d.prayer && <p className="rounded-p-card border border-p-line bg-p-card p-4 text-p-body italic">{d.prayer}</p>}
          </article>
        ) : (
          <p className="rounded-p-card border border-p-line bg-p-card p-4 text-p-body">This devotional is not available.</p>
        )}
        <section className="rounded-p-card border border-p-line bg-p-card p-4">
          <h2 className="text-p-lead font-semibold text-p-navy">You are welcome at Gracefields Chapel</h2>
          <p className="mt-1 text-p-body text-p-quiet">Join us this Sunday. Every branch has a place for you.</p>
          <Link to="/welcome" className="p-press mt-3 inline-flex min-h-13 w-full items-center justify-center rounded-p-ctl bg-p-lemon px-5 text-p-body font-bold text-p-navy">Find a service</Link>
        </section>
      </div>
    </div>
  );
}
