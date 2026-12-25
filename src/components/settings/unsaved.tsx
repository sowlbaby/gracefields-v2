import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../ui';

/**
 * Unsaved edits on a settings page. Each edited row registers how to save or discard itself;
 * leaving the page asks Save, Discard or Stay. In-app links, buttons, refresh and closing the tab
 * are covered. The browser Back button cannot be held with this router, so it leaves without asking.
 */

interface DirtyEntry {
  label: string;
  /** Returns false if the value could not be saved (validation). */
  save: () => boolean;
  discard: () => void;
}

interface UnsavedValue {
  register: (id: string, entry: DirtyEntry | null) => void;
  count: number;
  saveAll: () => boolean;
  discardAll: () => void;
  /** Navigate inside the app, asking first when there are unsaved edits. */
  go: (to: string) => void;
}

const UnsavedContext = createContext<UnsavedValue>({ register: () => {}, count: 0, saveAll: () => true, discardAll: () => {}, go: () => {} });

export const useUnsaved = () => useContext(UnsavedContext);

export function UnsavedProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const entries = useRef(new Map<string, DirtyEntry>());
  const [count, setCount] = useState(0);
  const [pending, setPending] = useState<string | null>(null);

  const register = useCallback((id: string, entry: DirtyEntry | null) => {
    if (entry) entries.current.set(id, entry);
    else entries.current.delete(id);
    setCount(entries.current.size);
  }, []);

  const saveAll = useCallback(() => [...entries.current.values()].map((e) => e.save()).every(Boolean), []);
  const discardAll = useCallback(() => {
    [...entries.current.values()].forEach((e) => e.discard());
    entries.current.clear();
    setCount(0);
  }, []);

  const go = useCallback(
    (to: string) => {
      if (entries.current.size > 0) setPending(to);
      else navigate(to);
    },
    [navigate],
  );

  // Catch every in-app link click (settings menus, Used in links, the app sidebar) while edits are open.
  useEffect(() => {
    if (count === 0) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest('a[href^="#/"]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank') return;
      const to = a.getAttribute('href')!.slice(1);
      if (`#${to}` === window.location.hash) return;
      e.preventDefault();
      e.stopPropagation();
      setPending(to);
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [count]);

  const value = useMemo(() => ({ register, count, saveAll, discardAll, go }), [register, count, saveAll, discardAll, go]);
  const labels = [...entries.current.values()].map((e) => e.label);

  return (
    <UnsavedContext.Provider value={value}>
      {children}
      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title="Unsaved changes"
        description={`You changed ${labels.join(', ')} and have not saved.`}
        size="sm"
        eyebrow="Settings"
        footer={
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setPending(null)} className="h-11 rounded-[12px] border border-[#D3D8E0] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">
              Stay
            </button>
            <button
              type="button"
              onClick={() => {
                const to = pending!;
                discardAll();
                setPending(null);
                navigate(to);
              }}
              className="h-11 rounded-[12px] border border-[#D3D8E0] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => {
                const to = pending!;
                if (saveAll()) {
                  setPending(null);
                  navigate(to);
                } else setPending(null);
              }}
              className="h-11 rounded-[12px] bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              Save
            </button>
          </div>
        }
      >
        <p className="text-[14px] text-[#5C636B]">Save keeps your edits (high impact ones go to your draft for review). Discard throws them away.</p>
      </Modal>
    </UnsavedContext.Provider>
  );
}
