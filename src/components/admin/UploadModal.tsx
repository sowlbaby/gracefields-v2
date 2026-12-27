import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, ChevronDown, FileUp, ShieldAlert, UploadCloud, X } from 'lucide-react';
import { Modal } from '../ui';
import {
  ACCEPT_ATTRIBUTE,
  ACCESS_LEVEL_INFO,
  CATEGORY_MAP,
  VAULT_CATEGORIES,
} from '../../admin/categories';
import {
  buildAutoFileName,
  checkCareIsolation,
  findPossibleDuplicates,
  formatFileSize,
  runVirusScan,
  syncFingerprint,
  validateFileUpload,
} from '../../admin/fileService';
import { isChurchWideUser, reachableVaultBranches } from '../../admin/access';
import { AccessLevel, DocCategoryId, VaultDocument, VaultScopeKind } from '../../admin/types';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId, DemoUser } from '../../settings/types';
import { adminDarkBtn, adminGhostBtn, adminInputCls, adminPrimaryBtn } from './adminUi';

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  user: DemoUser;
  visibleExisting: VaultDocument[];
  onUploaded: (doc: VaultDocument) => void;
  uploadDoc: (
    input: {
      title: string;
      originalFileName: string;
      mimeType: string;
      sizeBytes: number;
      category: DocCategoryId;
      scope: VaultScopeKind;
      branchId?: BranchId;
      accessLevel: AccessLevel;
      documentDate: string;
      expiryDate?: string;
      tags: string[];
      bodyText: string;
      linkedRecord?: string;
      paperOriginal?: {
        building: string;
        room: string;
        cabinet: string;
        folder: string;
        custodian: string;
      };
      localPreviewUrl?: string;
      ownerId: string;
      ownerName: string;
    },
    actor: DemoUser,
  ) => VaultDocument;
}

