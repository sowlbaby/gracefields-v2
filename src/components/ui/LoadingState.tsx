interface LoadingRowsProps {
  rows?: number;
  columns?: number;
}

export function LoadingRows({ rows = 5, columns = 4 }: LoadingRowsProps) {
  return (
    <div
      className="overflow-hidden rounded-[12px] border border-[#DDE0E6] bg-white"
      role="status"
      aria-label="Loading records"
    >
      <div className="border-b border-[#DDE0E6] bg-[#F2F3F7] px-4 py-3">
        <div className="h-3.5 w-40 rounded bg-[#DDE0E6]" />
      </div>
      <div className="divide-y divide-[#DDE0E6]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid gap-4 px-4 py-4 animate-pulse"
            style={{
              gridTemplateColumns: `repeat(${Math.max(columns, 1)}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: columns }).map((__, cIdx) => (
              <div
                key={cIdx}
                className="h-4 rounded bg-[#E6E9EF]"
                style={{ width: cIdx === 0 ? '80%' : '60%' }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
      role="status"
      aria-label="Loading summary cards"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center gap-4 rounded-[12px] border border-[#DDE0E6] bg-white p-5 animate-pulse"
        >
          <div className="h-12 w-12 shrink-0 rounded-[10px] bg-[#E6E9EF]" />
          <div className="flex-1 space-y-2">
            <div className="h-6 w-24 rounded bg-[#E6E9EF]" />
            <div className="h-3.5 w-32 rounded bg-[#F2F3F7]" />
          </div>
        </div>
      ))}
    </div>
  );
}
