import { Hourglass } from 'lucide-react';

export function WordPlaceholderTab({
  title,
  description,
  phase,
}: {
  title: string;
  description: string;
  phase: string;
}) {
  return (
    <section className="gf-card p-10 text-center">
      <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#E1F3F1] text-[#1E6B63]"><Hourglass className="h-6 w-6" aria-hidden="true" /></span>
      <span className="inline-block rounded-full bg-[#E1F3F1] px-3 py-1 text-[12px] font-semibold text-[#1B2A4E]">
        Scheduled for {phase}
      </span>
      <h2 className="mt-4 text-[18px] font-bold text-[#1B2A4E]">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-[14px] text-[#5C636B]">{description}</p>
    </section>
  );
}
