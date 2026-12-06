import { Skeleton } from '@/components/ui/skeleton';

export function AreaSkeleton() {
  return (
    <div className="space-y-lg" aria-hidden="true">
      <div className="space-y-sm">
        <Skeleton className="block h-4 w-28" />
        <Skeleton className="block h-10 w-80 max-w-full" />
      </div>
      <div className="grid gap-md md:grid-cols-2">
        <Skeleton className="block h-40 rounded-xl" />
        <Skeleton className="block h-40 rounded-xl" />
      </div>
    </div>
  );
}
