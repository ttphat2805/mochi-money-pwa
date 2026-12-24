export function OverviewSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4 px-4 pt-4" aria-hidden>
      <div className="flex items-center gap-4">
        <div className="size-[60px] shrink-0 rounded-full bg-surface2" />
        <div className="h-12 flex-1 rounded-[18px] bg-surface2" />
      </div>
      <div className="h-[144px] rounded-[28px] bg-surface2" />
      <div className="h-[300px] rounded-[28px] bg-surface2" />
    </div>
  )
}
