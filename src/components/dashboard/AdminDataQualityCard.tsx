import { ChevronRight } from 'lucide-react';
import { DATA_QUALITY_ITEMS } from '../../data/operationsData';
import { StatusPill } from '../ui';
import { CardHeader } from './ZonePrimitives';

export function AdminDataQualityCard({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <section className="gf-dash-card p-6">
      <CardHeader
        title="Data quality"
        action={
          <button
            type="button"
            onClick={() => onNavigate('/people')}
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
          >
            Review all
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {DATA_QUALITY_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate('/people')}
            className="gf-dash-tile flex items-center justify-between px-4 py-3.5 text-left transition-colors hover:border-[#93A3BC] hover:bg-[#EFF2F8]"
          >
            <div>
              <p className="text-[22px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                {item.count}
              </p>
              <p className="mt-1 text-[11.5px] font-semibold text-[#5C636B]">
                {item.label}
              </p>
            </div>
            <StatusPill
              label={
                item.severity === 'danger'
                  ? 'Fix'
                  : item.severity === 'warning'
                    ? 'Review'
                    : 'Info'
              }
              variant={item.severity}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
