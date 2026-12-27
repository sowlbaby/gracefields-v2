import { readComms, useComms } from '../../comms/store';
import { confirmRead, hasConfirmed, isCurrent, keyOf, sortForFeed, visibleTo } from '../../comms/announcements';
import { getDirectory } from '../../comms/directory';
import { useSettings } from '../../context/SettingsContext';
import { Button as PwaButton, Illustration, Section as PwaSection, StatusPill } from '../../components/pwa';

/** Current announcements for the signed in member. Expired ones drop off. */
export function MemberNews({ onAll }: { onAll: () => void }) {
  const { store, write } = useComms();
  const dir = getDirectory();
  const { user: kofi } = useSettings();
  const me = keyOf(kofi, dir);
  const now = new Date().toISOString();
  const list = sortForFeed(visibleTo(store.announcements, kofi, dir).filter((a) => isCurrent(a, now))).slice(0, 3);
  if (!list.length) return null;
  // Home shows one card: the top announcement (pinned and important first). The rest are under See all.
  const a = list[0];
  return (
    <PwaSection title="Church news" action={<PwaButton tone="ghost" block={false} className="min-h-12 px-2" onClick={onAll} data-member-news-all>See all</PwaButton>}>
      <article className="overflow-hidden rounded-p-card border border-p-line bg-p-card" data-member-news>
        <div className="flex h-28 items-center justify-center bg-p-soft-blue">
          <Illustration name="church" large className="h-[96px] w-auto max-w-full" />
        </div>
        <div className="space-y-2 p-4">
          {(a.pinned || a.important) && <StatusPill tone={a.urgent ? 'stop' : a.important ? 'wait' : 'info'}>{a.urgent ? 'Urgent' : a.important ? 'Important' : 'Pinned'}</StatusPill>}
          <h3 className="text-p-lead font-semibold text-p-navy">{a.title}</h3>
          <p className="line-clamp-3 text-p-body text-p-text">{a.body}</p>
          {(a.link || a.confirm) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {a.link && <span className="inline-flex min-h-11 items-center rounded-p-ctl bg-p-navy px-4 text-p-label font-bold text-p-on-navy">{a.link.label}</span>}
              {a.confirm &&
                (hasConfirmed(a, me) ? (
                  <StatusPill tone="ok">Confirmed</StatusPill>
                ) : (
                  <PwaButton
                    tone="white"
                    block={false}
                    className="min-h-11"
                    onClick={() => {
                      const s = readComms();
                      write({ ...s, announcements: s.announcements.map((x) => (x.id === a.id ? confirmRead(x, me, new Date().toISOString()) : x)) });
                    }}
                  >
                    I have read this
                  </PwaButton>
                ))}
            </div>
          )}
        </div>
      </article>
    </PwaSection>
  );
}
