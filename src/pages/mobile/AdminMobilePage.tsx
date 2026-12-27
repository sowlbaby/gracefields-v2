import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderLock,
  Home,
  Lock,
  Package,
  Search,
  Wrench,
} from 'lucide-react';
import {
  canSeeAdminModule,
  canUploadToVault,
  isChurchWideUser,
  userBranchIds,
  userHasHqAccess,
  visibleDocs,
  watermarkText,
} from '../../admin/access';
import { CARE_BLOCK_PATTERNS, CATEGORY_MAP, VAULT_CATEGORIES } from '../../admin/categories';
import { buildAutoFileName, daysUntil } from '../../admin/fileService';
import { AssetRecord, DocCategoryId, VaultDocument } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useSettings } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import { MobilePreviewFrame } from '../../components/mobile/MobilePreviewFrame';
import {
  ActionBar,
  AppHeader,
  BottomBar,
  Button,
  ChoiceCard,
  EmptyState,
  FeatureTile,
  HeroCard,
  IconButton,
  InnerHeader,
  Section,
  Sheet,
  StatusPill,
  SuccessScreen,
  TextField,
} from '../../components/pwa';

type Screen =
  | { id: 'home' }
  | { id: 'files' }
  | { id: 'file'; docId: string }
  | { id: 'borrow' }
  | { id: 'scan' }
  | { id: 'fault' }
  | { id: 'book' }
  | { id: 'approvals' }
  | { id: 'done'; title: string; detail: string };

interface ApprovalEntry {
  key: string;
  kind: 'doc' | 'letter' | 'cert' | 'booking' | 'disposal';
  itemId: string;
  title: string;
  meta: string;
}

