import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  FolderInput,
  GitCompare,
  Link2,
  Lock,
  RotateCcw,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Undo2,
} from 'lucide-react';
import { canManageDoc, canViewDoc, needsWatermark, reachableVaultBranches, watermarkText } from '../../admin/access';
import { ACCESS_LEVEL_INFO, CATEGORY_MAP } from '../../admin/categories';
import { daysUntil, formatFileSize } from '../../admin/fileService';
import { DocVersion } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { chainFor, holdersOf, positionLabel } from '../../settings/approvals';
import { HQ, getBranch } from '../../settings/branches';
import { DEMO_USERS } from '../../settings/people';
import { BranchId } from '../../settings/types';
import {
  ACard,
  adminDarkBtn,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
  DocStatusTag,
  FileTypeBadge,
  formatVaultScope,
  LevelBadge,
  ScanBadge,
} from '../../components/admin/adminUi';
import { Modal } from '../../components/ui';

type SideTab = 'details' | 'access' | 'versions' | 'links' | 'activity';

export function AdminFilePage() {
  const { docId } = useParams();
  const navigate = useNavigate();
  const { user, state: settingsState } = useSettings();
  const {
    docs,
    links,
    logView,
    logDownload,
    setDocStatus,
    shareDocWithUser,
    moveDocBranch,
    uploadNewVersion,
    restoreVersion,
    approveDoc,
    returnDoc,
    toggleLegalHold,
    permanentlyDeleteDoc,
    createViewLink,
    revokeViewLink,
    updatePaperOriginal,
  } = useAdmin();

  const [sideTab, setSideTab] = useState<SideTab>('details');
  const [notice, setNotice] = useState<{ msg: string; tone?: 'ok' | 'err' } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUserId, setShareUserId] = useState(DEMO_USERS[1].id);
  const [linkDays, setLinkDays] = useState(7);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkRequireCode, setLinkRequireCode] = useState(true);
  const [linkAllowDownload, setLinkAllowDownload] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<string>('church');
  const [versionOpen, setVersionOpen] = useState(false);
  const [versionNote, setVersionNote] = useState('');
  const [versionFileName, setVersionFileName] = useState('');
  const [compareVersion, setCompareVersion] = useState<DocVersion | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnComment, setReturnComment] = useState('');
  const [holdOpen, setHoldOpen] = useState(false);
  const [holdReason, setHoldReason] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [paperEdit, setPaperEdit] = useState(false);
  const [paperForm, setPaperForm] = useState({ building: '', room: '', cabinet: '', folder: '', custodian: '' });

  const doc = useMemo(() => docs.find((d) => d.id === docId), [docs, docId]);
  const allowed = canViewDoc(user, doc);
  const canEdit = doc ? canManageDoc(user, doc) : false;

  useEffect(() => {
    if (doc && allowed) {
      logView(doc.id, user);
    }
  }, [doc?.id, allowed, user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const docLinks = useMemo(
    () => (doc ? links.filter((l) => l.docId === doc.id) : []),
    [links, doc],
  );

  const flash = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ msg, tone });
    window.setTimeout(() => setNotice(null), 3200);
  };

  // Deny by default: show a clean non-leaking blocked state without revealing title or metadata.
  if (!doc || !allowed) {
    return (
      <ACard>
        <div className="flex flex-col items-start gap-4 py-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#FCECEB] text-[#8E241E]">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[18px] font-bold text-[#1B2A4E]">File not available</h2>
            <p className="mt-1 text-[13px] text-[#5C636B]">
              This file does not exist or your role cannot open it.
            </p>
          </div>
          <Link to="/admin/documents" className={adminGhostBtn}>
            <ArrowLeft className="h-4 w-4" />
            Back to documents
          </Link>
        </div>
      </ACard>
    );
  }

  const cat = CATEGORY_MAP[doc.category];
  const watermarked = needsWatermark(doc);
  const wm = watermarkText(doc, user, new Date().toISOString());
  const expiryDays = daysUntil(doc.expiryDate);
  const blocked = doc.scanStatus !== 'Clean';
  const branchChoices = reachableVaultBranches(user);
  const approvalChain = chainFor(settingsState, 'vault-document', doc.branchId).chain;
  const currentVersionObj = doc.versions.find((v) => v.version === doc.version) ?? doc.versions[0];

  const handleDownload = () => {
    if (blocked) return;
    logDownload(doc.id, user);
    flash(watermarked ? 'Watermarked copy logged.' : 'Download logged.');
  };

  const handleCreateLink = () => {
    createViewLink(doc.id, linkLabel || 'Internal reviewer', linkDays, user, {
      requireCode: linkRequireCode,
      allowDownload: linkAllowDownload,
    });
    setLinkLabel('');
    flash('Expiring link created.');
  };

  const handleShare = () => {
    const target = DEMO_USERS.find((u) => u.id === shareUserId);
    if (!target) return;
    shareDocWithUser(doc.id, target.id, target.name, user);
    setShareOpen(false);
    flash(`Shared with ${target.name}.`);
  };

  const handleMove = () => {
    if (moveTarget === 'church') moveDocBranch(doc.id, 'church', undefined, user);
    else if (moveTarget === 'hq') moveDocBranch(doc.id, 'hq', undefined, user);
    else moveDocBranch(doc.id, 'branch', moveTarget as BranchId, user);
    setMoveOpen(false);
    flash('File moved.');
  };

  const handleNewVersion = () => {
    uploadNewVersion(
      doc.id,
      {
        originalFileName: versionFileName.trim() || doc.fileName,
        sizeBytes: doc.sizeBytes + 24576,
        note: versionNote,
      },
      user,
    );
    setVersionOpen(false);
    setVersionNote('');
    setVersionFileName('');
    flash(`Version v${doc.version + 1} added.`);
  };

  const handleStatusChange = (nextStatus: 'Needs review' | 'Approved' | 'Archived' | 'Bin', okMsg: string, redirect?: string) => {
    const res = setDocStatus(doc.id, nextStatus, user);
    if (!res.ok) {
      flash(res.error ?? 'Action blocked.', 'err');
      return;
    }
    if (redirect) {
      navigate(redirect);
      return;
    }
    flash(okMsg);
  };

  const handleApprove = () => {
    approveDoc(doc.id, user);
    flash('Approved in the system.');
  };

  const handleReturnSubmit = () => {
    if (!returnComment.trim()) return;
    returnDoc(doc.id, user, returnComment.trim());
    setReturnComment('');
    setReturnOpen(false);
    flash('Returned for edits.');
  };

  const handleToggleHold = () => {
    const nextHold = !doc.legalHold;
    toggleLegalHold(doc.id, nextHold, holdReason, user);
    setHoldReason('');
    setHoldOpen(false);
    flash(nextHold ? 'Legal hold placed.' : 'Legal hold lifted.');
  };

  const handlePermanentDelete = () => {
    if (deleteConfirmText.trim() !== doc.title.trim()) return;
    const res = permanentlyDeleteDoc(doc.id);
    if (!res.ok) {
      flash(res.error ?? 'Could not delete file.', 'err');
      setDeleteOpen(false);
      return;
    }
    navigate('/admin/documents?view=bin');
  };

  return (
    <div className="space-y-6">
      {/* Header card */}
      <ACard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <FileTypeBadge type={doc.fileType} size="lg" />
            <div className="min-w-0">
              <Link to="/admin/documents" className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2B4373] hover:underline">
                <ArrowLeft className="h-3.5 w-3.5" />
                Documents
              </Link>
              <h2 className="mt-1 text-[22px] font-bold text-[#1B2A4E]">{doc.title}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <LevelBadge level={doc.accessLevel} />
                <DocStatusTag status={doc.status} />
                <ScanBadge status={doc.scanStatus} />
                {doc.legalHold && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FCECEB] px-2.5 py-0.5 text-[11px] font-bold text-[#8E241E]">
                    <Lock className="h-3 w-3" />
                    Legal hold
                  </span>
                )}
                <span className="text-[12px] font-semibold text-[#5C636B] tabular-nums">
                  v{doc.version} · {formatFileSize(doc.sizeBytes)}
                </span>
              </div>
            </div>
          </div>

          {/* Actions (D5–D9) */}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={blocked} onClick={() => flash('Opened in preview.')} className={adminDarkBtn}>
              <ExternalLink className="h-4 w-4" />
              Open
            </button>
            <button type="button" disabled={blocked} onClick={handleDownload} className={adminPrimaryBtn}>
              <Download className="h-4 w-4" />
              Download
            </button>
            {canEdit && (
              <>
                <button type="button" onClick={() => setVersionOpen(true)} className={adminGhostBtn}>
                  <FilePlus2 className="h-4 w-4" />
                  New version
                </button>
                <button type="button" onClick={() => setShareOpen(true)} className={adminGhostBtn}>
                  <Share2 className="h-4 w-4" />
                  Share
                </button>
                <button type="button" onClick={() => { setMoveTarget(doc.scope === 'branch' && doc.branchId ? doc.branchId : doc.scope); setMoveOpen(true); }} className={adminGhostBtn}>
                  <FolderInput className="h-4 w-4" />
                  Move
                </button>
                {doc.status === 'Needs review' ? (
                  <>
                    <button type="button" onClick={handleApprove} className={adminPrimaryBtn}>
                      <CheckCircle2 className="h-4 w-4" />
                      Approve in the system
                    </button>
                    <button type="button" onClick={() => setReturnOpen(true)} className={adminGhostBtn}>
                      <Undo2 className="h-4 w-4" />
                      Return
                    </button>
                  </>
                ) : doc.status !== 'Bin' && (
                  <button type="button" onClick={() => handleStatusChange('Needs review', 'Approval requested.')} className={adminGhostBtn}>
                    <Send className="h-4 w-4" />
                    Request approval
                  </button>
                )}
                {doc.status === 'Archived' || doc.status === 'Bin' ? (
                  <>
                    <button type="button" onClick={() => handleStatusChange('Approved', 'File restored.')} className={adminGhostBtn}>
                      <RotateCcw className="h-4 w-4" />
                      Restore
                    </button>
                    {doc.status === 'Bin' && (
                      <button
                        type="button"
                        disabled={Boolean(doc.legalHold)}
                        onClick={() => { setDeleteConfirmText(''); setDeleteOpen(true); }}
                        className={adminGhostBtn}
                      >
                        <Trash2 className="h-4 w-4 text-[#B42318]" />
                        Delete permanently
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => handleStatusChange('Archived', 'Archived.')} className={adminGhostBtn}>
                      <Archive className="h-4 w-4" />
                      Archive
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange('Bin', 'Moved to Bin.', '/admin/documents?view=bin')}
                      className={adminGhostBtn}
                      aria-label="Move to bin"
                    >
                      <Trash2 className="h-4 w-4 text-[#B42318]" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        {notice && (
          <p
            className={`mt-4 text-[12.5px] font-bold ${notice.tone === 'err' ? 'text-[#8E241E]' : 'text-[#1F6B4A]'}`}
            role="status"
          >
            {notice.msg}
          </p>
        )}
      </ACard>

      {/* Main split: Preview + Side panel */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Preview without downloading */}
        <ACard title="Preview">
          {blocked ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <ShieldAlert className="h-9 w-9 text-[#8E241E]" />
              <p className="text-[15px] font-bold text-[#8E241E]">
                {doc.scanStatus === 'Blocked' ? 'Blocked by virus check' : 'Scanning file'}
              </p>
              <p className="text-[13px] text-[#5C636B]">{doc.scanNote ?? 'Wait until the scan completes.'}</p>
            </div>
          ) : (
            <div className="relative min-h-[420px] overflow-hidden rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] p-8">
              {/* Diagonal watermark for Confidential and Restricted previews (D5) */}
              {watermarked && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-20 overflow-hidden select-none"
                >
                  {[0, 1, 2].map((row) => (
                    <span
                      key={row}
                      className="-rotate-24 whitespace-nowrap text-[16px] font-bold tracking-widest text-[#1B2A4E]/15 uppercase"
                    >
                      {wm}
                    </span>
                  ))}
                </div>
              )}

              {doc.localPreviewUrl ? (
                <img
                  src={doc.localPreviewUrl}
                  alt={doc.title}
                  className="mx-auto max-h-[460px] rounded-[8px] object-contain"
                />
              ) : (
                <div className="relative z-0 mx-auto max-w-[540px] space-y-5 rounded-[8px] border border-[#DDE0E6] bg-white p-8">
                  <div className="flex items-center justify-between border-b border-[#DDE0E6] pb-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C636B]">
                        Gracefields Chapel International
                      </p>
                      <h3 className="mt-1 text-[18px] font-bold text-[#1B2A4E]">{doc.title}</h3>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#5C636B]">v{doc.version}</span>
                  </div>
                  <p className="text-[14px] leading-relaxed text-[#363F48]">{doc.bodyText}</p>
                  <div className="space-y-2.5 pt-2">
                    <div className="h-2.5 w-full rounded bg-[#EEF1F6]" />
                    <div className="h-2.5 w-11/12 rounded bg-[#EEF1F6]" />
                    <div className="h-2.5 w-10/12 rounded bg-[#EEF1F6]" />
                    <div className="h-2.5 w-9/12 rounded bg-[#EEF1F6]" />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DDE0E6] pt-4 text-[11.5px] text-[#5C636B]">
                    <span>{formatVaultScope(doc.scope, doc.branchId)}</span>
                    <span className="tabular-nums">{doc.documentDate}</span>
                  </div>
                  {doc.sample && (
                    <p className="text-[11px] font-semibold text-[#8A919A]">Sample data preview</p>
                  )}
                </div>
              )}
            </div>
          )}
        </ACard>

        {/* Side panel: details, access, versions, links, activity */}
        <ACard>
          <div className="mb-5 flex flex-wrap gap-1 rounded-[10px] bg-[#F4F6FA] p-1" role="tablist" aria-label="Document info">
            {(['details', 'access', 'versions', 'links', 'activity'] as SideTab[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={sideTab === t}
                onClick={() => setSideTab(t)}
                className={`h-8 flex-1 whitespace-nowrap rounded-[7px] px-2.5 text-[12px] font-bold capitalize transition-colors ${
                  sideTab === t ? 'bg-white text-[#1B2A4E]' : 'text-[#5C636B] hover:text-[#1B2A4E]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {sideTab === 'details' && (
            <div className="space-y-5 text-[13px]">
              <dl className="grid grid-cols-[120px_1fr] gap-y-3 gap-x-3">
                <dt className="font-semibold text-[#5C636B]">File name</dt>
                <dd className="break-all font-mono text-[12px] font-semibold text-[#1B2A4E]">{doc.fileName}</dd>
                <dt className="font-semibold text-[#5C636B]">Category</dt>
                <dd className="font-semibold text-[#1B2A4E]">{cat.label}</dd>
                <dt className="font-semibold text-[#5C636B]">Branch</dt>
                <dd className="font-semibold text-[#1B2A4E]">{formatVaultScope(doc.scope, doc.branchId)}</dd>
                <dt className="font-semibold text-[#5C636B]">Owner</dt>
                <dd className="font-semibold text-[#1B2A4E]">{doc.ownerName}</dd>
                <dt className="font-semibold text-[#5C636B]">Document date</dt>
                <dd className="tabular-nums text-[#1B2A4E]">{doc.documentDate}</dd>
                <dt className="font-semibold text-[#5C636B]">Expiry</dt>
                <dd className="tabular-nums text-[#1B2A4E]">
                  {doc.expiryDate ? `${doc.expiryDate}${expiryDays !== null ? ` (${expiryDays < 0 ? `${Math.abs(expiryDays)}d overdue` : `${expiryDays}d left`})` : ''}` : 'None'}
                </dd>
                <dt className="font-semibold text-[#5C636B]">Retention</dt>
                <dd className="text-[#1B2A4E]">
                  {cat.retentionRule}
                  {cat.toConfirm && (
                    <span className="ml-2 rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[10.5px] font-bold text-[#2B4373]">
                      To confirm
                    </span>
                  )}
                </dd>
                <dt className="font-semibold text-[#5C636B]">Fingerprint</dt>
                <dd className="font-mono text-[11.5px] text-[#5C636B]">{doc.fingerprint}</dd>
                <dt className="font-semibold text-[#5C636B]">Tags</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {doc.tags.length ? doc.tags.map((t) => (
                    <span key={t} className="rounded-full bg-[#F4F6FA] px-2 py-0.5 text-[11px] font-semibold text-[#363F48]">{t}</span>
                  )) : 'None'}
                </dd>
              </dl>

              {/* D9: Legal hold */}
              <div className="border-t border-[#DDE0E6] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#2B4373]" />
                    <h3 className="text-[13px] font-bold text-[#1B2A4E]">Legal hold</h3>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => { setHoldReason(doc.legalHoldReason ?? ''); setHoldOpen(true); }}
                      className="text-[12px] font-bold text-[#2B4373] hover:underline"
                    >
                      {doc.legalHold ? 'Lift hold' : 'Place hold'}
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#5C636B]">
                  {doc.legalHold
                    ? `Active — ${doc.legalHoldReason ?? 'Held for review'}. Archive and delete blocked.`
                    : 'Not held. Standard retention rules apply.'}
                </p>
              </div>

              {/* D7: Approval chain & trail */}
              <div className="border-t border-[#DDE0E6] pt-4">
                <h3 className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Approval workflow</h3>
                {approvalChain && (
                  <ol className="space-y-1.5 text-[12px] text-[#363F48]">
                    {approvalChain.steps.map((s, idx) => {
                      const holders = holdersOf(settingsState, s.position, doc.branchId);
                      return (
                        <li key={s.id} className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1B2A4E]">
                            {idx + 1}. {positionLabel(s.position, approvalChain)}
                          </span>
                          <span className="text-[#5C636B]">{holders.length ? holders[0] : `${s.limitHours}h limit`}</span>
                        </li>
                      );
                    })}
                  </ol>
                )}
                {doc.approvalTrail && doc.approvalTrail.length > 0 && (
                  <ul className="mt-3 space-y-2 border-t border-[#DDE0E6] pt-3">
                    {doc.approvalTrail.map((a) => (
                      <li key={a.id} className="text-[12px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-bold ${a.decision === 'Returned' ? 'text-[#8E241E]' : 'text-[#1F6B4A]'}`}>
                            {a.decision}
                          </span>
                          <span className="tabular-nums text-[#8A919A]">{a.at.slice(0, 10)}</span>
                        </div>
                        <p className="text-[#5C636B]">
                          {a.byName} ({a.roleLabel}){a.comment ? ` · ${a.comment}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Paper original (D4) */}
              <div className="border-t border-[#DDE0E6] pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[13px] font-bold text-[#1B2A4E]">Paper original</h3>
                  {canEdit && !paperEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaperForm(doc.paperOriginal ?? { building: '', room: '', cabinet: '', folder: '', custodian: user.name });
                        setPaperEdit(true);
                      }}
                      className="text-[12px] font-bold text-[#2B4373] hover:underline"
                    >
                      {doc.paperOriginal ? 'Edit' : 'Add location'}
                    </button>
                  )}
                </div>
                {paperEdit ? (
                  <div className="space-y-2.5">
                    <input value={paperForm.building} onChange={(e) => setPaperForm({ ...paperForm, building: e.target.value })} placeholder="Building" className={adminInputCls} />
                    <input value={paperForm.room} onChange={(e) => setPaperForm({ ...paperForm, room: e.target.value })} placeholder="Room" className={adminInputCls} />
                    <input value={paperForm.cabinet} onChange={(e) => setPaperForm({ ...paperForm, cabinet: e.target.value })} placeholder="Cabinet" className={adminInputCls} />
                    <input value={paperForm.folder} onChange={(e) => setPaperForm({ ...paperForm, folder: e.target.value })} placeholder="Folder" className={adminInputCls} />
                    <input value={paperForm.custodian} onChange={(e) => setPaperForm({ ...paperForm, custodian: e.target.value })} placeholder="Who has it now" className={adminInputCls} />
                    <div className="flex justify-end gap-2 pt-1">
                      <button type="button" onClick={() => setPaperEdit(false)} className={adminGhostBtn}>Cancel</button>
                      <button
                        type="button"
                        onClick={() => {
                          updatePaperOriginal(doc.id, paperForm, user);
                          setPaperEdit(false);
                          flash('Paper location saved.');
                        }}
                        className={adminPrimaryBtn}
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : doc.paperOriginal ? (
                  <dl className="grid grid-cols-[100px_1fr] gap-y-2 text-[12.5px]">
                    <dt className="text-[#5C636B]">Building</dt><dd className="font-semibold text-[#1B2A4E]">{doc.paperOriginal.building}</dd>
                    <dt className="text-[#5C636B]">Room</dt><dd className="font-semibold text-[#1B2A4E]">{doc.paperOriginal.room}</dd>
                    <dt className="text-[#5C636B]">Cabinet</dt><dd className="font-semibold text-[#1B2A4E]">{doc.paperOriginal.cabinet}</dd>
                    <dt className="text-[#5C636B]">Folder</dt><dd className="font-semibold text-[#1B2A4E]">{doc.paperOriginal.folder}</dd>
                    <dt className="text-[#5C636B]">Held by</dt><dd className="font-semibold text-[#1B2A4E]">{doc.paperOriginal.custodian}</dd>
                  </dl>
                ) : (
                  <p className="text-[12.5px] text-[#5C636B]">No paper original recorded.</p>
                )}
              </div>
            </div>
          )}

          {sideTab === 'access' && (
            <div className="space-y-4 text-[13px]">
              <div className="flex items-center justify-between">
                <LevelBadge level={doc.accessLevel} />
                <span className="text-[12px] text-[#5C636B]">{formatVaultScope(doc.scope, doc.branchId)}</span>
              </div>
              <p className="text-[#5C636B]">{ACCESS_LEVEL_INFO[doc.accessLevel].help}</p>
              {doc.allowedRoles && doc.allowedRoles.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[12px] font-bold text-[#1B2A4E]">Allowed roles</p>
                  <div className="flex flex-wrap gap-1.5">
                    {doc.allowedRoles.map((r) => (
                      <span key={r} className="rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1B2A4E]">{r}</span>
                    ))}
                  </div>
                </div>
              )}
              {(doc.allowedUserIds?.length || doc.sharedWithUserIds?.length) ? (
                <div>
                  <p className="mb-1.5 text-[12px] font-bold text-[#1B2A4E]">Named people</p>
                  <ul className="space-y-1.5">
                    {[...new Set([...(doc.allowedUserIds ?? []), ...(doc.sharedWithUserIds ?? [])])].map((id) => {
                      const u = DEMO_USERS.find((x) => x.id === id);
                      return (
                        <li key={id} className="text-[#363F48]">{u ? `${u.name} · ${u.title}` : id}</li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              <p className="border-t border-[#DDE0E6] pt-3 text-[12px] text-[#5C636B]">
                Watermarked preview: {watermarked ? 'On' : 'Off'}
              </p>
            </div>
          )}

          {sideTab === 'versions' && (
            <ul className="divide-y divide-[#DDE0E6] text-[13px]">
              {doc.versions.map((v) => {
                const isCurrent = v.version === doc.version;
                return (
                  <li key={v.version} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#1B2A4E] tabular-nums">Version v{v.version}</span>
                        {isCurrent && (
                          <span className="rounded-full bg-[#EEF5E1] px-2 py-0.5 text-[10.5px] font-bold text-[#2D4705]">
                            Current
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] text-[#5C636B] tabular-nums">{v.uploadedAt.slice(0, 10)}</span>
                    </div>
                    <p className="mt-0.5 break-all font-mono text-[11.5px] text-[#5C636B]">{v.fileName}</p>
                    <p className="mt-1 text-[12px] text-[#363F48]">
                      {v.note} · {v.uploadedBy} · {formatFileSize(v.sizeBytes)}
                    </p>
                    {!isCurrent && (
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setCompareVersion(v)}
                          className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2B4373] hover:underline"
                        >
                          <GitCompare className="h-3.5 w-3.5" />
                          Compare
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              restoreVersion(doc.id, v.version, user);
                              flash(`Restored v${v.version} as v${doc.version + 1}.`);
                            }}
                            className="inline-flex items-center gap-1 text-[12px] font-bold text-[#1B2A4E] hover:underline"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restore as new version
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {sideTab === 'links' && (
            <div className="space-y-5 text-[13px]">
              {doc.links.length > 0 && (
                <div>
                  <p className="mb-2 text-[12px] font-bold text-[#1B2A4E]">Linked records</p>
                  <ul className="space-y-2">
                    {doc.links.map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-2 border-b border-[#DDE0E6] pb-2">
                        <span className="font-semibold text-[#1B2A4E]">{l.label}</span>
                        {l.path && (
                          <Link to={l.path} className="text-[12px] font-bold text-[#2B4373] hover:underline">
                            Open
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="mb-2 text-[12px] font-bold text-[#1B2A4E]">Expiring view links</p>
                {canEdit && (
                  <div className="mb-4 space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={linkLabel}
                        onChange={(e) => setLinkLabel(e.target.value)}
                        placeholder="Who is this link for?"
                        className={`${adminInputCls} min-w-[160px] flex-1`}
                      />
                      <select value={linkDays} onChange={(e) => setLinkDays(Number(e.target.value))} aria-label="Expiry days" className={`${adminInputCls} w-[92px]`}>
                        <option value={1}>1 day</option>
                        <option value={7}>7 days</option>
                        <option value={30}>30 days</option>
                      </select>
                      <button type="button" onClick={handleCreateLink} className={adminDarkBtn}>
                        <Link2 className="h-4 w-4" />
                        Create
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-4 text-[12px] font-semibold text-[#363F48]">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={linkRequireCode}
                          onChange={(e) => setLinkRequireCode(e.target.checked)}
                          className="h-4 w-4 accent-[#1B2A4E]"
                        />
                        Require access code
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={linkAllowDownload}
                          onChange={(e) => setLinkAllowDownload(e.target.checked)}
                          className="h-4 w-4 accent-[#1B2A4E]"
                        />
                        Allow download
                      </label>
                    </div>
                  </div>
                )}

                {docLinks.length === 0 ? (
                  <p className="text-[12.5px] text-[#5C636B]">No active view links.</p>
                ) : (
                  <ul className="divide-y divide-[#DDE0E6]">
                    {docLinks.map((l) => (
                      <li key={l.id} className="py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#1B2A4E]">{l.recipientLabel}</span>
                            {l.requireCode && (
                              <span className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[10.5px] font-bold text-[#1B2A4E]">
                                Code required
                              </span>
                            )}
                            <span className="rounded-full bg-[#F4F6FA] px-2 py-0.5 text-[10.5px] font-semibold text-[#5C636B]">
                              {l.allowDownload ? 'Download on' : 'View only'}
                            </span>
                          </div>
                          {l.revokedAt ? (
                            <span className="text-[11px] font-bold text-[#8E241E]">Cancelled</span>
                          ) : (
                            <span className="text-[11px] font-semibold text-[#5C636B] tabular-nums">
                              Expires {l.expiresAt.slice(0, 10)}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-[#5C636B]">{l.token}</span>
                          {!l.revokedAt && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(`https://gracefields.app/vault/${l.token}`).catch(() => {});
                                  setCopiedId(l.id);
                                  window.setTimeout(() => setCopiedId(null), 1500);
                                }}
                                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2B4373] hover:underline"
                              >
                                {copiedId === l.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                {copiedId === l.id ? 'Copied' : 'Copy'}
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => revokeViewLink(l.id, user)}
                                  className="text-[12px] font-bold text-[#B42318] hover:underline"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {sideTab === 'activity' && (
            <ul className="divide-y divide-[#DDE0E6] text-[12.5px]">
              {doc.activity.map((a) => (
                <li key={a.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1B2A4E]">{a.action}</span>
                    <span className="tabular-nums text-[#8A919A]">{a.at.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="mt-0.5 text-[#5C636B]">
                    {a.userName}{a.detail ? ` · ${a.detail}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </ACard>
      </div>

      {/* Share modal */}
      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="Share document" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Person</span>
            <select value={shareUserId} onChange={(e) => setShareUserId(e.target.value)} className={adminInputCls}>
              {DEMO_USERS.map((u) => (
                <option key={u.id} value={u.id}>{u.name} · {u.title}</option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShareOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" onClick={handleShare} className={adminPrimaryBtn}>Share</button>
          </div>
        </div>
      </Modal>

      {/* Move modal */}
      <Modal open={moveOpen} onClose={() => setMoveOpen(false)} title="Move file" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Scope</span>
            <select value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)} className={adminInputCls}>
              <option value="church">Church wide</option>
              {branchChoices.map((b) => (
                <option key={b} value={b}>{b === 'hq' ? HQ.name : getBranch(b).name}</option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMoveOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" onClick={handleMove} className={adminPrimaryBtn}>Move</button>
          </div>
        </div>
      </Modal>

      {/* New version modal */}
      <Modal open={versionOpen} onClose={() => setVersionOpen(false)} title="Upload new version" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">File name</span>
            <input value={versionFileName} onChange={(e) => setVersionFileName(e.target.value)} placeholder={doc.fileName} className={adminInputCls} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Change note</span>
            <input value={versionNote} onChange={(e) => setVersionNote(e.target.value)} placeholder="What changed?" className={adminInputCls} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVersionOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" onClick={handleNewVersion} className={adminPrimaryBtn}>Save v{doc.version + 1}</button>
          </div>
        </div>
      </Modal>

      {/* D6: Compare versions modal */}
      <Modal open={Boolean(compareVersion)} onClose={() => setCompareVersion(null)} title={compareVersion ? `Compare v${compareVersion.version} and v${doc.version}` : 'Compare versions'} size="md">
        {compareVersion && currentVersionObj && (
          <div className="space-y-4 text-[13px]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2 pr-3">Field</th>
                    <th className="py-2 pr-3">v{compareVersion.version}</th>
                    <th className="py-2">Current (v{currentVersionObj.version})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {[
                    { label: 'File name', old: compareVersion.fileName, cur: currentVersionObj.fileName, mono: true },
                    { label: 'Size', old: formatFileSize(compareVersion.sizeBytes), cur: formatFileSize(currentVersionObj.sizeBytes) },
                    { label: 'Date', old: compareVersion.uploadedAt.slice(0, 10), cur: currentVersionObj.uploadedAt.slice(0, 10) },
                    { label: 'Uploaded by', old: compareVersion.uploadedBy, cur: currentVersionObj.uploadedBy },
                    { label: 'Fingerprint', old: compareVersion.fingerprint, cur: currentVersionObj.fingerprint, mono: true },
                    { label: 'Note', old: compareVersion.note, cur: currentVersionObj.note },
                  ].map((row) => (
                    <tr key={row.label} className={row.old !== row.cur ? 'bg-[#FFF9ED]' : ''}>
                      <td className="py-2.5 pr-3 font-semibold text-[#5C636B]">{row.label}</td>
                      <td className={`py-2.5 pr-3 text-[#363F48] ${row.mono ? 'break-all font-mono text-[11.5px]' : ''}`}>{row.old}</td>
                      <td className={`py-2.5 font-semibold text-[#1B2A4E] ${row.mono ? 'break-all font-mono text-[11.5px]' : ''}`}>{row.cur}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCompareVersion(null)} className={adminGhostBtn}>Close</button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    restoreVersion(doc.id, compareVersion.version, user);
                    setCompareVersion(null);
                    flash(`Restored v${compareVersion.version} as v${doc.version + 1}.`);
                  }}
                  className={adminPrimaryBtn}
                >
                  Restore v{compareVersion.version} as new version
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* D7: Return with comment modal */}
      <Modal open={returnOpen} onClose={() => setReturnOpen(false)} title="Return document" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Reason for returning</span>
            <textarea
              rows={3}
              value={returnComment}
              onChange={(e) => setReturnComment(e.target.value)}
              placeholder="Explain what needs updating"
              className={`${adminInputCls} h-auto py-2.5`}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" disabled={!returnComment.trim()} onClick={handleReturnSubmit} className={adminDarkBtn}>
              Return
            </button>
          </div>
        </div>
      </Modal>

      {/* D9: Legal hold modal */}
      <Modal open={holdOpen} onClose={() => setHoldOpen(false)} title={doc.legalHold ? 'Lift legal hold' : 'Place legal hold'} size="sm">
        <div className="space-y-4">
          {!doc.legalHold ? (
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Reason</span>
              <input
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                placeholder="Audit, dispute, or regulatory review"
                className={adminInputCls}
              />
            </label>
          ) : (
            <p className="text-[13px] text-[#5C636B]">
              Lifting the hold allows normal archive and retention actions again.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setHoldOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" onClick={handleToggleHold} className={adminPrimaryBtn}>
              {doc.legalHold ? 'Lift hold' : 'Place hold'}
            </button>
          </div>
        </div>
      </Modal>

      {/* D9: Permanent delete confirmation */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete permanently" size="sm">
        <div className="space-y-4">
          <p className="text-[13px] text-[#5C636B]">
            This removes the file forever. Type <strong className="text-[#1B2A4E]">{doc.title}</strong> to confirm.
          </p>
          <input
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder={doc.title}
            className={adminInputCls}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={deleteConfirmText.trim() !== doc.title.trim()}
              onClick={handlePermanentDelete}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#B42318] px-4 text-[13px] font-bold text-white disabled:opacity-40"
            >
              Delete forever
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
