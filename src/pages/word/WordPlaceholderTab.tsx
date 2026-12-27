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
    <section className="rounded-2xl border border-[#DDE0E6] bg-white p-10 text-center">
      <span className="inline-block rounded-full bg-[#E1F3F1] px-3 py-1 text-[12px] font-semibold text-[#1B2A4E]">
        Scheduled for {phase}
      </span>
      <h2 className="mt-4 text-[18px] font-bold text-[#1B2A4E]">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-[14px] text-[#5C636B]">{description}</p>
    </section>
  );
}