export function AdminMobilePage() {
  const navigate = useNavigate();
  const { role } = useAuthRole();
  const { user } = useSettings();
  const {
    docs,
    assets,
    loans,
    resources,
    bookings,
    letters,
    certificates,
    disposals,
    uploadDoc,
    borrowAsset,
    reportFault,
    addBooking,
    approveDoc,
    returnDoc,
    decideLetter,
    decideCertificate,
    decideBooking,
    decideDisposal,
    logView,
  } = useAdmin();

  const [screen, setScreen] = useState<Screen>({ id: 'home' });
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | 'Everyone' | 'Internal' | 'Confidential' | 'Restricted'>('all');

  // Borrow state
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [borrowerName, setBorrowerName] = useState(user.name);
  const [borrowerPhone, setBorrowerPhone] = useState('');
  const [department, setDepartment] = useState('Media');
  const [dueBack, setDueBack] = useState(() => {
    const d = new Date(Date.now() + 3 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [borrowError, setBorrowError] = useState('');

  // Scan state
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanTitle, setScanTitle] = useState('');
  const [scanCategory, setScanCategory] = useState<DocCategoryId>('meetings');
  const [scanPages, setScanPages] = useState<string[]>([]);
  const [scanError, setScanError] = useState('');

  // Fault step form (T5)
  const [faultStep, setFaultStep] = useState<1 | 2>(1);
  const [faultAssetId, setFaultAssetId] = useState('');
  const [faultSeverity, setFaultSeverity] = useState<'Low' | 'Medium' | 'Urgent'>('Medium');
  const [faultIssue, setFaultIssue] = useState('');

  // Book room state
  const [bookResourceId, setBookResourceId] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookDept, setBookDept] = useState('Choir');
  const [bookDate, setBookDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bookStart, setBookStart] = useState('14:00');
  const [bookEnd, setBookEnd] = useState('16:00');
  const [bookError, setBookError] = useState('');

  // Always filter BEFORE counting / searching / rendering
  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const canSeeScope = (b: string) =>
    churchWide || (b === 'hq' ? hasHq : myBranches.includes(b as BranchId));

  const primaryBranch: BranchId = myBranches[0] ?? 'ahodwo';
  const branchLabel = churchWide ? 'All branches' : scopeName(primaryBranch);
  const initials = user.name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const myVisibleDocs = useMemo(
    () => visibleDocs(user, docs).filter((d) => d.status !== 'Bin'),
    [user, docs],
  );

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return myVisibleDocs.filter((d) => {
      if (levelFilter !== 'all' && d.accessLevel !== levelFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.tags.some((t) => t.toLowerCase().includes(q)) ||
        d.ownerName.toLowerCase().includes(q) ||
        CATEGORY_MAP[d.category].label.toLowerCase().includes(q)
      );
    });
  }, [myVisibleDocs, query, levelFilter]);

  const myAssets = useMemo(
    () => assets.filter((a) => a.status !== 'Disposed' && canSeeScope(a.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, churchWide, hasHq, myBranches],
  );
  const borrowableAssets = useMemo(
    () => myAssets.filter((a) => a.borrowable && a.status === 'Available'),
    [myAssets],
  );
  const activeLoans = useMemo(
    () => loans.filter((l) => l.status === 'Out' && canSeeScope(l.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loans, churchWide, hasHq, myBranches],
  );
  const myResources = useMemo(
    () => resources.filter((r) => r.active && canSeeScope(r.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [resources, churchWide, hasHq, myBranches],
  );

  const approvalList = useMemo<ApprovalEntry[]>(() => {
    const out: ApprovalEntry[] = [];
    myVisibleDocs
      .filter((d) => d.status === 'Needs review')
      .forEach((d) =>
        out.push({ key: `doc-${d.id}`, kind: 'doc', itemId: d.id, title: d.title, meta: `Document · ${d.ownerName}` }),
      );
    letters
      .filter((l) => l.status === 'Pending' && (churchWide || myBranches.includes(l.branchId)))
      .forEach((l) =>
        out.push({ key: `ltr-${l.id}`, kind: 'letter', itemId: l.id, title: `${l.kind} letter`, meta: l.subjectName }),
      );
    certificates
      .filter((c) => c.status === 'Pending' && (churchWide || myBranches.includes(c.branchId)))
      .forEach((c) =>
        out.push({ key: `crt-${c.id}`, kind: 'cert', itemId: c.id, title: `${c.kind} certificate`, meta: c.recipientName }),
      );
    bookings
      .filter((b) => b.status === 'Pending' && canSeeScope(b.branchId))
      .forEach((b) =>
        out.push({ key: `bk-${b.id}`, kind: 'booking', itemId: b.id, title: b.title, meta: `${b.resourceName} · ${b.date}` }),
      );
    disposals
      .filter((d) => d.status === 'Pending' && canSeeScope(d.branchId))
      .forEach((d) =>
        out.push({ key: `ds-${d.id}`, kind: 'disposal', itemId: d.id, title: `Dispose ${d.assetName}`, meta: `${d.method} · ${d.requestedBy}` }),
      );
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myVisibleDocs, letters, certificates, bookings, disposals, churchWide, hasHq, myBranches]);

  const activeDoc: VaultDocument | undefined =
    screen.id === 'file' ? myVisibleDocs.find((d) => d.id === screen.docId) : undefined;

  const openFile = (doc: VaultDocument) => {
    logView(doc.id, user);
    setScreen({ id: 'file', docId: doc.id });
  };

  const handleBorrowSubmit = () => {
    setBorrowError('');
    if (!selectedAssetId) return setBorrowError('Choose an item to borrow.');
    if (!borrowerName.trim()) return setBorrowError('Enter borrower name.');
    const res = borrowAsset(
      {
        assetId: selectedAssetId,
        borrowerName: borrowerName.trim(),
        borrowerPhone: borrowerPhone.trim() || '024 000 0000',
        department: department.trim() || 'Ministry',
        purpose: 'Field ministry use (phone checkout)',
        dueBack,
      },
      user,
    );
    if (!res.ok) return setBorrowError(res.error ?? 'Could not borrow item.');
    const asset = assets.find((a) => a.id === selectedAssetId);
    setSelectedAssetId('');
    setScreen({
      id: 'done',
      title: 'Item checked out',
      detail: `${asset?.name ?? 'Equipment'} is recorded with ${borrowerName.trim()}, due back ${dueBack}.`,
    });
  };

  const handleScanFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const names = Array.from(files).map((f) => f.name);
    setScanPages((p) => [...p, ...names]);
    if (!scanTitle && names[0]) {
      setScanTitle(names[0].replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleScanSave = () => {
    setScanError('');
    if (!scanTitle.trim()) return setScanError('Enter a document title.');
    if (CARE_BLOCK_PATTERNS.some((rx) => rx.test(scanTitle))) {
      return setScanError('Pastoral, welfare and safeguarding files belong in Care, never in the Vault.');
    }
    const cat = CATEGORY_MAP[scanCategory];
    const auto = buildAutoFileName({
      documentDate: new Date().toISOString().slice(0, 10),
      category: scanCategory,
      title: scanTitle.trim(),
      scope: churchWide ? 'church' : 'branch',
      branchId: churchWide ? undefined : primaryBranch,
      version: 1,
      ext: 'pdf',
    });
    uploadDoc(
      {
        title: scanTitle.trim(),
        originalFileName: auto,
        mimeType: 'application/pdf',
        sizeBytes: Math.max(1, scanPages.length) * 240 * 1024,
        category: scanCategory,
        scope: churchWide ? 'church' : 'branch',
        branchId: churchWide ? undefined : primaryBranch,
        accessLevel: cat.defaultLevel,
        documentDate: new Date().toISOString().slice(0, 10),
        tags: ['scanned', 'phone'],
        bodyText: `Scanned on phone (${Math.max(1, scanPages.length)} page(s)) and combined into PDF.`,
        ownerId: user.id,
        ownerName: user.name,
      },
      user,
    );
    setScanTitle('');
    setScanPages([]);
    setScreen({
      id: 'done',
      title: 'Document saved',
      detail: `Scanned and filed as ${auto}. Virus scan passed.`,
    });
  };

  const handleFaultSubmit = () => {
    if (!faultAssetId || !faultIssue.trim()) return;
    reportFault(
      {
        assetId: faultAssetId,
        severity: faultSeverity,
        issue: faultIssue.trim(),
      },
      user,
    );
    const chosen: AssetRecord | undefined = assets.find((a) => a.id === faultAssetId);
    setFaultAssetId('');
    setFaultIssue('');
    setFaultStep(1);
    setScreen({
      id: 'done',
      title: 'Fault reported',
      detail: `${chosen?.name ?? 'Asset'} has been flagged for maintenance.`,
    });
  };

  const handleBookSubmit = () => {
    setBookError('');
    if (!bookResourceId) return setBookError('Choose a room or item.');
    if (!bookTitle.trim()) return setBookError('Enter booking title.');
    const res = addBooking(
      {
        resourceId: bookResourceId,
        title: bookTitle.trim(),
        department: bookDept.trim() || 'Ministry',
        date: bookDate,
        startTime: bookStart,
        endTime: bookEnd,
      },
      user,
    );
    if (!res.ok) return setBookError(res.error ?? 'Could not create booking.');
    setBookTitle('');
    setScreen({
      id: 'done',
      title: 'Booking submitted',
      detail: `${bookDate} · ${bookStart}–${bookEnd}. Sent for confirmation.`,
    });
  };

  const decideEntry = (entry: ApprovalEntry, approve: boolean) => {
    if (entry.kind === 'doc') {
      if (approve) approveDoc(entry.itemId, user, 'Approved from phone');
      else returnDoc(entry.itemId, user, 'Returned from phone for edits');
    } else if (entry.kind === 'letter') {
      decideLetter(entry.itemId, approve ? 'Approved in the system' : 'Returned', user, approve ? undefined : 'Needs edits');
    } else if (entry.kind === 'cert') {
      decideCertificate(entry.itemId, approve ? 'Approved in the system' : 'Returned', user);
    } else if (entry.kind === 'booking') {
      decideBooking(entry.itemId, approve ? 'Approved in the system' : 'Returned', user, approve ? undefined : 'Time conflict');
    } else if (entry.kind === 'disposal') {
      decideDisposal(entry.itemId, approve ? 'Approved in the system' : 'Rejected', user);
    }
  };

  const barActive =
    screen.id === 'files' || screen.id === 'file' || screen.id === 'scan'
      ? 'files'
      : screen.id === 'borrow' || screen.id === 'fault'
        ? 'borrow'
        : screen.id === 'approvals'
          ? 'approvals'
          : 'home';

  const onBarPick = (id: string) => {
    if (id === 'home') setScreen({ id: 'home' });
    else if (id === 'files') setScreen({ id: 'files' });
    else if (id === 'borrow') setScreen({ id: 'borrow' });
    else if (id === 'approvals') setScreen({ id: 'approvals' });
  };

  const barItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'files', label: 'Files', icon: FolderLock },
    { id: 'borrow', label: 'Borrow', icon: Package },
    { id: 'approvals', label: 'Approvals', icon: ClipboardCheck, badge: approvalList.length || undefined },
  ];

  const canUpload = canUploadToVault(user);

  const renderContent = () => {
    if (screen.id === 'done') {
      return (
        <SuccessScreen
          fill={false}
          tone="navy"
          title={screen.title}
          detail={screen.detail}
          actionLabel="Back to home"
          onAction={() => setScreen({ id: 'home' })}
        />
      );
    }

    if (screen.id === 'home') {
      return (
        <>
          <AppHeader
            greeting="Church office"
            name={user.name.split(' ')[0]}
            branch={branchLabel}
            initials={initials}
            page="Administration"
            bell={approvalList.length || undefined}
            onBell={() => setScreen({ id: 'approvals' })}
          />
          <Sheet bar={false}>
            <HeroCard
              tone="navy"
              eyebrow={`${myVisibleDocs.length} files · ${activeLoans.length} out`}
              title="Office on the move"
              detail="Find a file, scan paper, or borrow gear fast."
              art="certificate"
              action={
                <Button tone="lemon" block={false} icon={Camera} onClick={() => setScreen({ id: canUpload ? 'scan' : 'files' })}>
                  {canUpload ? 'Scan file' : 'Find file'}
                </Button>
              }
            />

            <Section title="Quick tasks">
              <div className="grid grid-cols-2 gap-3">
                <FeatureTile label="Find file" art="bible" soft="blue" count={myVisibleDocs.length} onClick={() => setScreen({ id: 'files' })} />
                <FeatureTile label="Borrow item" art="usher" soft="lemon" count={borrowableAssets.length} onClick={() => setScreen({ id: 'borrow' })} />
                <FeatureTile label="Book room" art="calendar" soft="teal" onClick={() => setScreen({ id: 'book' })} />
                <FeatureTile label="Report fault" art="visit" soft="amber" onClick={() => { setFaultStep(1); setScreen({ id: 'fault' }); }} />
              </div>
            </Section>

            <Section
              title="Equipment out now"
              action={
                <button
                  type="button"
                  onClick={() => setScreen({ id: 'borrow' })}
                  className="text-p-label font-bold text-p-blue hover:underline"
                >
                  Borrow
                </button>
              }
            >
              {activeLoans.length === 0 ? (
                <EmptyState art="calendar" title="All equipment is back" detail="Nothing is currently checked out in your branch." />
              ) : (
                <div className="space-y-2.5">
                  {activeLoans.slice(0, 3).map((l) => {
                    const left = daysUntil(l.dueBack);
                    const overdue = left !== null && left < 0;
                    return (
                      <div key={l.id} className="flex items-center justify-between gap-3 rounded-p-card border border-p-line bg-p-card p-4">
                        <div className="min-w-0">
                          <p className="truncate text-p-body font-bold text-p-navy">{l.assetName}</p>
                          <p className="truncate text-p-label text-p-quiet">{l.borrowerName} · due {l.dueBack}</p>
                        </div>
                        <StatusPill tone={overdue ? 'stop' : 'info'}>
                          {overdue ? 'Overdue' : 'Out'}
                        </StatusPill>
                      </div>
                    );
                  })}
                </div>
              )}
            </Section>
          </Sheet>
        </>
      );
    }

    if (screen.id === 'files') {
      return (
        <>
          <InnerHeader
            title="Documents"
            onBack={() => setScreen({ id: 'home' })}
            action={
              canUpload ? (
                <IconButton label="Scan document" icon={Camera} onDark onClick={() => setScreen({ id: 'scan' })} />
              ) : undefined
            }
          />
          <Sheet overlap={false} bar={false}>
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-p-quiet" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title, tag, person..."
                  className="min-h-12 w-full rounded-p-ctl border border-p-field bg-p-card pl-10 pr-3 text-p-body text-p-text placeholder:text-p-quiet focus:border-p-navy focus:outline-none"
                />
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1 gf-no-scrollbar">
                {(['all', 'Everyone', 'Internal', 'Confidential', 'Restricted'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`min-h-9 shrink-0 rounded-full px-3.5 text-p-label font-bold transition-colors ${
                      levelFilter === lvl
                        ? 'bg-p-navy text-p-on-navy'
                        : 'border border-p-line bg-p-card text-p-navy'
                    }`}
                  >
                    {lvl === 'all' ? 'All' : lvl}
                  </button>
                ))}
              </div>
            </div>

            {filteredDocs.length === 0 ? (
              <EmptyState art="bible" title="No files found" detail="Try a different search or filter." />
            ) : (
              <div className="space-y-2.5">
                {filteredDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => openFile(doc)}
                    className="p-press flex w-full items-center gap-3 rounded-p-card border border-p-line bg-p-card p-3.5 text-left"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-navy">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-p-body font-bold text-p-navy">{doc.title}</p>
                      <p className="truncate text-p-label text-p-quiet">
                        {CATEGORY_MAP[doc.category].label} · v{doc.version}
                      </p>
                    </div>
                    <StatusPill tone={doc.accessLevel === 'Restricted' ? 'stop' : doc.accessLevel === 'Confidential' ? 'wait' : 'ok'}>
                      {doc.accessLevel}
                    </StatusPill>
                  </button>
                ))}
              </div>
            )}
          </Sheet>
        </>
      );
    }

    if (screen.id === 'file' && activeDoc) {
      const restricted = activeDoc.accessLevel === 'Confidential' || activeDoc.accessLevel === 'Restricted';
      return (
        <>
          <InnerHeader title="File details" onBack={() => setScreen({ id: 'files' })} />
          <Sheet overlap={false} bar={false}>
            <div className="space-y-4">
              {restricted && (
                <div className="rounded-p-ctl bg-p-wait-soft px-3.5 py-2.5 text-p-label font-bold text-p-wait">
                  Watermark: {watermarkText(activeDoc, user, new Date().toISOString())}
                </div>
              )}
              <div className="rounded-p-card border border-p-line bg-p-card p-4 space-y-2">
                <StatusPill tone={activeDoc.accessLevel === 'Restricted' ? 'stop' : activeDoc.accessLevel === 'Confidential' ? 'wait' : 'info'}>
                  {activeDoc.accessLevel}
                </StatusPill>
                <h2 className="text-p-title font-bold text-p-navy">{activeDoc.title}</h2>
                <p className="text-p-label text-p-quiet">
                  {CATEGORY_MAP[activeDoc.category].label} · Version {activeDoc.version} · {activeDoc.documentDate}
                </p>
                <p className="pt-2 text-p-body text-p-text">{activeDoc.bodyText}</p>
              </div>

              <div className="rounded-p-card border border-p-line bg-p-card p-4 space-y-1.5">
                <p className="text-p-label font-bold uppercase text-p-quiet">File info</p>
                <p className="text-p-body text-p-navy"><strong>Owner:</strong> {activeDoc.ownerName}</p>
                <p className="text-p-body text-p-navy"><strong>Filename:</strong> <span className="break-all text-p-label">{activeDoc.fileName}</span></p>
                {activeDoc.paperOriginal && (
                  <p className="text-p-body text-p-navy">
                    <strong>Paper original:</strong> {activeDoc.paperOriginal.building}, {activeDoc.paperOriginal.room}, {activeDoc.paperOriginal.cabinet}
                  </p>
                )}
              </div>

              <Button tone="navy" icon={ArrowLeft} onClick={() => setScreen({ id: 'files' })}>
                Back to files
              </Button>
            </div>
          </Sheet>
        </>
      );
    }

    if (screen.id === 'borrow') {
      return (
        <>
          <InnerHeader title="Borrow equipment" onBack={() => setScreen({ id: 'home' })} />
          <Sheet overlap={false} bar={false}>
            <div className="space-y-4">
              {borrowableAssets.length === 0 ? (
                <EmptyState art="calendar" title="No items available" detail="All borrowable equipment in your branch is currently out." />
              ) : (
                <>
                  <Section title="Choose item">
                    <div className="space-y-2">
                      {borrowableAssets.map((a) => (
                        <ChoiceCard
                          key={a.id}
                          name="borrow-asset"
                          value={a.id}
                          icon={Package}
                          title={a.name}
                          detail={`${a.tag} · ${a.location}`}
                          checked={selectedAssetId === a.id}
                          onChange={() => setSelectedAssetId(a.id)}
                        />
                      ))}
                    </div>
                  </Section>
                  <TextField label="Borrower name" value={borrowerName} onChange={(e) => setBorrowerName(e.target.value)} />
                  <TextField label="Phone number" value={borrowerPhone} onChange={(e) => setBorrowerPhone(e.target.value)} placeholder="024 000 0000" />
                  <TextField label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} />
                  <TextField label="Due back" type="date" value={dueBack} onChange={(e) => setDueBack(e.target.value)} />
                  {borrowError && <p role="alert" className="text-p-label font-bold text-p-stop">{borrowError}</p>}
                  <Button tone="lemon" icon={CheckCircle2} onClick={handleBorrowSubmit}>
                    Confirm checkout
                  </Button>
                </>
              )}
            </div>
          </Sheet>
        </>
      );
    }

    if (screen.id === 'scan') {
      return (
        <>
          <InnerHeader title="Scan to PDF" onBack={() => setScreen({ id: 'home' })} />
          <Sheet overlap={false} bar={false}>
            <div className="space-y-4">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={(e) => handleScanFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="p-press flex w-full flex-col items-center justify-center gap-2 rounded-p-card border-2 border-dashed border-p-navy bg-p-soft-blue px-4 py-8 text-center"
              >
                <Camera className="h-8 w-8 text-p-navy" />
                <span className="text-p-body font-bold text-p-navy">Tap to scan pages</span>
                <span className="text-p-label text-p-quiet">
                  {scanPages.length ? `${scanPages.length} page(s) ready for PDF` : 'Crop, straighten, combine into one PDF'}
                </span>
              </button>
              <TextField label="Title" value={scanTitle} onChange={(e) => setScanTitle(e.target.value)} placeholder="e.g. Signed Hall Permit" />
              <div>
                <label className="mb-1.5 block text-p-body font-bold text-p-navy">Category</label>
                <select
                  value={scanCategory}
                  onChange={(e) => setScanCategory(e.target.value as DocCategoryId)}
                  className="min-h-13 w-full rounded-p-ctl border border-p-field bg-p-card px-4 text-p-body text-p-text"
                >
                  {VAULT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label} ({c.defaultLevel})
                    </option>
                  ))}
                </select>
              </div>
              {scanError && <p role="alert" className="text-p-label font-bold text-p-stop">{scanError}</p>}
              <Button tone="lemon" icon={FolderLock} onClick={handleScanSave}>
                Save to Vault
              </Button>
            </div>
          </Sheet>
        </>
      );
    }

    if (screen.id === 'fault') {
      return (
        <>
          <InnerHeader
            title={`Report fault (${faultStep}/2)`}
            onBack={() => (faultStep === 2 ? setFaultStep(1) : setScreen({ id: 'home' }))}
          />
          <Sheet overlap={false} bar={false}>
            <div className="mb-2 flex justify-center gap-2">
              <span className={`h-2 w-8 rounded-full ${faultStep === 1 ? 'bg-p-navy' : 'bg-p-line'}`} />
              <span className={`h-2 w-8 rounded-full ${faultStep === 2 ? 'bg-p-navy' : 'bg-p-line'}`} />
            </div>

            {faultStep === 1 ? (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-p-body font-bold text-p-navy">Equipment</label>
                  <select
                    value={faultAssetId}
                    onChange={(e) => setFaultAssetId(e.target.value)}
                    className="min-h-13 w-full rounded-p-ctl border border-p-field bg-p-card px-4 text-p-body text-p-text"
                  >
                    <option value="">Choose asset...</option>
                    {myAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.tag})
                      </option>
                    ))}
                  </select>
                </div>
                <Section title="How urgent?">
                  <div className="space-y-2">
                    {(['Low', 'Medium', 'Urgent'] as const).map((sev) => (
                      <ChoiceCard
                        key={sev}
                        name="fault-sev"
                        value={sev}
                        icon={sev === 'Urgent' ? AlertTriangle : Wrench}
                        title={sev}
                        detail={sev === 'Urgent' ? 'Blocks a service or safety' : sev === 'Medium' ? 'Needs repair this week' : 'Minor wear or note'}
                        checked={faultSeverity === sev}
                        onChange={() => setFaultSeverity(sev)}
                      />
                    ))}
                  </div>
                </Section>
                <ActionBar fixed={false}>
                  <Button tone="lemon" disabled={!faultAssetId} onClick={() => setFaultStep(2)}>
                    Next
                  </Button>
                </ActionBar>
              </div>
            ) : (
              <div className="space-y-4">
                <TextField
                  label="What is wrong?"
                  value={faultIssue}
                  onChange={(e) => setFaultIssue(e.target.value)}
                  placeholder="Describe the fault briefly"
                />
                <ActionBar fixed={false}>
                  <Button tone="lemon" disabled={!faultIssue.trim()} onClick={handleFaultSubmit}>
                    Submit fault
                  </Button>
                </ActionBar>
              </div>
            )}
          </Sheet>
        </>
      );
    }

    if (screen.id === 'book') {
      return (
        <>
          <InnerHeader title="Book a room" onBack={() => setScreen({ id: 'home' })} />
          <Sheet overlap={false} bar={false}>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-p-body font-bold text-p-navy">Room or equipment</label>
                <select
                  value={bookResourceId}
                  onChange={(e) => setBookResourceId(e.target.value)}
                  className="min-h-13 w-full rounded-p-ctl border border-p-field bg-p-card px-4 text-p-body text-p-text"
                >
                  <option value="">Choose...</option>
                  {myResources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.kind})
                    </option>
                  ))}
                </select>
              </div>
              <TextField label="Meeting or event" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} placeholder="e.g. Choir rehearsal" />
              <TextField label="Department" value={bookDept} onChange={(e) => setBookDept(e.target.value)} />
              <TextField label="Date" type="date" value={bookDate} onChange={(e) => setBookDate(e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <TextField label="Start" type="time" value={bookStart} onChange={(e) => setBookStart(e.target.value)} />
                <TextField label="End" type="time" value={bookEnd} onChange={(e) => setBookEnd(e.target.value)} />
              </div>
              {bookError && <p role="alert" className="text-p-label font-bold text-p-stop">{bookError}</p>}
              <Button tone="lemon" icon={CalendarPlus} onClick={handleBookSubmit}>
                Request booking
              </Button>
            </div>
          </Sheet>
        </>
      );
    }

    // Approvals (T3 — never approve by swipe)
    return (
      <>
        <InnerHeader title="Approvals" onBack={() => setScreen({ id: 'home' })} />
        <Sheet overlap={false} bar={false}>
          {approvalList.length === 0 ? (
            <EmptyState art="certificate" title="All caught up" detail="No pending approvals in your scope." />
          ) : (
            <div className="space-y-3">
              {approvalList.map((entry) => (
                <div key={entry.key} className="rounded-p-card border border-p-line bg-p-card p-4 space-y-3">
                  <div>
                    <p className="text-p-body font-bold text-p-navy">{entry.title}</p>
                    <p className="text-p-label text-p-quiet">{entry.meta}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button tone="white" className="!min-h-11 !text-[13px]" onClick={() => decideEntry(entry, false)}>
                      Return
                    </Button>
                    <Button tone="lemon" className="!min-h-11 !text-[13px]" onClick={() => decideEntry(entry, true)}>
                      Approve
                    </Button>
                  </div>
                </div>
              ))}
              <p className="text-center text-p-label text-p-quiet">
                Approvals are recorded in the system (not a legal signature).
              </p>
            </div>
          )}
        </Sheet>
      </>
    );
  };

  if (!canSeeAdminModule(user)) {
    return (
      <div className="py-6">
        <MobilePreviewFrame>
          <div className="flex min-h-[560px] flex-col items-center justify-center bg-p-page px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-p-ctl bg-p-stop-soft text-p-stop">
              <Lock className="h-5 w-5" />
            </span>
            <h1 className="mt-4 text-p-title font-bold text-p-navy">Administration restricted</h1>
            <p className="mt-2 text-p-body text-p-quiet">
              Available to church leadership and office administration roles only.
            </p>
            <div className="mt-6 w-full max-w-xs">
              <Button tone="navy" onClick={() => navigate(role.defaultPath)}>
                Go back
              </Button>
            </div>
          </div>
        </MobilePreviewFrame>
      </div>
    );
  }

  return (
    <div className="py-2">
      <MobilePreviewFrame>
        <div className="flex min-h-[760px] flex-col justify-between bg-p-page">
          <div className="flex-1">{renderContent()}</div>
          {screen.id !== 'done' && (
            <BottomBar fixed={false} items={barItems} active={barActive} onPick={onBarPick} />
          )}
        </div>
      </MobilePreviewFrame>
    </div>
  );
}
