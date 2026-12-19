export function VideoGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8 pt-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="w-full aspect-video rounded-xl bg-neutral-200 dark:bg-[#222222]" />
          <div className="flex gap-3 pt-3">
            <div className="w-9 h-9 rounded-full bg-neutral-200 dark:bg-[#222222] shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-[90%] rounded bg-neutral-200 dark:bg-[#222222]" />
              <div className="h-3.5 w-[65%] rounded bg-neutral-200 dark:bg-[#222222]" />
              <div className="h-3 w-[45%] rounded bg-neutral-200 dark:bg-[#222222]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function VideoRowSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="space-y-5 max-w-5xl">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col sm:flex-row gap-4 animate-pulse">
          <div className="w-full sm:w-[320px] aspect-video rounded-xl bg-neutral-200 dark:bg-[#222222] shrink-0" />
          <div className="flex-1 space-y-3 py-1">
            <div className="h-5 w-[80%] rounded bg-neutral-200 dark:bg-[#222222]" />
            <div className="h-3.5 w-[35%] rounded bg-neutral-200 dark:bg-[#222222]" />
            <div className="flex items-center gap-2 pt-1">
              <div className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#222222]" />
              <div className="h-3.5 w-28 rounded bg-neutral-200 dark:bg-[#222222]" />
            </div>
            <div className="h-3.5 w-[90%] rounded bg-neutral-200 dark:bg-[#222222]" />
          </div>
        </div>
      ))}
    </div>
  );
}