export function UploadModal({
  open,
  onClose,
  user,
  visibleExisting,
  onUploaded,
  uploadDoc,
}: UploadModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const churchWide = isChurchWideUser(user);
  const branches = useMemo(() => reachableVaultBranches(user), [user]);
  const defaultBranch: 'church' | 'hq' | BranchId = churchWide
    ? 'church'
    : branches[0] ?? 'ahodwo';

  const [fileMeta, setFileMeta] = useState<{
    name: string;
    size: number;
    type: string;
    ext: string;
    previewUrl?: string;
  } | null>(null);
  const [scanPages, setScanPages] = useState<string[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocCategoryId>('meetings');
  const [branchChoice, setBranchChoice] = useState<string>(defaultBranch);
  const [level, setLevel] = useState<AccessLevel>(CATEGORY_MAP.meetings.defaultLevel);
  const [documentDate, setDocumentDate] = useState('2026-12-24');
  const [moreOpen, setMoreOpen] = useState(false);
  const [tagsText, setTagsText] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [linkedRecord, setLinkedRecord] = useState('');
  const [building, setBuilding] = useState('');
  const [room, setRoom] = useState('');
  const [cabinet, setCabinet] = useState('');
  const [folder, setFolder] = useState('');
  const [custodian, setCustodian] = useState(user.name);
  const [scanning, setScanning] = useState(false);

  const scope: VaultScopeKind =
    branchChoice === 'church' ? 'church' : branchChoice === 'hq' ? 'hq' : 'branch';
  const branchId: BranchId | undefined = scope === 'branch' ? (branchChoice as BranchId) : undefined;

  const autoFileName = useMemo(
    () =>
      buildAutoFileName({
        documentDate,
        category,
        title: title || fileMeta?.name.replace(/\.[^.]+$/, '') || 'Document',
        scope,
        branchId,
        version: 1,
        ext: fileMeta?.ext ?? 'pdf',
      }),
    [documentDate, category, title, scope, branchId, fileMeta],
  );

  const careCheck = useMemo(
    () => checkCareIsolation(`${title} ${fileMeta?.name ?? ''} ${tagsText}`),
    [title, fileMeta, tagsText],
  );

  const duplicates = useMemo(() => {
    if (!title.trim() && !fileMeta) return [];
    const fp = fileMeta
      ? syncFingerprint(`${title}|${fileMeta.name}|${fileMeta.size}|${documentDate}`)
      : undefined;
    return findPossibleDuplicates(visibleExisting, {
      title,
      category,
      fingerprint: fp,
      branchId,
    });
  }, [visibleExisting, title, category, fileMeta, documentDate, branchId]);

  const virusPreview = useMemo(
    () => (fileMeta ? runVirusScan(fileMeta.name) : null),
    [fileMeta],
  );

  const reset = () => {
    setFileMeta(null);
    setScanPages([]);
    setFileError('');
    setTitle('');
    setCategory('meetings');
    setBranchChoice(defaultBranch);
    setLevel(CATEGORY_MAP.meetings.defaultLevel);
    setDocumentDate('2026-12-24');
    setMoreOpen(false);
    setTagsText('');
    setExpiryDate('');
    setLinkedRecord('');
    setBuilding('');
    setRoom('');
    setCabinet('');
    setFolder('');
    setCustodian(user.name);
    setScanning(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const acceptFile = (file: File | undefined) => {
    if (!file) return;
    const res = validateFileUpload(file);
    if (!res.ok) {
      setFileError(res.error ?? 'Invalid file.');
      return;
    }
    setFileError('');
    const previewUrl =
      file.type.startsWith('image/') && file.size < 2 * 1024 * 1024
        ? URL.createObjectURL(file)
        : undefined;
    setFileMeta({
      name: file.name,
      size: file.size,
      type: res.mimeType ?? file.type,
      ext: res.ext ?? 'pdf',
      previewUrl,
    });
    if (!title.trim()) {
      setTitle(
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim(),
      );
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const addScannedPage = () => {
    const next = [...scanPages, `Page ${scanPages.length + 1}`];
    setScanPages(next);
    setFileError('');
    setFileMeta({
      name: `scan_${documentDate}_${next.length}pages.pdf`,
      size: next.length * 185 * 1024,
      type: 'application/pdf',
      ext: 'pdf',
    });
  };

  const handleCategoryChange = (next: DocCategoryId) => {
    setCategory(next);
    setLevel(CATEGORY_MAP[next].defaultLevel);
  };

  const submit = () => {
    if (!fileMeta || !title.trim() || careCheck.blocked || virusPreview?.status === 'Blocked') return;
    setScanning(true);
    window.setTimeout(() => {
      const created = uploadDoc(
        {
          title: title.trim(),
          originalFileName: fileMeta.name,
          mimeType: fileMeta.type,
          sizeBytes: fileMeta.size,
          category,
          scope,
          branchId,
          accessLevel: level,
          documentDate,
          expiryDate: expiryDate || undefined,
          tags: tagsText
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
          bodyText: `${title.trim()} (${CATEGORY_MAP[category].label})`,
          linkedRecord: linkedRecord.trim() || undefined,
          paperOriginal: building.trim()
            ? {
                building: building.trim(),
                room: room.trim() || 'Main Office',
                cabinet: cabinet.trim() || 'Cabinet A',
                folder: folder.trim() || 'General',
                custodian: custodian.trim() || user.name,
              }
            : undefined,
          localPreviewUrl: fileMeta.previewUrl,
          ownerId: user.id,
          ownerName: user.name,
        },
        user,
      );
      setScanning(false);
      reset();
      onUploaded(created);
    }, 320);
  };

  return (
    <Modal open={open} onClose={handleClose} title="Upload document" size="lg">
      <div className="space-y-5">
        {/* Drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center gap-3 rounded-[16px] border border-dashed p-6 text-center transition-colors ${
            dragActive ? 'border-[#A6CE39] bg-[#F1F8E0]' : 'border-[#C3CCD9] bg-[#F7F8FB]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              acceptFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {fileMeta ? (
            <div className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#DDE0E6] bg-white px-4 py-3 text-left">
              <div className="flex min-w-0 items-center gap-3">
                <FileUp className="h-5 w-5 shrink-0 text-[#2B4373]" />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{fileMeta.name}</p>
                  <p className="text-[12px] text-[#5C636B] tabular-nums">
                    {formatFileSize(fileMeta.size)}
                    {scanPages.length > 0 ? ` · ${scanPages.length} scanned ${scanPages.length === 1 ? 'page' : 'pages'} merged` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFileMeta(null);
                  setScanPages([]);
                }}
                aria-label="Remove file"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#5C636B] hover:bg-[#F4F6FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <UploadCloud className="h-7 w-7 text-[#2B4373]" />
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button type="button" onClick={() => inputRef.current?.click()} className={adminDarkBtn}>
                  Choose file
                </button>
                <button type="button" onClick={addScannedPage} className={adminGhostBtn}>
                  <Camera className="h-4 w-4" />
                  Scan pages
                </button>
              </div>
              <p className="text-[12px] text-[#5C636B]">PDF, Word, Excel, PowerPoint or images · max 25 MB</p>
            </>
          )}
          {scanPages.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {scanPages.map((p) => (
                <span key={p} className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
                  {p}
                </span>
              ))}
              <button type="button" onClick={addScannedPage} className="text-[12px] font-bold text-[#2B4373] hover:underline">
                + Add page
              </button>
            </div>
          )}
        </div>

        {fileError && (
          <p className="text-[12.5px] font-semibold text-[#B42318]" role="alert">
            {fileError}
          </p>
        )}

        {/* Care isolation gate */}
        {careCheck.blocked && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-[#E8B8B5] bg-[#FCECEB] p-3 text-[12.5px] font-semibold text-[#8E241E]" role="alert">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{careCheck.reason}</span>
          </div>
        )}

        {/* Virus gate warning */}
        {virusPreview?.status === 'Blocked' && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-[#E8B8B5] bg-[#FCECEB] p-3 text-[12.5px] font-semibold text-[#8E241E]" role="alert">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{virusPreview.note}</span>
          </div>
        )}

        {/* Duplicate warning */}
        {duplicates.length > 0 && !careCheck.blocked && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-[#EBD0A2] bg-[#FFF4E0] p-3 text-[12.5px] text-[#7D4B0A]" role="status">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Possible duplicate: <strong>{duplicates[0].title}</strong> ({duplicates[0].fileName})
            </span>
          </div>
        )}

        {/* Main fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Leadership meeting minutes"
              className={adminInputCls}
            />
          </label>

          <label>
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Category</span>
            <select
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value as DocCategoryId)}
              className={adminInputCls}
            >
              {VAULT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
            <select
              value={branchChoice}
              onChange={(e) => setBranchChoice(e.target.value)}
              className={adminInputCls}
            >
              {churchWide && <option value="church">Church wide</option>}
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b === 'hq' ? HQ.name : getBranch(b).name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Access level</span>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as AccessLevel)}
              className={adminInputCls}
            >
              {(Object.keys(ACCESS_LEVEL_INFO) as AccessLevel[]).map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Document date</span>
            <input
              type="date"
              value={documentDate}
              onChange={(e) => setDocumentDate(e.target.value)}
              className={adminInputCls}
            />
          </label>
        </div>

        {/* Auto-name preview */}
        <p className="flex flex-wrap items-center gap-2 text-[12px] text-[#5C636B]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6B4A]" />
          <span>Saved as</span>
          <span className="font-mono font-semibold text-[#1B2A4E]">{autoFileName}</span>
        </p>

        {/* More details (collapsible) */}
        <div className="border-t border-[#DDE0E6] pt-4">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#2B4373] hover:underline"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            More details
          </button>
          {moreOpen && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Tags</span>
                <input
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="minutes, board, 2026"
                  className={adminInputCls}
                />
              </label>
              <label>
                <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Expiry date</span>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className={adminInputCls}
                />
              </label>
              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Linked record</span>
                <input
                  value={linkedRecord}
                  onChange={(e) => setLinkedRecord(e.target.value)}
                  placeholder="e.g. RQ-0142 or MTG-2026-48"
                  className={adminInputCls}
                />
              </label>

              <p className="text-[12.5px] font-bold text-[#1B2A4E] sm:col-span-2">Paper original</p>
              <input value={building} onChange={(e) => setBuilding(e.target.value)} placeholder="Building" className={adminInputCls} />
              <input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Room" className={adminInputCls} />
              <input value={cabinet} onChange={(e) => setCabinet(e.target.value)} placeholder="Cabinet" className={adminInputCls} />
              <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="Folder" className={adminInputCls} />
              <input value={custodian} onChange={(e) => setCustodian(e.target.value)} placeholder="Who has it now" className={`${adminInputCls} sm:col-span-2`} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#DDE0E6] pt-4">
          <button type="button" onClick={handleClose} className={adminGhostBtn}>
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!fileMeta || !title.trim() || careCheck.blocked || virusPreview?.status === 'Blocked' || scanning}
            className={adminPrimaryBtn}
          >
            {scanning ? 'Scanning…' : 'Upload & scan'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
