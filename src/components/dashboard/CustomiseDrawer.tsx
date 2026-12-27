import { DragEvent, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';

export type DashboardZoneId =
  | 'today'
  | 'overview'
  | 'this-week'
  | 'growth'
  | 'people'
  | 'ministry'
  | 'finance'
  | 'care'
  | 'administration'
  | 'branches';

export interface ZoneLayoutItem {
  id: DashboardZoneId;
  label: string;
  visible: boolean;
}

export const DEFAULT_ZONE_LAYOUT: ZoneLayoutItem[] = [
  { id: 'today', label: 'Today (KPIs)', visible: true },
  { id: 'overview', label: 'Overview', visible: true },
  { id: 'this-week', label: 'This week', visible: true },
  { id: 'growth', label: 'Growth', visible: true },
  { id: 'people', label: 'People', visible: true },
  { id: 'ministry', label: 'Ministry', visible: true },
  { id: 'finance', label: 'Finance', visible: true },
  { id: 'care', label: 'Care & communication', visible: true },
  { id: 'administration', label: 'Administration', visible: true },
  { id: 'branches', label: 'Branches', visible: true },
];

interface CustomiseDrawerProps {
  open: boolean;
  layout: ZoneLayoutItem[];
  showMagicButton: boolean;
  onToggleMagicButton: () => void;
  onClose: () => void;
  onChange: (next: ZoneLayoutItem[]) => void;
  onReset: () => void;
}

export function CustomiseDrawer({
  open,
  layout,
  showMagicButton,
  onToggleMagicButton,
  onClose,
  onChange,
  onReset,
}: CustomiseDrawerProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const toggleZone = (id: DashboardZoneId) => {
    onChange(
      layout.map((item) =>
        item.id === id ? { ...item, visible: !item.visible } : item,
      ),
    );
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= layout.length || from === to) return;
    const next = [...layout];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="gf-modal-backdrop fixed inset-0 bg-[#1B2A4E]/40 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Customise dashboard"
        className="gf-modal-panel relative z-10 flex h-full w-full max-w-[360px] flex-col border-l border-[#C3CCD9] bg-white p-6"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#D6DCE8] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#F1F8E0] text-[#1B2A4E]">
              <SlidersHorizontal className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-[#1B2A4E]">
                Customise layout
              </h2>
              <p className="text-[11.5px] font-medium text-[#8A919A]">
                Saved for your role
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C3CCD9] bg-white text-[#1B2A4E] hover:bg-[#F7F8FB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Magic button visibility toggle */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-[12px] border border-[#C9D2E0] bg-[#F7F8FB] p-3.5">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#1B2A4E]">
              Magic button
            </p>
            <p className="text-[11px] font-medium text-[#8A919A]">
              Quick search button beside the navigator
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showMagicButton}
            aria-label="Toggle Magic button"
            onClick={onToggleMagicButton}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
              showMagicButton ? 'bg-[#A6CE39]' : 'bg-[#CBD4E4]'
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                showMagicButton ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        <p className="mt-4 text-[12px] font-medium text-[#8A919A]">
          Drag groups to reorder or toggle visibility on and off.
        </p>

        <ul className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1 gf-scroll">
          {layout.map((item, idx) => (
            <li
              key={item.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e: DragEvent<HTMLLIElement>) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) moveItem(dragIndex, idx);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`flex items-center gap-2.5 rounded-[12px] border p-3 transition-colors ${
                dragIndex === idx
                  ? 'border-[#A6CE39] bg-[#F1F8E0]/60 opacity-75'
                  : 'border-[#C9D2E0] bg-[#F7F8FB]'
              }`}
            >
              <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-[#8A919A]" />

              <span className="flex-1 truncate text-[13px] font-semibold text-[#1B2A4E]">
                {item.label}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, idx - 1)}
                  aria-label={`Move ${item.label} up`}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#C3CCD9] bg-white text-[#2B4373] hover:bg-[#E8ECF5] disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === layout.length - 1}
                  onClick={() => moveItem(idx, idx + 1)}
                  aria-label={`Move ${item.label} down`}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#C3CCD9] bg-white text-[#2B4373] hover:bg-[#E8ECF5] disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={item.visible}
                aria-label={`Toggle ${item.label}`}
                onClick={() => toggleZone(item.id)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  item.visible ? 'bg-[#A6CE39]' : 'bg-[#CBD4E4]'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                    item.visible ? 'left-[22px]' : 'left-0.5'
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center gap-2.5 border-t border-[#D6DCE8] pt-4">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#C3CCD9] bg-white py-2.5 text-[12.5px] font-bold text-[#363F48] hover:bg-[#F7F8FB]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-full bg-[#1B2A4E] py-2.5 text-[12.5px] font-bold text-white hover:bg-[#2B4373]"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}
