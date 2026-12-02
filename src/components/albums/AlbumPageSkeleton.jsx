import { Skeleton } from "@/components/ui/skeleton";

export function TimelineSkeleton() {
  return (
    <div className="mt-6 space-y-2">
      <Skeleton className="h-7 w-32" />
      <div className="grid grid-cols-3 md:grid-cols-5 gap-1">
        {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-[120px] md:h-[180px] rounded-none" />)}
      </div>
    </div>
  );
}

export default function AlbumPageSkeleton() {
  return (
    <div>
      <Skeleton className="h-5 w-48 my-4" />
      <div className="rounded-lg border bg-card p-5 md:p-8 flex flex-col md:flex-row gap-5">
        <Skeleton className="w-36 md:w-56 aspect-[4/3] rounded-lg" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-9 w-1/2" />
          <Skeleton className="h-5 w-1/3" />
          <div className="flex gap-2 pt-2"><Skeleton className="h-12 w-36" /><Skeleton className="h-12 w-36" /></div>
        </div>
      </div>
      <TimelineSkeleton />
    </div>
  );
}