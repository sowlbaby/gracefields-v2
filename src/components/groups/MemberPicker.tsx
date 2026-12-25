import { useMemo, useState } from 'react';
import { AlertTriangle, Check, FileUp, Search } from 'lucide-react';
import { parseCsv } from '../attendance/csv';
import { usePeople } from '../../context/PeopleContext';
import { useGroups } from '../../context/GroupsContext';
import { GroupType, initialsOf } from '../../data/groupsData';
import { MemberAvatar } from './groupUi';
import { useSettingValue } from '../../settings/useProcessRules';

export interface Candidate {
  key: string;
  name: string;
  phone: string;
  detail: string;
  /** Another Homecell this person already belongs to. */
  homecellClash?: string;
}

const NO_CELL = ['Unassigned', 'Pending placement'];

/** Everyone who could join a group: the People directory plus names known only from group rosters. */
export function useMemberCandidates(type: GroupType, opts: { excludeGroupId?: string; groupName?: string; excludeNames?: string[] } = {}) {
  const { people } = usePeople();
  const { groups } = useGroups();
  const { excludeGroupId, groupName, excludeNames = [] } = opts;
  const oneHomecell = useSettingValue<boolean>('groups.oneHomecell');
  const excludeKey = excludeNames.join('|');

  return useMemo<Candidate[]>(() => {
    const homecellOf = (name: string) =>
      groups.find((g) => g.type === 'Homecell' && g.id !== excludeGroupId && g.status !== 'Closed' && g.members.some((m) => m.name === name))?.name;
    const clash = (name: string, directoryCell?: string) =>
      oneHomecell && type === 'Homecell' ? homecellOf(name) ?? (directoryCell && ![...NO_CELL, groupName].includes(directoryCell) ? directoryCell : undefined) : undefined;
    const fromPeople = people
      .filter((p) => !p.categories.includes('Child'))
      .map((p) => ({
        key: p.id,
        name: p.fullName,
        phone: p.phone,
        detail: `${p.branchName}${p.homecell && !NO_CELL.includes(p.homecell) ? ` · ${p.homecell}` : ''}`,
        homecellClash: clash(p.fullName, p.homecell),
      }));
    const seen = new Set(fromPeople.map((c) => c.name));
    const fromGroups = groups
      .flatMap((g) => g.members.map((m) => ({ m, g })))
      .filter(({ m }) => !seen.has(m.name) && (seen.add(m.name), true))
      .map(({ m, g }) => ({ key: `${g.id}:${m.id}`, name: m.name, phone: m.phone, detail: g.name, homecellClash: clash(m.name) }));
    const excluded = new Set(excludeKey ? excludeKey.split('|') : []);
    return [...fromPeople, ...fromGroups].filter((c) => !excluded.has(c.name));
    // excludeKey stands in for excludeNames so a fresh array each render doesn't recompute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, excludeGroupId, groupName, excludeKey, groups, people, oneHomecell]);
}

export const searchCandidates = (list: Candidate[], query: string, limit = 8) => {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const digits = q.replace(/\D/g, '');
  return list.filter((c) => c.name.toLowerCase().includes(q) || (digits && c.phone.replace(/\D/g, '').includes(digits))).slice(0, limit);
};

export function HomecellClashAlert({ people }: { people: { name: string; homecellClash?: string }[] }) {
  const clashes = people.filter((p) => p.homecellClash);
  if (clashes.length === 0) return null;
  return (
    <div role="alert" className="flex gap-3 rounded-[14px] border border-[#F0A23B]/40 bg-[#FDF5E8] p-4 text-[12.5px] text-[#945B12]">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        <strong>One Homecell per person.</strong> {clashes.map((c) => `${c.name} is in ${c.homecellClash}`).join('; ')}. Adding them here should be paired
        with a transfer out of their current Homecell.
      </p>
    </div>
  );
}

interface MemberPickerProps {
  candidates: Candidate[];
  picked: Candidate[];
  onChange: (next: Candidate[]) => void;
  /** Shows a paste or CSV upload option for a list of names and phones. */
  allowImport?: boolean;
  autoFocus?: boolean;
}

export function MemberPicker({ candidates, picked, onChange, allowImport, autoFocus }: MemberPickerProps) {
  const [query, setQuery] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const [importNote, setImportNote] = useState<string | null>(null);

  const results = searchCandidates(candidates, query);
  const isPicked = (c: Candidate) => picked.some((p) => p.key === c.key || p.name === c.name);
  const toggle = (c: Candidate) => onChange(isPicked(c) ? picked.filter((p) => p.key !== c.key && p.name !== c.name) : [...picked, c]);

  const importList = (text: string) => {
    const { headers, rows } = parseCsv(text);
    // A first row without digits is a header; otherwise it is data.
    const all = /\d/.test(headers.join('')) ? [headers, ...rows] : rows;
    const fresh: Candidate[] = [];
    let skipped = 0;
    all.forEach(([name = '', phone = ''], i) => {
      if (name.trim().split(/\s+/).length < 2 || phone.replace(/\D/g, '').length < 9) return void skipped++;
      if (isPicked({ key: '', name: name.trim(), phone, detail: '' }) || fresh.some((f) => f.name === name.trim())) return void skipped++;
      const known = candidates.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
      fresh.push(known ?? { key: `import-${Date.now()}-${i}`, name: name.trim(), phone: phone.trim(), detail: 'Imported' });
    });
    onChange([...picked, ...fresh]);
    setImportNote(`${fresh.length} added from the list${skipped ? ` · ${skipped} skipped (duplicate, or missing name or phone)` : ''}`);
    setPasted('');
  };

  return (
    <div className="space-y-4">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus={autoFocus}
          placeholder="Name or phone"
          aria-label="Search people"
          className="h-12 w-full rounded-[14px] border border-[#DDE0E6] bg-[#F7F8FB] pr-4 pl-11 text-[14px] outline-none focus:border-[#A6CE39] focus:bg-white"
        />
      </label>

      {query.trim().length >= 2 && (
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {results.length === 0 && <li className="py-4 text-center text-[13px] text-[#8A919A]">No one found. Add them by name below.</li>}
          {results.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                aria-pressed={isPicked(c)}
                onClick={() => toggle(c)}
                className={`flex w-full items-center gap-3 rounded-[12px] p-2.5 text-left transition-colors ${isPicked(c) ? 'bg-[#F1F8E0]' : 'hover:bg-[#F7F8FB]'}`}
              >
                <MemberAvatar name={c.name} initials={initialsOf(c.name)} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-bold text-[#1B2A4E]">{c.name}</span>
                  <span className="block truncate text-[11.5px] text-[#5C636B]">
                    {c.phone} · {c.detail}
                  </span>
                </span>
                {c.homecellClash && (
                  <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#F0A23B]/15 px-2 py-0.5 text-[10.5px] font-bold text-[#945B12] sm:inline-flex">
                    <AlertTriangle className="h-3 w-3" />
                    In {c.homecellClash}
                  </span>
                )}
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${isPicked(c) ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'border-2 border-[#DDE0E6]'}`}>
                  {isPicked(c) && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 rounded-[14px] bg-[#F7F8FB] p-3 sm:flex-row">
        <input
          value={manualName}
          onChange={(e) => setManualName(e.target.value)}
          placeholder="Full name"
          aria-label="New member name"
          className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#DDE0E6] bg-white px-3 text-[13px] outline-none focus:border-[#A6CE39]"
        />
        <input
          value={manualPhone}
          onChange={(e) => setManualPhone(e.target.value)}
          placeholder="Phone"
          inputMode="tel"
          aria-label="New member phone"
          className="h-10 rounded-[10px] border border-[#DDE0E6] bg-white px-3 text-[13px] outline-none focus:border-[#A6CE39] sm:w-40"
        />
        <button
          type="button"
          disabled={manualName.trim().split(/\s+/).length < 2 || manualPhone.replace(/\D/g, '').length < 9}
          onClick={() => {
            onChange([...picked, { key: `manual-${Date.now()}`, name: manualName.trim(), phone: manualPhone.trim(), detail: 'New' }]);
            setManualName('');
            setManualPhone('');
          }}
          className="min-h-[40px] rounded-full bg-[#1B2A4E] px-4 text-[12.5px] font-bold text-white disabled:opacity-40"
        >
          Add
        </button>
      </div>

      {allowImport && (
        <div className="rounded-[14px] border border-dashed border-[#C3CCD9] p-3">
          <button
            type="button"
            aria-expanded={importOpen}
            onClick={() => setImportOpen((o) => !o)}
            className="inline-flex min-h-[36px] items-center gap-2 text-[13px] font-bold text-[#2B4373]"
          >
            <FileUp className="h-4 w-4" />
            Import a list
          </button>
          {importOpen && (
            <div className="mt-2 space-y-2">
              <p className="text-[12px] text-[#5C636B]">One person per line: name, phone. Or upload a CSV with those two columns.</p>
              <textarea
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                rows={4}
                aria-label="Paste a list"
                placeholder={'Akua Mensah, 024 555 0192\nKojo Asamoah, 020 771 4420'}
                className="w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-3 py-2.5 font-mono text-[12.5px] outline-none focus:border-[#A6CE39] focus:bg-white"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!pasted.trim()}
                  onClick={() => importList(pasted)}
                  className="min-h-[38px] rounded-full bg-[#1B2A4E] px-4 text-[12.5px] font-bold text-white disabled:opacity-40"
                >
                  Add from list
                </button>
                <label className="inline-flex min-h-[38px] cursor-pointer items-center rounded-full border border-[#DDE0E6] bg-white px-4 text-[12.5px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]">
                  Upload CSV
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) importList(await file.text());
                      e.target.value = '';
                    }}
                  />
                </label>
                {importNote && <span className="text-[12px] font-semibold text-[#246E4C]">{importNote}</span>}
              </div>
            </div>
          )}
        </div>
      )}

      {picked.length > 0 && (
        <div>
          <p className="mb-2 text-[12px] font-bold text-[#5C636B]">Adding {picked.length}</p>
          <div className="flex flex-wrap gap-1.5">
            {picked.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-label={`Remove ${p.name}`}
                onClick={() => toggle(p)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${p.homecellClash ? 'bg-[#F0A23B]/15 text-[#945B12]' : 'bg-[#1B2A4E] text-white'}`}
              >
                {p.name} ×
              </button>
            ))}
          </div>
        </div>
      )}

      <HomecellClashAlert people={picked} />
    </div>
  );
}
