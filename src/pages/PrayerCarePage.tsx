import { useState } from 'react';
import { HeartHandshake, Lock } from 'lucide-react';
import {
  INITIAL_PRAYER_REQUESTS,
  PrayerRequestItem,
  PrayerVisibility,
} from '../data/pastorData';
import { FormField, Modal, StatusPill, inputBaseClasses } from '../components/ui';

type ViewTab = 'requests' | 'cases';

const CASES = [
  { id: 'c1', person: 'Akosua Darko', type: 'Hospital visit', carer: 'Rev. Daniel Mensah', visibility: 'Private' as PrayerVisibility, status: 'Active', notes: 'Follow up scheduled after review.' },
  { id: 'c2', person: 'Boateng Family', type: 'Bereavement', carer: 'Deacon Kwabena', visibility: 'Pastoral only' as PrayerVisibility, status: 'Active', notes: 'Welfare visit completed with church team.' },
  { id: 'c3', person: 'Anonymous Member', type: 'Counselling', carer: 'Rev. Eunice Darko', visibility: 'Anonymous' as PrayerVisibility, status: 'Closed', notes: 'Completed 4 pastoral sessions.' },
];

function visVariant(v: PrayerVisibility) {
  if (v === 'Private') return 'danger' as const;
  if (v === 'Pastoral only') return 'warning' as const;
  if (v === 'Anonymous') return 'neutral' as const;
  return 'active' as const;
}

export function PrayerCarePage() {
  const [tab, setTab] = useState<ViewTab>('requests');
  const [requests, setRequests] = useState<PrayerRequestItem[]>(INITIAL_PRAYER_REQUESTS);
  const [visFilter, setVisFilter] = useState<'All' | PrayerVisibility>('All');
  const [activeReq, setActiveReq] = useState<PrayerRequestItem | null>(null);
  const [activeCase, setActiveCase] = useState<(typeof CASES)[number] | null>(null);
  const [note, setNote] = useState('');

  const filtered =
    visFilter === 'All'
      ? requests
      : requests.filter((r) => r.visibility === visFilter);

  return (
    <div className="space-y-6">
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <HeartHandshake className="h-5 w-5" />
            </span>
            <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
              Prayer &amp; Pastoral Care
            </h2>
            <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
              Sample data
            </span>
          </div>

          <div className="inline-flex gap-1 rounded-full bg-white/12 p-1">
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${
                tab === 'requests' ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'text-white/80'
              }`}
            >
              Prayer requests
            </button>
            <button
              type="button"
              onClick={() => setTab('cases')}
              className={`rounded-full px-4 py-1.5 text-[13px] font-bold ${
                tab === 'cases' ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'text-white/80'
              }`}
            >
              Pastoral cases
            </button>
          </div>
        </div>
      </section>

      {tab === 'requests' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(['All', 'Public', 'Pastoral only', 'Private', 'Anonymous'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVisFilter(v)}
                className={`rounded-full px-4 py-2 text-[13px] font-semibold ${
                  visFilter === v
                    ? 'bg-[#1B2A4E] text-white'
                    : 'gf-soft-shadow bg-white text-[#363F48]'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filtered.map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => {
                  setActiveReq(req);
                  setNote(req.note ?? '');
                }}
                className="gf-card gf-card-hover flex flex-col gap-3 p-6 text-left"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[16px] font-bold text-[#1B2A4E]">
                    {req.requester}
                  </span>
                  <StatusPill label={req.visibility} variant={visVariant(req.visibility)} />
                </div>
                <p className="text-[14px] text-[#363F48]">{req.summary}</p>
                <div className="flex items-center justify-between pt-2 text-xs text-[#8A919A]">
                  <span>{req.category} · {req.date}</span>
                  <StatusPill label={req.status} variant={req.status === 'Open' ? 'warning' : 'active'} />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {CASES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCase(c)}
              className="gf-card gf-card-hover flex flex-col gap-3 p-6 text-left"
            >
              <div className="flex items-center justify-between">
                <StatusPill label={c.type} variant="info" />
                <Lock className="h-4 w-4 text-[#8A919A]" />
              </div>
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">{c.person}</h3>
              <p className="text-[13px] text-[#8A919A]">Carer: {c.carer}</p>
              <StatusPill label={c.status} variant={c.status === 'Active' ? 'active' : 'neutral'} />
            </button>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(activeReq)}
        onClose={() => setActiveReq(null)}
        eyebrow="Prayer Request"
        icon={<HeartHandshake className="h-5 w-5" />}
        title={activeReq?.requester ?? 'Prayer request'}
        description={activeReq ? `${activeReq.visibility} · ${activeReq.category}` : undefined}
        footer={
          activeReq && (
            <button
              type="button"
              onClick={() => {
                setRequests((prev) =>
                  prev.map((p) =>
                    p.id === activeReq.id ? { ...p, status: 'Prayed', note } : p,
                  ),
                );
                setActiveReq(null);
              }}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Mark prayed
            </button>
          )
        }
      >
        {activeReq && (
          <div className="space-y-4">
            <p className="rounded-[14px] bg-[#F2F4F8] p-4 text-[14px] text-[#363F48]">
              {activeReq.summary}
            </p>
            <FormField id="pc-note" label="Confidential note">
              <textarea id="pc-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={inputBaseClasses} />
            </FormField>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(activeCase)}
        onClose={() => setActiveCase(null)}
        eyebrow="Confidential Pastoral Case"
        icon={<Lock className="h-5 w-5" />}
        title={activeCase?.person ?? 'Pastoral case'}
        description={activeCase ? `${activeCase.type} · ${activeCase.visibility}` : undefined}
      >
        {activeCase && (
          <div className="space-y-3 text-[14px] text-[#363F48]">
            <p className="rounded-[14px] bg-[#F2F4F8] p-4">{activeCase.notes}</p>
            <p className="text-xs text-[#8A919A]">Assigned carer: {activeCase.carer}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
