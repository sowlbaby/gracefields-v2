interface SampleDataBadgeProps {
  className?: string;
}

export function SampleDataBadge({ className = '' }: SampleDataBadgeProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border border-[#DDE0E6] bg-white px-2 py-0.5 text-xs font-medium text-[#5C636B] ${className}`}
      title="Displayed figures use Ghanaian sample data for UI preview"
    >
      Sample data
    </span>
  );
}
