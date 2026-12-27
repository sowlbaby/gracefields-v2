import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookmarkPlus, LayoutGrid, List, Search, Upload, X } from 'lucide-react';
import { canUploadToVault, reachableVaultBranches, visibleDocs } from '../../admin/access';
import { ACCESS_LEVEL_INFO, ALLOWED_FILE_TYPES, CATEGORY_MAP, VAULT_CATEGORIES } from '../../admin/categories';
import { daysUntil, formatFileSize } from '../../admin/fileService';
import { AccessLevel, DocCategoryId, DocStatus, SavedVaultSearch, VaultFileType } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import {
  ACard,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
  DocStatusTag,
  FileTypeBadge,
  formatVaultScope,
  LevelBadge,
  ScanBadge,
} from '../../components/admin/adminUi';
import { UploadModal } from '../../components/admin/UploadModal';

const VIEW_TITLE: Record<string, string> = {
  all: 'All files',
  mine: 'My files',
  shared: 'Shared with me',
  review: 'Needs review',
  archive: 'Archive',
  bin: 'Bin',
};

export function AdminDocumentsPage() {
  const { user } = useSettings();
  const { docs, savedSearches, uploadDoc, saveSearch, deleteSearch } = useAdmin();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const sideView = params.get('view') ?? 'all';
  const initialExpiry = (params.get('expiry') as 'all' | 'expiring-60' | 'expired') || 'all';

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DocCategoryId | 'all'>('all');
  const [branch, setBranch] = useState<'all' | 'church' | 'hq' | BranchId>('all');
  const [level, setLevel] = useState<AccessLevel | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DocStatus | 'all'>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [fileType, setFileType] = useState<VaultFileType | 'all'>('all');
  const [expiry, setExpiry] = useState<'all' | 'expiring-60' | 'expired'>(initialExpiry);
  const [display, setDisplay] = useState<'list' | 'grid'>('list');
  const [uploadOpen, setUploadOpen] = useState(false);

  // HARD SECURITY RULE (D2): Filter by access FIRST before search, counts, or facets.
  const accessible = useMemo(() => visibleDocs(user, docs), [user, docs]);

  const owners = useMemo(() => {
    const map = new Map<string, string>();
    accessible.forEach((d) => map.set(d.ownerId, d.ownerName));
    return [...map.entries()];
  }, [accessible]);

  const branchChoices = useMemo(() => reachableVaultBranches(user), [user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accessible.filter((d) => {
      // Side menu view filter
      if (sideView === 'mine' && d.ownerId !== user.id) return false;
      if (sideView === 'shared' && !(d.sharedWithUserIds ?? []).includes(user.id)) return false;
      if (sideView === 'review' && d.status !== 'Needs review') return false;
      if (sideView === 'archive' && d.status !== 'Archived') return false;
      if (sideView === 'bin' && d.status !== 'Bin') return false;
      if ((sideView === 'all' || sideView === 'mine' || sideView === 'shared') && d.status === 'Bin') {
        return false;
      }

      if (category !== 'all' && d.category !== category) return false;
      if (branch === 'church' && d.scope !== 'church') return false;
      if (branch === 'hq' && d.scope !== 'hq') return false;
      if (branch !== 'all' && branch !== 'church' && branch !== 'hq' && d.branchId !== branch) return false;
      if (level !== 'all' && d.accessLevel !== level) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (ownerFilter !== 'all' && d.ownerId !== ownerFilter) return false;
      if (fileType !== 'all' && d.fileType !== fileType) return false;

      if (expiry !== 'all') {
        const left = daysUntil(d.expiryDate);
        if (left === null) return false;
        if (expiry === 'expiring-60' && left > 60) return false;
        if (expiry === 'expired' && left >= 0) return false;
      }

      if (q) {
        const haystack = [
          d.title,
          d.fileName,
          d.bodyText,
          d.ownerName,
          d.documentDate,
          CATEGORY_MAP[d.category].label,
          ...d.tags,
          ...d.peopleNames,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [accessible, sideView, user.id, category, branch, level, statusFilter, ownerFilter, fileType, expiry, query]);

  const applySaved = (s: SavedVaultSearch) => {
    setQuery(s.query);
    setCategory(s.category);
    setBranch(s.branch);
    setLevel(s.level);
    setStatusFilter(s.status);
    setOwnerFilter(s.ownerId);
    setFileType(s.fileType);
    setExpiry(s.expiry);
  };

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setBranch('all');
    setLevel('all');
    setStatusFilter('all');
    setOwnerFilter('all');
    setFileType('all');
    setExpiry('all');
  };

  const hasFilters =
    !!query ||
    category !== 'all' ||
    branch !== 'all' ||
    level !== 'all' ||
    statusFilter !== 'all' ||
    ownerFilter !== 'all' ||
    fileType !== 'all' ||
    expiry !== 'all';

  const handleSaveCurrent = () => {
    const label = query.trim() || (category !== 'all' ? CATEGORY_MAP[category].label : 'Saved search');
    saveSearch(
      {
        name: label,
        query,
        category,
        branch,
        level,
        status: statusFilter,
        fileType,
        expiry,
        ownerId: ownerFilter,
      },
      user,
    );
  };

  const canUpload = canUploadToVault(user);

  return (
    <div className="space-y-6">
      {/* Search & Filters card */}
      <ACard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-bold text-[#1B2A4E]">
              {VIEW_TITLE[sideView] ?? 'All files'}
            </h2>
            <p className="mt-0.5 text-[12.5px] font-semibold text-[#5C636B] tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'file' : 'files'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-[10px] border border-[#DDE0E6] bg-[#F4F6FA] p-1" role="group" aria-label="View mode">
              <button
                type="button"
                onClick={() => setDisplay('list')}
                aria-pressed={display === 'list'}
                aria-label="List view"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-[7px] ${display === 'list' ? 'bg-white text-[#1B2A4E]' : 'text-[#5C636B]'}`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDisplay('grid')}
                aria-pressed={display === 'grid'}
                aria-label="Grid view"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-[7px] ${display === 'grid' ? 'bg-white text-[#1B2A4E]' : 'text-[#5C636B]'}`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
            {canUpload && (
              <button type="button" onClick={() => setUploadOpen(true)} className={adminPrimaryBtn}>
                <Upload className="h-4 w-4" />
                Upload
              </button>
            )}
          </div>
        </div>

        {/* Search input */}
        <div className="relative mt-5">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A919A]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, tag, text, person or date"
            className={`${adminInputCls} h-11 pl-10`}
          />
        </div>

        {/* Filter bar */}
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
          <select value={category} onChange={(e) => setCategory(e.target.value as DocCategoryId | 'all')} aria-label="Category" className={adminInputCls}>
            <option value="all">Category: All</option>
            {VAULT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>

          <select value={branch} onChange={(e) => setBranch(e.target.value as typeof branch)} aria-label="Branch" className={adminInputCls}>
            <option value="all">Branch: All</option>
            <option value="church">Church wide</option>
            {branchChoices.map((b) => (
              <option key={b} value={b}>{b === 'hq' ? HQ.name : getBranch(b).name}</option>
            ))}
          </select>

          <select value={level} onChange={(e) => setLevel(e.target.value as AccessLevel | 'all')} aria-label="Access level" className={adminInputCls}>
            <option value="all">Level: All</option>
            {(Object.keys(ACCESS_LEVEL_INFO) as AccessLevel[]).map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} aria-label="Owner" className={adminInputCls}>
            <option value="all">Owner: All</option>
            {owners.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as DocStatus | 'all')} aria-label="Status" className={adminInputCls}>
            <option value="all">Status: All</option>
            <option value="Approved">Approved</option>
            <option value="Needs review">Needs review</option>
            <option value="Draft">Draft</option>
            <option value="Archived">Archived</option>
          </select>

          <select value={expiry} onChange={(e) => setExpiry(e.target.value as typeof expiry)} aria-label="Expiry" className={adminInputCls}>
            <option value="all">Expiry: Any</option>
            <option value="expiring-60">Next 60 days</option>
            <option value="expired">Expired</option>
          </select>

          <select value={fileType} onChange={(e) => setFileType(e.target.value as VaultFileType | 'all')} aria-label="File type" className={adminInputCls}>
            <option value="all">Type: All</option>
            {(Object.keys(ALLOWED_FILE_TYPES) as VaultFileType[]).map((t) => (
              <option key={t} value={t}>{ALLOWED_FILE_TYPES[t].label}</option>
            ))}
          </select>
        </div>

        {/* Saved searches */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {savedSearches.map((s) => (
            <span key={s.id} className="inline-flex h-8 items-center rounded-full border border-[#DDE0E6] bg-[#F4F6FA] pl-3 pr-1.5 text-[12px] font-semibold text-[#1B2A4E]">
              <button type="button" onClick={() => applySaved(s)} className="hover:underline">
                {s.name}
              </button>
              <button
                type="button"
                onClick={() => deleteSearch(s.id)}
                aria-label={`Remove ${s.name}`}
                className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-[#8A919A] hover:bg-[#DDE0E6] hover:text-[#1B2A4E]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {hasFilters && (
            <>
              <button type="button" onClick={handleSaveCurrent} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-bold text-[#2B4373] hover:bg-[#E8ECF5]">
                <BookmarkPlus className="h-3.5 w-3.5" />
                Save search
              </button>
              <button type="button" onClick={clearFilters} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-semibold text-[#5C636B] hover:bg-[#F4F6FA]">
                Clear filters
              </button>
            </>
          )}
        </div>
      </ACard>

      {/* Results */}
      {filtered.length === 0 ? (
        <ACard>
          <div className="py-10 text-center">
            <p className="text-[15px] font-bold text-[#1B2A4E]">No matching files</p>
            <p className="mt-1 text-[13px] text-[#5C636B]">Try another search or clear your filters.</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className={`${adminGhostBtn} mt-4`}>
                Clear filters
              </button>
            )}
          </div>
        </ACard>
      ) : display === 'list' ? (
        <ACard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead className="border-b border-[#DDE0E6] bg-[#F7F8FB] text-[11.5px] font-bold text-[#5C636B]">
                <tr>
                  <th className="px-6 py-3">Document</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-6 py-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE0E6]">
                {filtered.map((doc) => (
                  <tr
                    key={doc.id}
                    onClick={() => navigate(`/admin/documents/${doc.id}`)}
                    className="cursor-pointer transition-colors hover:bg-[#F7F8FB]"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <FileTypeBadge type={doc.fileType} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/admin/documents/${doc.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate font-bold text-[#1B2A4E] hover:underline"
                          >
                            {doc.title}
                          </Link>
                          <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#5C636B]">
                            <span className="truncate font-mono">{doc.fileName}</span>
                            <ScanBadge status={doc.scanStatus} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#363F48]">{CATEGORY_MAP[doc.category].label}</td>
                    <td className="px-4 py-3.5 text-[#363F48]">{formatVaultScope(doc.scope, doc.branchId)}</td>
                    <td className="px-4 py-3.5"><LevelBadge level={doc.accessLevel} /></td>
                    <td className="px-4 py-3.5 tabular-nums font-semibold text-[#1B2A4E]">v{doc.version}</td>
                    <td className="px-4 py-3.5 text-[#363F48]">{doc.ownerName}</td>
                    <td className="px-6 py-3.5 text-right tabular-nums text-[#5C636B]">
                      {doc.updatedAt.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ACard>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((doc) => (
            <Link
              key={doc.id}
              to={`/admin/documents/${doc.id}`}
              className="flex flex-col justify-between gap-4 rounded-[16px] border border-[#DDE0E6] bg-white p-6 transition-colors hover:border-[#2B4373]"
            >
              <div className="flex items-start justify-between gap-3">
                <FileTypeBadge type={doc.fileType} size="lg" />
                <LevelBadge level={doc.accessLevel} />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-[15px] font-bold text-[#1B2A4E]">{doc.title}</h3>
                <p className="mt-1 text-[12.5px] text-[#5C636B]">
                  {CATEGORY_MAP[doc.category].label} · {formatVaultScope(doc.scope, doc.branchId)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <DocStatusTag status={doc.status} />
                  <ScanBadge status={doc.scanStatus} />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#DDE0E6] pt-3 text-[12px] text-[#5C636B]">
                <span className="truncate">{doc.ownerName}</span>
                <span className="shrink-0 tabular-nums">v{doc.version} · {formatFileSize(doc.sizeBytes)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        user={user}
        visibleExisting={accessible}
        uploadDoc={uploadDoc}
        onUploaded={(doc) => {
          setUploadOpen(false);
          navigate(`/admin/documents/${doc.id}`);
        }}
      />
    </div>
  );
}
