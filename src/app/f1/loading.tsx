import { Skeleton, SkeletonRows } from "@/components/ui/primitives";

export default function F1Loading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading Formula 1 data">
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-72" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <SkeletonRows rows={8} />
    </div>
  );
}
