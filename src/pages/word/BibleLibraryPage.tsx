import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ShieldAlert, Upload } from 'lucide-react';
import { FeatureGate } from '../../components/settings/FeatureGate';
import { TOTAL_BOOKS, TOTAL_CHAPTERS } from '../../word/canon';
import { importBibleChapters, validateBibleCorpus, RawChapterInput } from '../../word/importer';
import { APPROVED_VERSIONS, BLOCKED_VERSIONS, getLicence } from '../../word/licences';
import {
  clearImportedChapters,
  getAllChaptersForVersion,
  saveImportedChapters,
} from '../../word/store';
import { BibleVersionId, ImportReport } from '../../word/types';

/**
 * Desktop Bible Library & Licence Inspector (Phase 1 of Daily Word).
 * Gated behind FeatureGate("dailyWord") — stays off per branch until enabled in Settings.
 */
export function BibleLibraryPage({ embedded = false }: { embedded?: boolean }) {
  const [selectedVersion, setSelectedVersion] = useState<string>('BSB');
  const [jsonText, setJsonText] = useState('');
  const [lastReport, setLastReport] = useState<ImportReport | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reports = useMemo(
    () =>
      Object.fromEntries(
        APPROVED_VERSIONS.map((v) => [
          v,
          validateBibleCorpus(v, getAllChaptersForVersion(v)),
        ]),
      ) as Record<BibleVersionId, ImportReport>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick],
  );

  const handleImport = () => {
    setStatusMessage(null);
    let parsed: RawChapterInput[];
    try {
      const data = JSON.parse(jsonText);
      parsed = Array.isArray(data) ? data : [data];
    } catch {
      setStatusMessage('Invalid JSON format. Provide an array of chapter objects with bookCode, chapter, and verses.');
      return;
    }
    const res = importBibleChapters(selectedVersion, parsed);
    setLastReport(res.report);
    if (!res.ok) {
      setStatusMessage('Import blocked. Review the errors below.');
      return;
    }
    saveImportedChapters(res.chapters);
    setTick((t) => t + 1);
    setStatusMessage(`Imported ${res.chapters.length} chapter(s) for ${selectedVersion}.`);
  };

  const body = (
    <div className={embedded ? 'space-y-6' : 'mx-auto max-w-[1200px] space-y-6 p-6'}>
      {!embedded && (
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DDE0E6] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E1F3F1] text-[#1B2A4E]">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[22px] font-bold text-[#1B2A4E]">Bible Library & Licences</h1>
              <p className="text-[13px] text-[#5C636B]">
                Canon check ({TOTAL_BOOKS} books, {TOTAL_CHAPTERS.toLocaleString()} chapters), version licences, and official file importer.
              </p>
            </div>
          </div>
        </header>
      )}

        {/* Approved licence table */}
        <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
          <h2 className="text-[16px] font-bold text-[#1B2A4E]">Approved Bible Versions & Licence Table</h2>
          <p className="mt-1 text-[13px] text-[#5C636B]">
            Text must remain unchanged and must never be AI-generated. Always show reference, version, and required credit.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#DDE0E6] text-[12px] font-semibold uppercase text-[#5C636B]">
                  <th className="py-2.5 pr-4">Version</th>
                  <th className="py-2.5 pr-4">Owner / Licence</th>
                  <th className="py-2.5 pr-4">Required credit</th>
                  <th className="py-2.5 pr-4">Offline / Audio</th>
                  <th className="py-2.5 pr-4">Expiry</th>
                  <th className="py-2.5">Loaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF2]">
                {APPROVED_VERSIONS.map((v) => {
                  const lic = getLicence(v);
                  const rep = reports[v];
                  return (
                    <tr key={v} className="align-top">
                      <td className="py-3 pr-4">
                        <div className="font-bold text-[#1B2A4E]">{lic.name}</div>
                        <div className="text-[12px] text-[#5C636B]">
                          {lic.version} · {lic.language}
                          {lic.isDefault ? ' · Default' : ''}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[#1B2A4E]">{lic.licence}</div>
                        <div className="text-[12px] text-[#5C636B]">{lic.owner}</div>
                      </td>
                      <td className="max-w-[260px] py-3 pr-4 text-[12px] text-[#2F3640]">
                        {lic.creditText}
                        {lic.countryNote && (
                          <div className="mt-1 text-[#5C636B]">{lic.countryNote}</div>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[12px]">
                        <div>Offline: {lic.offlineAllowed ? 'Allowed' : 'No'}</div>
                        <div>Audio: {lic.audioAllowed ? 'Allowed' : 'Check licence'}</div>
                      </td>
                      <td className="py-3 pr-4 text-[12px] text-[#5C636B]">
                        {lic.expiry ?? 'None (open)'}
                      </td>
                      <td className="py-3 text-[12px]">
                        <div className="font-semibold text-[#1B2A4E]">
                          {rep.chaptersPresent} / {rep.expectedChapters} ch
                        </div>
                        <div className="text-[#5C636B]">
                          {rep.booksPresent} / {rep.expectedBooks} books
                        </div>
                        {rep.twiCharsDetected.length > 0 && (
                          <div className="mt-1 text-[#1B2A4E]">
                            Twi chars: {rep.twiCharsDetected.join(' ')}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Official Importer */}
        <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[#1B2A4E]">Import Official Chapter Files</h2>
              <p className="mt-1 text-[13px] text-[#5C636B]">
                Paste verified JSON chapter rows from official public-domain / CC BY-SA 4.0 files. Copyrighted versions are blocked automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearImportedChapters();
                setTick((t) => t + 1);
                setStatusMessage('Cleared locally imported chapters. Bundled preview chapters remain.');
              }}
              className="rounded-lg border border-[#DDE0E6] bg-white px-3 py-2 text-[12px] font-semibold text-[#1B2A4E]"
            >
              Reset imported files
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="text-[13px] font-semibold text-[#1B2A4E]" htmlFor="import-version">
              Version
            </label>
            <select
              id="import-version"
              value={selectedVersion}
              onChange={(e) => setSelectedVersion(e.target.value)}
              className="h-10 rounded-lg border border-[#DDE0E6] bg-white px-3 text-[13px] text-[#1B2A4E]"
            >
              {APPROVED_VERSIONS.map((v) => (
                <option key={v} value={v}>
                  {v} — {getLicence(v).name}
                </option>
              ))}
              {BLOCKED_VERSIONS.slice(0, 6).map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} (Blocked — test safeguard)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleImport}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1B2A4E] px-4 text-[13px] font-semibold text-white"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Validate & import
            </button>
          </div>

          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={6}
            placeholder='[{"bookCode":"PSA","chapter":117,"verses":[{"verse":1,"text":"...","poetry":true}]}]'
            className="mt-3 w-full rounded-xl border border-[#DDE0E6] p-3 font-mono text-[12px] text-[#1B2A4E] focus:border-[#1B2A4E] focus:outline-none"
          />

          {statusMessage && (
            <p className="mt-3 text-[13px] font-semibold text-[#1B2A4E]">{statusMessage}</p>
          )}

          {lastReport && (
            <div className="mt-4 rounded-xl border border-[#DDE0E6] bg-[#F8F9FB] p-4 text-[13px]">
              <div className="flex items-center gap-2 font-bold text-[#1B2A4E]">
                {lastReport.allowed && !lastReport.issues.some((i) => i.level === 'error') ? (
                  <CheckCircle2 className="h-4 w-4 text-[#1B2A4E]" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-[#9B2C2C]" aria-hidden="true" />
                )}
                Validation result for {lastReport.version}: {lastReport.booksPresent}/{lastReport.expectedBooks} books, {lastReport.chaptersPresent}/{lastReport.expectedChapters} chapters
              </div>
              {lastReport.issues.length > 0 && (
                <ul className="mt-2 space-y-1 text-[12px] text-[#2F3640]">
                  {lastReport.issues.slice(0, 8).map((iss, idx) => (
                    <li key={`${iss.code}-${idx}`}>
                      <span className="font-semibold uppercase">{iss.level}:</span> {iss.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Blocked copyrighted versions */}
        <section className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
          <h2 className="text-[16px] font-bold text-[#1B2A4E]">Blocked Translations (Do Not Copy)</h2>
          <p className="mt-1 text-[13px] text-[#5C636B]">
            These translations require written permission or a licensed API before they may be stored here. Until then, the app offers &ldquo;Open in another Bible app&rdquo;.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BLOCKED_VERSIONS.slice(0, 6).map((b) => (
              <div key={b.code} className="rounded-xl border border-[#DDE0E6] bg-[#F8F9FB] p-3">
                <div className="text-[13px] font-bold text-[#1B2A4E]">{b.label}</div>
                <div className="mt-1 text-[12px] text-[#5C636B]">{b.reason}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
  );

  return embedded ? body : <FeatureGate feature="dailyWord">{body}</FeatureGate>;
}
